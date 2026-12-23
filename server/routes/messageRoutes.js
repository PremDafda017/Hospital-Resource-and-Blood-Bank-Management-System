/**
 * HemoCare 2.0 WhatsApp-Inspired Clinical Messaging API
 *
 * Enforces participant membership authorization, safe attachment constraints,
 * message lifecycle states (sent -> delivered -> read), replies, edits,
 * soft deletion (delete for me / delete for everyone), reactions, pinning,
 * starring, conversation archive/mute, and real-time Socket.IO events.
 */

const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const Message = require("../models/Message");
const Conversation = require("../models/Conversation");
const notificationService = require("../services/notificationService");
const emailService = require("../services/emailService");
const { guardLegacyRoute } = require("../middleware/auth");
const { isStaffOrAdminRole, normalizeRole } = require("../config/roles");

let globalIo = null;

function setSocketIo(io) {
  globalIo = io;
}

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "audio/mpeg",
  "audio/webm",
  "audio/ogg",
]);
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB

function validateAttachments(rawAttachments = []) {
  if (!Array.isArray(rawAttachments)) return [];
  const valid = [];
  for (const att of rawAttachments.slice(0, 5)) {
    if (!att || !att.fileName) continue;
    const type = String(att.fileType || "").toLowerCase();
    const size = Number(att.fileSize || 0);
    if (type && !ALLOWED_MIME_TYPES.has(type)) {
      throw new Error(`Unsupported attachment file type: ${type}`);
    }
    if (size > MAX_ATTACHMENT_BYTES) {
      throw new Error(`Attachment "${att.fileName}" exceeds 5 MB maximum size limit.`);
    }
    const cleanName = String(att.fileName).replace(/[\\/:*?"<>|]/g, "_");
    valid.push({
      fileName: cleanName,
      fileUrl: String(att.fileUrl || ""),
      fileType: type,
      fileSize: size,
    });
  }
  return valid;
}

function getCallerIdentity(req, fallbackBody = {}) {
  if (req.auth && req.auth.clerkId) {
    return {
      userId: req.auth.clerkId,
      role: req.auth.role || "patient",
      name: req.auth.fullName || "HemoCare User",
      email: req.auth.email || "",
      authenticated: true,
    };
  }
  return {
    userId: fallbackBody.senderUserId || req.query.userId || "guest_user",
    role: normalizeRole(fallbackBody.senderRole || req.query.role || "staff"),
    name: fallbackBody.senderName || "HemoCare User",
    email: fallbackBody.senderEmail || "",
    authenticated: false,
  };
}

/**
 * Verifies whether a user is allowed to read/participate in a conversation or request thread.
 */
async function canAccessThread({ userId, role, requestId, conversation }) {
  if (!userId) return false;
  const normRole = normalizeRole(role);
  if (["super_admin"].includes(normRole)) return true;

  if (conversation) {
    const isParticipant = (conversation.participants || []).some((p) => p.userId === userId);
    const matchesAllowedRole = (conversation.allowedRoles || []).includes(normRole);
    if (isParticipant || matchesAllowedRole) return true;
  }

  // Clinical staff can access BloodRequest/Appointment threads mapped to staff queues
  if (isStaffOrAdminRole(normRole)) return true;

  // Check if user already sent or received messages in this requestId thread
  const existingParticipation = await Message.exists({
    requestId,
    $or: [{ senderUserId: userId }, { recipientUserId: userId }],
  });
  if (existingParticipation) return true;

  // Check BloodRequest ownership
  const BloodRequest = mongoose.models.BloodRequest;
  if (BloodRequest) {
    const br = await BloodRequest.findById(requestId).lean().catch(() => null);
    if (br && (br.patientId === userId || br.patientClerkId === userId)) return true;
  }

  // Check PatientAppointment ownership
  const PatientAppointment = mongoose.models.PatientAppointment;
  if (PatientAppointment) {
    const apt = await PatientAppointment.findById(requestId).lean().catch(() => null);
    if (apt && apt.patientId === userId) return true;
  }

  return false;
}

// List conversations for authenticated/requested user
router.get("/api/messages/conversations", guardLegacyRoute(), async (req, res) => {
  try {
    const caller = getCallerIdentity(req);
    const userId = req.auth?.clerkId || req.query.userId || caller.userId;
    const role = normalizeRole(req.auth?.role || req.query.role || caller.role);

    if (mongoose.connection.readyState !== 1) {
      return res.status(200).json({ success: true, conversations: [] });
    }

    const filter = isStaffOrAdminRole(role)
      ? {
          $or: [
            { "participants.userId": userId },
            { allowedRoles: role },
            { type: { $in: ["request_thread", "staff_group", "department_group", "support"] } },
          ],
        }
      : {
          $or: [{ "participants.userId": userId }, { allowedRoles: role }],
        };

    const conversations = await Conversation.find(filter).sort({ lastMessageAt: -1 }).limit(100).lean();

    // Synthesize any legacy request threads not yet stored in Conversation
    const legacyMsgs = await Message.find({
      $or: [{ senderUserId: userId }, { recipientUserId: userId }],
      deletedForEveryone: { $ne: true },
    })
      .sort({ createdAt: -1 })
      .limit(150)
      .lean();

    const byKey = new Map();
    for (const c of conversations) {
      byKey.set(c.requestId || c.conversationKey, c);
    }

    for (const m of legacyMsgs) {
      if (!byKey.has(m.requestId)) {
        byKey.set(m.requestId, {
          _id: `thread_${m.requestId}`,
          conversationKey: m.requestId,
          type: "request_thread",
          title: m.requestNumber ? `Requisition ${m.requestNumber}` : `Thread ${m.requestId}`,
          requestId: m.requestId,
          requestNumber: m.requestNumber || m.requestId,
          participants: [
            { userId: m.senderUserId, role: m.senderRole, name: m.senderName },
            { userId: m.recipientUserId, role: m.recipientRole, name: m.recipientName },
          ],
          lastMessagePreview: String(m.message || "").slice(0, 80),
          lastMessageAt: m.createdAt,
          lastSenderId: m.senderUserId,
        });
      }
    }

    const list = Array.from(byKey.values()).sort(
      (a, b) => new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0)
    );

    res.status(200).json({ success: true, conversations: list });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Create or open a conversation room
router.post("/api/messages/conversations", guardLegacyRoute(), async (req, res) => {
  try {
    const caller = getCallerIdentity(req, req.body);
    const {
      type = "direct",
      title = "Direct Clinical Chat",
      requestId = "",
      requestNumber = "",
      department = "",
      participants = [],
      allowedRoles = [],
    } = req.body;

    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ success: false, message: "Database unavailable." });
    }

    const cleanParticipants = Array.isArray(participants)
      ? participants.map((p) => ({
          userId: p.userId,
          role: normalizeRole(p.role || ""),
          name: p.name || "Participant",
        }))
      : [];

    if (!cleanParticipants.some((p) => p.userId === caller.userId)) {
      cleanParticipants.push({ userId: caller.userId, role: caller.role, name: caller.name });
    }

    const sortedIds = cleanParticipants.map((p) => p.userId).sort().join(":");
    const conversationKey = requestId ? `req_${requestId}` : `${type}_${sortedIds}`;

    let conv = await Conversation.findOne({ conversationKey });
    if (!conv) {
      conv = await Conversation.create({
        conversationKey,
        type,
        title,
        requestId: requestId || conversationKey,
        requestNumber,
        department,
        participants: cleanParticipants,
        allowedRoles: Array.isArray(allowedRoles) ? allowedRoles.map(normalizeRole) : [],
      });
    }

    res.status(200).json({ success: true, conversation: conv });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Send a message associated with a request or conversation
router.post("/api/messages", guardLegacyRoute(), async (req, res) => {
  try {
    const caller = getCallerIdentity(req, req.body);
    const {
      requestId,
      requestNumber = "",
      recipientUserId,
      recipientRole,
      recipientName,
      recipientEmail = "",
      subject = "",
      message = "",
      attachments = [],
      replyTo = null,
      forwardedFrom = "",
    } = req.body;

    let validatedAttachments = [];
    try {
      validatedAttachments = validateAttachments(attachments);
    } catch (attErr) {
      return res.status(400).json({ success: false, message: attErr.message });
    }

    if (!requestId || ((!message || message.trim() === "") && validatedAttachments.length === 0)) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: requestId and message (or attachment) are mandatory.",
      });
    }

    const isDbConnected = mongoose.connection.readyState === 1;
    let effectiveRecipientId = recipientUserId;
    let effectiveRecipientRole = normalizeRole(recipientRole || "patient") || "patient";
    let effectiveRecipientName = recipientName || "Staff Member";
    let effectiveRecipientEmail = recipientEmail || "";

    if (isDbConnected && requestId) {
      const conv = await Conversation.findOne({
        $or: [{ requestId }, { conversationKey: requestId }],
      }).lean();

      if (caller.authenticated) {
        const permitted = await canAccessThread({
          userId: caller.userId,
          role: caller.role,
          requestId,
          conversation: conv,
        });
        if (!permitted) {
          return res.status(403).json({
            success: false,
            message: "Access denied: you are not an authorized participant of this conversation.",
          });
        }
      }

      try {
        const BloodRequest = mongoose.models.BloodRequest;
        if (BloodRequest) {
          const br = await BloodRequest.findById(requestId).lean().catch(() => null);
          if (br) {
            if (effectiveRecipientRole === "patient" || (!recipientRole && caller.role !== "patient")) {
              effectiveRecipientId = br.patientClerkId || br.patientId || effectiveRecipientId;
              effectiveRecipientName = br.patientName || effectiveRecipientName;
              effectiveRecipientRole = "patient";
              effectiveRecipientEmail = br.patientEmail || effectiveRecipientEmail;
            } else if (effectiveRecipientRole.includes("hospital") || effectiveRecipientRole.includes("staff")) {
              effectiveRecipientId = br.hospitalId || br.verifiedBy || effectiveRecipientId;
              effectiveRecipientName = br.hospitalName || br.verifiedByName || "Hospital Staff";
            }
          }
        }

        const PatientAppointment = mongoose.models.PatientAppointment;
        if (PatientAppointment && (!effectiveRecipientId || effectiveRecipientId.includes("_general"))) {
          const apt = await PatientAppointment.findById(requestId).lean().catch(() => null);
          if (apt && (effectiveRecipientRole === "patient" || (!recipientRole && caller.role !== "patient"))) {
            effectiveRecipientId = apt.patientId || effectiveRecipientId;
            effectiveRecipientName = apt.patientName || effectiveRecipientName;
            effectiveRecipientRole = "patient";
            effectiveRecipientEmail = apt.patientEmail || effectiveRecipientEmail;
          }
        }
      } catch (err) {
        console.warn("[MessageAPI] Participant lookup note:", err.message);
      }
    }

    if (!effectiveRecipientId) {
      effectiveRecipientId = effectiveRecipientRole ? `${effectiveRecipientRole}_general` : "general_recipient";
    }

    let savedMessage = null;
    const textContent = message ? message.trim() : `[Attachment: ${validatedAttachments[0]?.fileName || "File"}]`;

    if (isDbConnected) {
      const convDoc = await Conversation.findOneAndUpdate(
        { conversationKey: `req_${requestId}` },
        {
          $set: {
            requestId,
            requestNumber: requestNumber || requestId,
            lastMessagePreview: textContent.slice(0, 100),
            lastMessageAt: new Date(),
            lastSenderId: caller.userId,
          },
          $setOnInsert: {
            conversationKey: `req_${requestId}`,
            type: "request_thread",
            title: requestNumber ? `Requisition ${requestNumber}` : `Clinical Thread ${requestId}`,
            participants: [
              { userId: caller.userId, role: caller.role, name: caller.name },
              { userId: effectiveRecipientId, role: effectiveRecipientRole, name: effectiveRecipientName },
            ],
          },
        },
        { upsert: true, new: true }
      );

      const msgDoc = new Message({
        conversationId: convDoc._id,
        requestId,
        requestNumber: requestNumber || requestId,
        senderUserId: caller.userId,
        senderRole: caller.role,
        senderName: caller.name,
        senderEmail: caller.email,
        recipientUserId: effectiveRecipientId,
        recipientRole: effectiveRecipientRole,
        recipientName: effectiveRecipientName,
        recipientEmail: effectiveRecipientEmail,
        subject,
        message: textContent,
        attachments: validatedAttachments,
        replyTo: replyTo || undefined,
        forwardedFrom,
        deliveryStatus: "sent",
        read: false,
      });

      savedMessage = await msgDoc.save();
    } else {
      return res.status(503).json({ success: false, message: "Database connection required to persist messages." });
    }

    if (globalIo) {
      try {
        const payload = savedMessage.toObject ? savedMessage.toObject() : savedMessage;
        globalIo.to(`conversation-${requestId}`).emit("new-message", payload);
        globalIo.to(`user-${effectiveRecipientId}`).emit("new-message", payload);
        globalIo.to(`role-${effectiveRecipientRole}`).emit("new-message", payload);
      } catch (e) {
        console.warn("[MessageAPI] Socket emit warning:", e.message);
      }
    }

    // Privacy-safe email alert (no plaintext chat text in email)
    const emailPayload = emailService.EmailTemplates.newMessage({
      recipientName: effectiveRecipientName,
      senderRole: caller.role,
      requestId,
      requestNumber: requestNumber || requestId,
    });

    await notificationService.createAndSendNotification({
      recipientUserId: effectiveRecipientId,
      recipientRole: effectiveRecipientRole,
      recipientEmail: effectiveRecipientEmail,
      recipientName: effectiveRecipientName,
      senderUserId: caller.userId,
      senderRole: caller.role,
      senderName: caller.name,
      title: `New Message from ${caller.name}`,
      message: "You have received a new secure message in HemoCare.",
      notificationType: "New Message",
      relatedEntityType: "Message",
      relatedEntityId: savedMessage._id,
      requestId,
      priority: "High",
      actionUrl: "/messages",
      emailPayload,
    });

    res.status(201).json({
      success: true,
      message: "Message sent successfully.",
      data: savedMessage,
    });
  } catch (err) {
    console.error("[MessageAPI] Error sending message:", err);
    res.status(500).json({ success: false, message: "Error sending message.", error: err.message });
  }
});

// Get paginated conversation thread for a specific request
router.get("/api/messages/request/:requestId", guardLegacyRoute(), async (req, res) => {
  try {
    const { requestId } = req.params;
    const { before, limit = 50, q = "" } = req.query;

    if (mongoose.connection.readyState !== 1) {
      return res.status(200).json({ success: true, messages: [] });
    }

    const caller = getCallerIdentity(req);
    const conv = await Conversation.findOne({ $or: [{ requestId }, { conversationKey: requestId }] }).lean();
    if (caller.authenticated) {
      const allowed = await canAccessThread({
        userId: caller.userId,
        role: caller.role,
        requestId,
        conversation: conv,
      });
      if (!allowed) {
        return res.status(403).json({ success: false, message: "Access denied to this conversation." });
      }
    }

    const query = {
      requestId,
      deletedForEveryone: { $ne: true },
      ...(caller.userId ? { deletedFor: { $ne: caller.userId } } : {}),
    };
    if (before) {
      query.createdAt = { $lt: new Date(before) };
    }
    if (q && q.trim()) {
      query.message = { $regex: q.trim(), $options: "i" };
    }

    const messages = await Message.find(query)
      .sort({ createdAt: 1 })
      .limit(Math.min(200, Math.max(1, parseInt(limit, 10) || 50)));

    res.status(200).json({
      success: true,
      requestId,
      messages,
      nextCursor: messages.length > 0 ? messages[0].createdAt : null,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Get user message threads
router.get("/api/messages/user/:userId", guardLegacyRoute({ ownerParam: "userId" }), async (req, res) => {
  try {
    const { userId } = req.params;
    if (mongoose.connection.readyState !== 1) {
      return res.status(200).json({ success: true, messages: [] });
    }

    const messages = await Message.find({
      $or: [{ senderUserId: userId }, { recipientUserId: userId }],
      deletedForEveryone: { $ne: true },
      deletedFor: { $ne: userId },
    })
      .sort({ createdAt: -1 })
      .limit(200);

    res.status(200).json({ success: true, messages });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Edit message (sender only)
router.patch("/api/messages/:messageId", guardLegacyRoute(), async (req, res) => {
  try {
    const { messageId } = req.params;
    const { message } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ success: false, message: "Message content cannot be empty." });
    }
    const existing = await Message.findById(messageId);
    if (!existing) return res.status(404).json({ success: false, message: "Message not found." });

    const caller = getCallerIdentity(req, req.body);
    if (caller.authenticated && existing.senderUserId !== caller.userId) {
      return res.status(403).json({ success: false, message: "Only the sender can edit a message." });
    }

    existing.message = message.trim();
    existing.isEdited = true;
    existing.editedAt = new Date();
    await existing.save();

    if (globalIo) {
      globalIo.to(`conversation-${existing.requestId}`).emit("message:updated", existing.toObject());
    }
    res.status(200).json({ success: true, data: existing });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Delete message (for me or for everyone by sender)
router.delete("/api/messages/:messageId", guardLegacyRoute(), async (req, res) => {
  try {
    const { messageId } = req.params;
    const scope = req.query.scope || "me";
    const existing = await Message.findById(messageId);
    if (!existing) return res.status(404).json({ success: false, message: "Message not found." });

    const caller = getCallerIdentity(req);
    if (scope === "everyone") {
      if (caller.authenticated && existing.senderUserId !== caller.userId && caller.role !== "super_admin") {
        return res.status(403).json({ success: false, message: "Only the sender can delete for everyone." });
      }
      existing.deletedForEveryone = true;
      existing.message = "This message was deleted";
      await existing.save();
    } else {
      await Message.findByIdAndUpdate(messageId, { $addToSet: { deletedFor: caller.userId } });
    }

    if (globalIo) {
      globalIo.to(`conversation-${existing.requestId}`).emit("message:deleted", {
        messageId,
        scope,
        requestId: existing.requestId,
      });
    }
    res.status(200).json({ success: true, message: "Message deleted." });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Toggle reaction emoji
router.post("/api/messages/:messageId/react", guardLegacyRoute(), async (req, res) => {
  try {
    const { messageId } = req.params;
    const { emoji } = req.body;
    if (!emoji) return res.status(400).json({ success: false, message: "emoji is required." });

    const existing = await Message.findById(messageId);
    if (!existing) return res.status(404).json({ success: false, message: "Message not found." });

    const caller = getCallerIdentity(req, req.body);
    const idx = existing.reactions.findIndex((r) => r.userId === caller.userId && r.emoji === emoji);
    if (idx !== -1) {
      existing.reactions.splice(idx, 1);
    } else {
      existing.reactions.push({ emoji, userId: caller.userId, userName: caller.name });
    }
    await existing.save();

    if (globalIo) {
      globalIo.to(`conversation-${existing.requestId}`).emit("message:updated", existing.toObject());
    }
    res.status(200).json({ success: true, data: existing });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Toggle star or pin on a message
router.post("/api/messages/:messageId/pin", guardLegacyRoute(), async (req, res) => {
  try {
    const msg = await Message.findById(req.params.messageId);
    if (!msg) return res.status(404).json({ success: false, message: "Message not found." });
    msg.isPinned = !msg.isPinned;
    await msg.save();
    if (globalIo) globalIo.to(`conversation-${msg.requestId}`).emit("message:updated", msg.toObject());
    res.status(200).json({ success: true, data: msg });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/messages/:messageId/star", guardLegacyRoute(), async (req, res) => {
  try {
    const caller = getCallerIdentity(req, req.body);
    const msg = await Message.findById(req.params.messageId);
    if (!msg) return res.status(404).json({ success: false, message: "Message not found." });
    const hasStar = msg.starredBy.includes(caller.userId);
    if (hasStar) msg.starredBy = msg.starredBy.filter((id) => id !== caller.userId);
    else msg.starredBy.push(caller.userId);
    await msg.save();
    res.status(200).json({ success: true, data: msg });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Mark delivered & read receipts
router.put("/api/messages/:messageId/delivered", guardLegacyRoute(), async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) return res.status(200).json({ success: true });
    const msg = await Message.findByIdAndUpdate(
      req.params.messageId,
      { $set: { deliveryStatus: "delivered", deliveredAt: new Date() } },
      { new: true }
    );
    if (msg && globalIo) {
      globalIo.to(`conversation-${msg.requestId}`).emit("message:status", {
        messageId: msg._id,
        deliveryStatus: "delivered",
      });
    }
    res.status(200).json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.put("/api/messages/:messageId/read", guardLegacyRoute(), async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) return res.status(200).json({ success: true });
    const msg = await Message.findByIdAndUpdate(
      req.params.messageId,
      { $set: { read: true, readAt: new Date(), deliveryStatus: "read" } },
      { new: true }
    );
    if (msg && globalIo) {
      globalIo.to(`conversation-${msg.requestId}`).emit("message:status", {
        messageId: msg._id,
        deliveryStatus: "read",
      });
    }
    res.status(200).json({ success: true, message: "Message marked as read." });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Admin Broadcast Message to Hospital Staff or Blood Bank Staff
router.post(
  "/api/admin/messages/broadcast-staff",
  guardLegacyRoute({ roles: ["super_admin", "administrator", "hospital_admin", "blood_bank_admin"] }),
  async (req, res) => {
    try {
      const { targetGroup = "all_staff", subject = "Administrative Notice", message, adminName } = req.body;

      if (!message || message.trim() === "") {
        return res.status(400).json({ success: false, message: "Message content is required." });
      }

      const isDbConnected = mongoose.connection.readyState === 1;
      const recipients = [];
      const senderName = req.auth?.fullName || adminName || "HemoCare Administrator";

      if (isDbConnected) {
        const HospitalStaff = mongoose.models.HospitalStaff;
        const BloodBankStaff = mongoose.models.BloodBankStaff;

        if ((targetGroup === "hospital_staff" || targetGroup === "all_staff") && HospitalStaff) {
          const hsList = await HospitalStaff.find({ status: "Active" }).lean();
          hsList.forEach((h) => {
            recipients.push({
              userId: h.clerkId || h._id,
              role: "hospital_staff",
              email: h.email,
              name: h.profile?.fullName || "Hospital Staff",
            });
          });
        }

        if ((targetGroup === "blood_bank_staff" || targetGroup === "all_staff") && BloodBankStaff) {
          const bbsList = await BloodBankStaff.find({ status: "Active" }).lean();
          bbsList.forEach((b) => {
            recipients.push({
              userId: b.clerkId || b._id,
              role: "blood_bank_staff",
              email: b.email,
              name: b.profile?.fullName || "Blood Bank Officer",
            });
          });
        }
      }

      for (const r of recipients) {
        const emailPayload = emailService.EmailTemplates.systemAnnouncement({
          recipientName: r.name,
          title: subject,
          message,
        });

        await notificationService.createAndSendNotification({
          recipientUserId: r.userId,
          recipientRole: r.role,
          recipientEmail: r.email,
          recipientName: r.name,
          senderUserId: req.auth?.clerkId || "admin",
          senderRole: req.auth?.role || "super_admin",
          senderName,
          title: subject,
          message,
          notificationType: "Important Update",
          relatedEntityType: "System",
          priority: "High",
          emailPayload,
        });
      }

      res.status(200).json({
        success: true,
        message: `Broadcast dispatched to ${recipients.length} staff member(s).`,
        deliveredCount: recipients.length,
      });
    } catch (err) {
      console.error("[MessageAPI] Broadcast Error:", err);
      res.status(500).json({ success: false, message: err.message });
    }
  }
);

module.exports = {
  router,
  setSocketIo,
  validateAttachments,
  canAccessThread,
};
