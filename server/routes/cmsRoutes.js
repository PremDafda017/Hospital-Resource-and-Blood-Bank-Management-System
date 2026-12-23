/**
 * HemoCare 2.0 Website CMS, Email Outbox & Backup Routes
 */

const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const { WebsiteContent, EmailJob } = require("../models/ClinicalSupport");
const emailService = require("../services/emailService");
const { guardLegacyRoute } = require("../middleware/auth");
const { ROLES, PERMISSION_MATRIX } = require("../config/roles");

let globalIo = null;
function setSocketIo(io) {
  globalIo = io;
}
router.setSocketIo = setSocketIo;

const ADMIN_ROLES = [ROLES.SUPER_ADMIN, "administrator"];

// Public Website CMS Configuration (Hero, About, FAQs, Announcements, Maintenance Mode, Feature Flags)
router.get("/api/cms/public", async (_req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      const defaults = new WebsiteContent();
      return res.status(200).json({ success: true, content: defaults });
    }
    let content = await WebsiteContent.findById("primary_site_content").lean();
    if (!content) {
      content = await WebsiteContent.create({
        _id: "primary_site_content",
        faqs: [
          {
            question: "How do I submit an emergency or scheduled blood requisition?",
            answer: "Sign in as a Patient or Hospital Staff member, open Blood Requests, specify the blood group, component, required units, and facility, and track every verification stage in real time.",
          },
          {
            question: "How does HemoCare manage blood stock safety?",
            answer: "Blood units enter quarantine until laboratory screening clears them, follow First-Expiry-First-Out (FEFO) selection, and require crossmatch confirmation prior to clinical transfusion.",
          },
          {
            question: "Who can view patient medical records?",
            answer: "Patient records and medical history are restricted under role-based access control to the patient and authorized hospital care staff.",
          },
        ],
      });
    }
    res.status(200).json({ success: true, content });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Super Admin: Update Website CMS Content
router.put("/api/admin/cms", guardLegacyRoute({ roles: ADMIN_ROLES }), async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ success: false, message: "Database offline." });
    }
    const allowedFields = ["branding", "hero", "aboutUs", "announcements", "faqs", "maintenanceMode", "featureFlags", "policies"];
    const patch = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) patch[key] = req.body[key];
    }
    patch.updatedBy = req.auth?.clerkId || "admin";

    const updated = await WebsiteContent.findByIdAndUpdate(
      "primary_site_content",
      { $set: patch },
      { new: true, upsert: true }
    );

    const AdminAuditLog = mongoose.models.AdminAuditLog;
    if (AdminAuditLog) {
      await AdminAuditLog.create({
        adminId: req.auth?.clerkId || "super_admin",
        adminName: req.auth?.fullName || "Super Administrator",
        action: "UPDATE_CMS",
        module: "Website CMS",
        details: `Updated public CMS sections: ${Object.keys(patch).filter((k) => k !== "updatedBy").join(", ")}`,
        timestamp: new Date(),
      }).catch(() => {});
    }

    if (globalIo) globalIo.emit("cms:updated", { updatedAt: new Date().toISOString() });
    res.status(200).json({ success: true, content: updated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Email Outbox & Delivery Monitoring (Admin only)
router.get("/api/admin/email-jobs", guardLegacyRoute({ roles: [...ADMIN_ROLES, ROLES.HOSPITAL_ADMIN, ROLES.BLOOD_BANK_ADMIN] }), async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(200).json({ success: true, jobs: [], provider: emailService.getProviderName(), configured: emailService.isConfigured() });
    }
    const { status = "all", limit = 100 } = req.query;
    const query = status !== "all" ? { status } : {};
    const jobs = await EmailJob.find(query)
      .select("-html")
      .sort({ createdAt: -1 })
      .limit(Math.min(300, parseInt(limit, 10) || 100))
      .lean();

    res.status(200).json({
      success: true,
      provider: emailService.getProviderName(),
      configured: emailService.isConfigured(),
      jobs,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/admin/email-jobs/:jobId/resend", guardLegacyRoute({ roles: ADMIN_ROLES }), async (req, res) => {
  try {
    const result = await emailService.resendEmailJob(req.params.jobId);
    res.status(result.success ? 200 : 400).json(result);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/admin/test-email", guardLegacyRoute({ roles: ADMIN_ROLES }), async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !email.includes("@")) {
      return res.status(400).json({ success: false, message: "Valid recipient email required." });
    }
    const tpl = emailService.EmailTemplates.systemAnnouncement({
      recipientName: req.auth?.fullName || "Administrator",
      title: "HemoCare Transactional Email Diagnostic",
      message: "Your configured email delivery provider processed this test alert cleanly.",
    });
    const result = await emailService.sendEmail({
      to: email,
      subject: tpl.subject,
      html: tpl.html,
      category: "Diagnostic",
      idempotencyKey: `diag_${email}_${Date.now()}`,
    });
    res.status(result.success ? 200 : 400).json({
      ...result,
      provider: emailService.getProviderName(),
      configured: emailService.isConfigured(),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Provider delivery webhook callback (Resend/SendGrid/Brevo) with shared secret check
router.post("/api/webhooks/email", async (req, res) => {
  try {
    const expectedSecret = process.env.EMAIL_WEBHOOK_SECRET || "";
    if (expectedSecret && req.headers["x-webhook-secret"] !== expectedSecret) {
      return res.status(401).json({ success: false, message: "Invalid webhook signature." });
    }
    const { messageId, event } = req.body || {};
    const updated = await emailService.recordProviderWebhookEvent({ messageId, event });
    res.status(200).json({ success: true, updated: Boolean(updated) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Super Admin: Safe Sanitized Backup Snapshot Export (excludes credentials/secrets)
router.get("/api/admin/backup/export", guardLegacyRoute({ roles: ADMIN_ROLES }), async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ success: false, message: "Database offline." });
    }

    const collections = {};
    const safeModelNames = [
      "Organization",
      "Department",
      "StaffProfile",
      "BloodUnit",
      "BloodTransfer",
      "BloodRequest",
      "PatientAppointment",
      "Bed",
      "MedicalEquipment",
      "Ambulance",
      "WebsiteContent",
      "LabTest",
      "SupportTicket",
    ];

    for (const modelName of safeModelNames) {
      const Model = mongoose.models[modelName];
      if (Model) {
        collections[modelName] = await Model.find({}).limit(2000).lean();
      }
    }

    const AdminAuditLog = mongoose.models.AdminAuditLog;
    if (AdminAuditLog) {
      await AdminAuditLog.create({
        adminId: req.auth?.clerkId || "super_admin",
        adminName: req.auth?.fullName || "Super Administrator",
        action: "BACKUP_EXPORT",
        module: "System Backup",
        details: `Exported sanitized database snapshot (${Object.keys(collections).length} collections)`,
        timestamp: new Date(),
      }).catch(() => {});
    }

    res.status(200).json({
      success: true,
      exportedAt: new Date().toISOString(),
      exportedBy: req.auth?.clerkId || "super_admin",
      collections,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Return RBAC Matrix documentation dynamically for Admin Roles UI
router.get("/api/rbac/matrix", guardLegacyRoute({ roles: [...ADMIN_ROLES, ROLES.HOSPITAL_ADMIN, ROLES.BLOOD_BANK_ADMIN] }), (_req, res) => {
  res.status(200).json({
    success: true,
    roles: Object.keys(PERMISSION_MATRIX),
    matrix: PERMISSION_MATRIX,
  });
});

module.exports = router;
