/**
 * HemoCare 2.0 Laboratory Screening, Medical Document Vault, Support Tickets & Global Search
 */

const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const { LabTest, MedicalDocument, SupportTicket } = require("../models/ClinicalSupport");
const { BloodUnit } = require("../models/BloodBankUnit");
const notificationService = require("../services/notificationService");
const { guardLegacyRoute } = require("../middleware/auth");
const { ROLES, normalizeRole, isStaffOrAdminRole } = require("../config/roles");

const LAB_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.LAB_TECHNICIAN,
  ROLES.BLOOD_BANK_ADMIN,
  ROLES.BLOOD_BANK_STAFF,
  ROLES.HOSPITAL_ADMIN,
  ROLES.HOSPITAL_STAFF,
  ROLES.DOCTOR,
];

// ---------------------------------------------------------------------------
// Laboratory Tests & Blood Screening Verification
// ---------------------------------------------------------------------------
router.get("/api/labs", guardLegacyRoute({ roles: [...LAB_ROLES, ROLES.PATIENT] }), async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) return res.status(200).json({ success: true, tests: [] });
    const callerRole = normalizeRole(req.auth?.role || "");
    const filter = {};
    if (callerRole === ROLES.PATIENT && req.auth?.clerkId) {
      filter.patientId = req.auth.clerkId;
    } else if (req.query.status && req.query.status !== "All") {
      filter.status = req.query.status;
    }
    const tests = await LabTest.find(filter).sort({ createdAt: -1 }).limit(150).lean();
    res.status(200).json({ success: true, tests });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/labs", guardLegacyRoute({ roles: LAB_ROLES }), async (req, res) => {
  try {
    const { testType, patientId = "", patientName = "", bloodUnitId = "", bloodRequestId = "", notes = "" } = req.body;
    if (!testType) return res.status(400).json({ success: false, message: "testType is required." });

    const test = await LabTest.create({
      sampleCode: `LAB-${Date.now().toString().slice(-6)}`,
      testType,
      patientId,
      patientName,
      bloodUnitId,
      bloodRequestId,
      orderedBy: req.auth?.fullName || "Clinical Staff",
      notes,
    });
    res.status(201).json({ success: true, test });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.patch("/api/labs/:id/verify", guardLegacyRoute({ roles: [ROLES.SUPER_ADMIN, ROLES.LAB_TECHNICIAN, ROLES.BLOOD_BANK_ADMIN, ROLES.BLOOD_BANK_STAFF, ROLES.DOCTOR] }), async (req, res) => {
  try {
    const { status, resultSummary = "", findings = {}, notes = "" } = req.body;
    const validStatuses = ["Sample Collected", "Processing", "Pending Verification", "Verified Clear", "Flagged Reactive", "Cancelled"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid lab test status." });
    }

    const test = await LabTest.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          status,
          resultSummary,
          findings,
          notes,
          verifiedBy: req.auth?.fullName || "Lab Technician",
          verifiedAt: new Date(),
        },
      },
      { new: true }
    );
    if (!test) return res.status(404).json({ success: false, message: "Lab test not found." });

    // Sync linked BloodUnit screening status when verified
    if (test.bloodUnitId && ["Verified Clear", "Flagged Reactive"].includes(status)) {
      const today = new Date().toISOString().split("T")[0];
      const unit = await BloodUnit.findById(test.bloodUnitId);
      if (unit) {
        const prev = unit.status;
        unit.screeningStatus = status === "Verified Clear" ? "Cleared" : "Reactive";
        unit.testingStatus = status === "Verified Clear" ? "Verified Clean" : "Failed";
        unit.testedBy = test.verifiedBy;
        unit.testedAt = new Date();
        unit.status =
          unit.expiryDate <= today
            ? "Expired"
            : status === "Verified Clear"
              ? "Available"
              : "Quarantined";
        unit.movementHistory.push({
          action: "Lab Test Verified",
          fromStatus: prev,
          toStatus: unit.status,
          performedBy: test.verifiedBy,
          notes: `Sample ${test.sampleCode}: ${status}`,
          timestamp: new Date(),
        });
        await unit.save();
      }
    }

    if (test.patientId && ["Verified Clear", "Flagged Reactive"].includes(status)) {
      await notificationService.createAndSendNotification({
        recipientUserId: test.patientId,
        recipientRole: "patient",
        title: "Laboratory Report Available",
        message: `Sample ${test.sampleCode} (${test.testType}) status updated: ${status}.`,
        notificationType: "Report Available",
        relatedEntityType: "Report",
        relatedEntityId: test._id,
        actionUrl: "/patient/reports",
      });
    }

    res.status(200).json({ success: true, test });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// ---------------------------------------------------------------------------
// Private Medical Document Vault
// ---------------------------------------------------------------------------
router.get("/api/documents", guardLegacyRoute(), async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) return res.status(200).json({ success: true, documents: [] });
    const callerRole = normalizeRole(req.auth?.role || "");
    const filter = { isDeleted: { $ne: true } };
    if (!isStaffOrAdminRole(callerRole) && req.auth?.clerkId) {
      filter.ownerUserId = req.auth.clerkId;
    } else if (req.query.ownerUserId) {
      filter.ownerUserId = req.query.ownerUserId;
    }
    const documents = await MedicalDocument.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    res.status(200).json({ success: true, documents });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/documents", guardLegacyRoute(), async (req, res) => {
  try {
    const { ownerUserId, title, category = "Other", relatedEntityId = "", externalUrl = "", mimeType = "application/pdf", sizeBytes = 0 } = req.body;
    if (!title) return res.status(400).json({ success: false, message: "Document title is required." });
    const callerRole = normalizeRole(req.auth?.role || "patient");
    const targetOwner = isStaffOrAdminRole(callerRole) && ownerUserId ? ownerUserId : req.auth?.clerkId || ownerUserId;
    if (!targetOwner) return res.status(400).json({ success: false, message: "ownerUserId required." });

    const doc = await MedicalDocument.create({
      ownerUserId: targetOwner,
      ownerRole: callerRole,
      title,
      category,
      relatedEntityId,
      externalUrl,
      mimeType,
      sizeBytes,
    });
    res.status(201).json({ success: true, document: doc });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// ---------------------------------------------------------------------------
// Help & Support Tickets
// ---------------------------------------------------------------------------
router.get("/api/support/tickets", guardLegacyRoute(), async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) return res.status(200).json({ success: true, tickets: [] });
    const callerRole = normalizeRole(req.auth?.role || "");
    const filter = {};
    if (!isStaffOrAdminRole(callerRole) && req.auth?.clerkId) {
      filter.createdByClerkId = req.auth.clerkId;
    }
    const tickets = await SupportTicket.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    res.status(200).json({ success: true, tickets });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/support/tickets", guardLegacyRoute(), async (req, res) => {
  try {
    const { category = "Technical Bug", priority = "Normal", subject, description } = req.body;
    if (!subject || !description) {
      return res.status(400).json({ success: false, message: "subject and description are required." });
    }
    const ticket = await SupportTicket.create({
      ticketNumber: `TKT-${Date.now().toString().slice(-6)}`,
      createdByClerkId: req.auth?.clerkId || req.body.createdByClerkId || "guest",
      createdByName: req.auth?.fullName || req.body.createdByName || "HemoCare User",
      createdByRole: req.auth?.role || req.body.createdByRole || "patient",
      createdByEmail: req.auth?.email || req.body.createdByEmail || "",
      category,
      priority,
      subject: subject.trim(),
      description: description.trim(),
    });
    res.status(201).json({ success: true, ticket });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.post("/api/support/tickets/:id/reply", guardLegacyRoute(), async (req, res) => {
  try {
    const { message } = req.body;
    if (!message || !message.trim()) return res.status(400).json({ success: false, message: "Reply message is required." });

    const ticket = await SupportTicket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ success: false, message: "Ticket not found." });

    const callerRole = normalizeRole(req.auth?.role || "patient");
    if (!isStaffOrAdminRole(callerRole) && req.auth?.clerkId && ticket.createdByClerkId !== req.auth.clerkId) {
      return res.status(403).json({ success: false, message: "Access denied to this support ticket." });
    }

    ticket.replies.push({
      authorId: req.auth?.clerkId || "user",
      authorName: req.auth?.fullName || "Support Team",
      authorRole: callerRole,
      message: message.trim(),
      createdAt: new Date(),
    });
    if (isStaffOrAdminRole(callerRole) && ticket.status === "Open") {
      ticket.status = "In Progress";
    }
    await ticket.save();
    res.status(200).json({ success: true, ticket });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.patch("/api/support/tickets/:id/status", guardLegacyRoute({ roles: [ROLES.SUPER_ADMIN, ROLES.HOSPITAL_ADMIN, ROLES.BLOOD_BANK_ADMIN, ROLES.HOSPITAL_STAFF] }), async (req, res) => {
  try {
    const { status } = req.body;
    if (!["Open", "In Progress", "Waiting on User", "Resolved", "Closed"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid ticket status." });
    }
    const ticket = await SupportTicket.findByIdAndUpdate(req.params.id, { $set: { status } }, { new: true });
    if (!ticket) return res.status(404).json({ success: false, message: "Ticket not found." });
    res.status(200).json({ success: true, ticket });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// ---------------------------------------------------------------------------
// Permission-Filtered Global Search
// ---------------------------------------------------------------------------
router.get("/api/search", guardLegacyRoute(), async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    if (q.length < 2) return res.status(200).json({ success: true, results: [] });
    if (mongoose.connection.readyState !== 1) return res.status(200).json({ success: true, results: [] });

    const callerRole = normalizeRole(req.auth?.role || "");
    const callerId = req.auth?.clerkId || "";
    const regex = { $regex: q, $options: "i" };
    const results = [];

    const BloodBank = mongoose.models.BloodBank;
    if (BloodBank) {
      const banks = await BloodBank.find({ $or: [{ name: regex }, { city: regex }, { state: regex }] }).limit(5).lean();
      banks.forEach((b) =>
        results.push({ type: "Blood Bank", title: b.name || b.hospital, subtitle: `${b.city}, ${b.state}`, route: "/blood-banks" })
      );
    }

    const BloodRequest = mongoose.models.BloodRequest;
    if (BloodRequest) {
      const reqFilter = isStaffOrAdminRole(callerRole)
        ? { $or: [{ requestNumber: regex }, { bloodGroup: regex }, { hospitalName: regex }] }
        : { patientId: callerId, $or: [{ requestNumber: regex }, { bloodGroup: regex }, { hospitalName: regex }] };
      const reqs = await BloodRequest.find(reqFilter).limit(5).lean();
      reqs.forEach((r) =>
        results.push({
          type: "Blood Request",
          title: `#${r.requestNumber} (${r.bloodGroup})`,
          subtitle: `${r.units}u · ${r.status}`,
          route: callerRole === ROLES.PATIENT ? "/patient/blood-requests" : "/hospital-blood-requests",
        })
      );
    }

    if (isStaffOrAdminRole(callerRole)) {
      const units = await BloodUnit.find({ $or: [{ unitCode: regex }, { bloodGroup: regex }, { batchId: regex }] }).limit(5).lean();
      units.forEach((u) =>
        results.push({ type: "Blood Unit", title: `${u.unitCode} (${u.bloodGroup})`, subtitle: `${u.component} · ${u.status}`, route: "/bloodbank-units" })
      );
    }

    res.status(200).json({ success: true, results: results.slice(0, 15) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
