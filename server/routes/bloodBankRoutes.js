/**
 * HemoCare 2.0 Blood Bank FEFO Inventory, Smart Routing, Transfers & QR Verification Routes
 */

const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const { Organization } = require("../models/Organization");
const { BloodUnit, StockReservation, BloodTransfer, BLOOD_GROUPS, BLOOD_COMPONENTS } = require("../models/BloodBankUnit");
const bloodInventoryService = require("../services/bloodInventoryService");
const bloodRequestStateMachine = require("../services/bloodRequestStateMachine");
const notificationService = require("../services/notificationService");
const { guardLegacyRoute } = require("../middleware/auth");
const { ROLES } = require("../config/roles");

let globalIo = null;
function setSocketIo(io) {
  globalIo = io;
}
router.setSocketIo = setSocketIo;

const BB_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.BLOOD_BANK_ADMIN,
  ROLES.BLOOD_BANK_STAFF,
  ROLES.LAB_TECHNICIAN,
  ROLES.HOSPITAL_ADMIN,
  ROLES.HOSPITAL_STAFF,
];

const BB_WRITE_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.BLOOD_BANK_ADMIN,
  ROLES.BLOOD_BANK_STAFF,
  ROLES.LAB_TECHNICIAN,
];

function emitInventoryRefresh(entity = "blood-inventory", detail = {}) {
  if (globalIo) {
    globalIo.emit("data:refresh", { entity, ...detail, timestamp: new Date().toISOString() });
  }
}

// ---------------------------------------------------------------------------
// Organizations Directory & Verification
// ---------------------------------------------------------------------------
router.get("/api/organizations", async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) return res.status(200).json({ success: true, organizations: [] });
    const filter = { isActive: true };
    if (req.query.type) filter.type = req.query.type;
    if (req.query.state) filter.state = req.query.state;
    if (req.query.city) filter.city = req.query.city;
    const organizations = await Organization.find(filter).sort({ verificationStatus: -1, name: 1 }).lean();
    res.status(200).json({ success: true, organizations });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/organizations", guardLegacyRoute({ roles: [ROLES.SUPER_ADMIN, ROLES.HOSPITAL_ADMIN, ROLES.BLOOD_BANK_ADMIN] }), async (req, res) => {
  try {
    const { name, type, state = "", city = "", address = "", phone = "", emergencyPhone = "", email = "", licenseNumber = "", ownershipType = "Government" } = req.body;
    if (!name || !type) return res.status(400).json({ success: false, message: "Organization name and type are required." });
    const org = await Organization.create({ name, type, state, city, address, phone, emergencyPhone, email, licenseNumber, ownershipType });
    res.status(201).json({ success: true, organization: org });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.patch("/api/organizations/:id/verify", guardLegacyRoute({ roles: [ROLES.SUPER_ADMIN, "administrator"] }), async (req, res) => {
  try {
    const { verificationStatus } = req.body;
    if (!["Pending", "Verified", "Suspended", "Rejected"].includes(verificationStatus)) {
      return res.status(400).json({ success: false, message: "Invalid verificationStatus." });
    }
    const org = await Organization.findByIdAndUpdate(
      req.params.id,
      { $set: { verificationStatus, verifiedBy: req.auth?.clerkId || "super_admin", verifiedAt: new Date() } },
      { new: true }
    );
    if (!org) return res.status(404).json({ success: false, message: "Organization not found." });
    res.status(200).json({ success: true, organization: org });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// ---------------------------------------------------------------------------
// Unit-Level FEFO Inventory Management
// ---------------------------------------------------------------------------
router.get("/api/bloodbank/units", guardLegacyRoute({ roles: BB_ROLES }), async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) return res.status(200).json({ success: true, units: [] });
    const { bloodGroup, component, status, screeningStatus, organizationId } = req.query;
    const filter = {};
    if (bloodGroup && bloodGroup !== "All") filter.bloodGroup = bloodGroup;
    if (component && component !== "All") filter.component = component;
    if (status && status !== "All") filter.status = status;
    if (screeningStatus && screeningStatus !== "All") filter.screeningStatus = screeningStatus;
    if (organizationId) filter.organizationId = organizationId;

    const units = await BloodUnit.find(filter).sort({ expiryDate: 1, collectionDate: 1 }).limit(300).lean();
    res.status(200).json({ success: true, units, groups: BLOOD_GROUPS, components: BLOOD_COMPONENTS });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/bloodbank/units", guardLegacyRoute({ roles: BB_WRITE_ROLES }), async (req, res) => {
  try {
    const {
      bloodGroup,
      component = "Whole Blood",
      volumeMl = 450,
      batchId,
      collectionDate,
      expiryDate,
      collectionCenter = "Central Blood Bank Hub",
      organizationId = "default_blood_bank",
      donorRefId = "",
      storageLocation = "Cold Room A - Rack 1",
      markScreenedCleared = false,
    } = req.body;

    if (!BLOOD_GROUPS.includes(bloodGroup) || !collectionDate || !expiryDate) {
      return res.status(400).json({ success: false, message: "Valid bloodGroup, collectionDate, and expiryDate are required." });
    }
    if (expiryDate <= collectionDate) {
      return res.status(400).json({ success: false, message: "expiryDate must be later than collectionDate." });
    }

    const unitCode = `HC-BU-${bloodGroup.replace("+", "P").replace("-", "N")}-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 899)}`;
    const qrCodeDataUrl = await bloodInventoryService.generateUnitQrCode(unitCode);

    const canClear = Boolean(markScreenedCleared);
    const unit = await BloodUnit.create({
      unitCode,
      barcodeValue: unitCode,
      qrCodeDataUrl,
      bloodGroup,
      component,
      volumeMl,
      batchId: batchId || `BATCH-${Date.now().toString().slice(-6)}`,
      collectionDate,
      expiryDate,
      collectionCenter,
      organizationId,
      donorRefId,
      storageLocation,
      screeningStatus: canClear ? "Cleared" : "Pending",
      testingStatus: canClear ? "Verified Clean" : "Untested",
      status: canClear ? "Available" : "Quarantined",
      movementHistory: [
        {
          action: canClear ? "Registered & Cleared" : "Collected into Quarantine",
          toStatus: canClear ? "Available" : "Quarantined",
          location: storageLocation,
          performedBy: req.auth?.fullName || "Blood Bank Officer",
          timestamp: new Date(),
        },
      ],
    });

    emitInventoryRefresh("blood-units", { unitId: unit._id });
    res.status(201).json({ success: true, unit });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Laboratory screening verification for a blood unit
router.patch("/api/bloodbank/units/:unitId/screening", guardLegacyRoute({ roles: [ROLES.SUPER_ADMIN, ROLES.LAB_TECHNICIAN, ROLES.BLOOD_BANK_ADMIN, ROLES.BLOOD_BANK_STAFF] }), async (req, res) => {
  try {
    const { screeningStatus, testingStatus, notes = "" } = req.body;
    const unit = await BloodUnit.findById(req.params.unitId);
    if (!unit) return res.status(404).json({ success: false, message: "Blood unit not found." });

    const prevStatus = unit.status;
    if (screeningStatus) unit.screeningStatus = screeningStatus;
    if (testingStatus) unit.testingStatus = testingStatus;
    unit.testedBy = req.auth?.fullName || "Lab Technician";
    unit.testedAt = new Date();

    const today = new Date().toISOString().split("T")[0];
    if (unit.expiryDate <= today) {
      unit.status = "Expired";
    } else if (unit.screeningStatus === "Cleared" && unit.testingStatus === "Verified Clean") {
      unit.status = "Available";
    } else if (unit.screeningStatus === "Reactive" || unit.testingStatus === "Failed") {
      unit.status = "Quarantined";
    }

    unit.movementHistory.push({
      action: "Lab Screening Updated",
      fromStatus: prevStatus,
      toStatus: unit.status,
      performedBy: unit.testedBy,
      notes: `Screening: ${unit.screeningStatus}, Testing: ${unit.testingStatus}. ${notes}`.trim(),
      timestamp: new Date(),
    });

    await unit.save();
    emitInventoryRefresh("blood-units", { unitId: unit._id });
    res.status(200).json({ success: true, unit });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Atomic FEFO Reservation Endpoint
router.post("/api/bloodbank/units/reserve-fefo", guardLegacyRoute({ roles: BB_WRITE_ROLES }), async (req, res) => {
  try {
    const { bloodGroup, component = "Whole Blood", unitsCount = 1, requestId, organizationId = null } = req.body;
    if (!bloodGroup || !requestId) {
      return res.status(400).json({ success: false, message: "bloodGroup and requestId are required." });
    }
    const result = await bloodInventoryService.reserveUnitsFefoAtomic({
      bloodGroup,
      component,
      unitsCount: Math.max(1, parseInt(unitsCount, 10) || 1),
      requestId,
      organizationId,
      reservedBy: req.auth?.fullName || "Blood Bank Officer",
    });
    if (!result.success) return res.status(409).json(result);
    emitInventoryRefresh("blood-units", { requestId });
    res.status(200).json(result);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Dispose / Quarantine / Damage Unit
router.post("/api/bloodbank/units/:unitId/dispose", guardLegacyRoute({ roles: [ROLES.SUPER_ADMIN, ROLES.BLOOD_BANK_ADMIN, ROLES.BLOOD_BANK_STAFF] }), async (req, res) => {
  try {
    const { nextStatus = "Disposed", reason = "Safety/expiry disposal" } = req.body;
    if (!["Disposed", "Damaged", "Quarantined", "Expired"].includes(nextStatus)) {
      return res.status(400).json({ success: false, message: "Invalid disposal status." });
    }
    const unit = await BloodUnit.findById(req.params.unitId);
    if (!unit) return res.status(404).json({ success: false, message: "Blood unit not found." });

    const prevStatus = unit.status;
    unit.status = nextStatus;
    unit.disposalReason = reason;
    unit.reservedForRequestId = "";
    unit.movementHistory.push({
      action: `Marked ${nextStatus}`,
      fromStatus: prevStatus,
      toStatus: nextStatus,
      performedBy: req.auth?.fullName || "Blood Bank Officer",
      notes: reason,
      timestamp: new Date(),
    });
    await unit.save();
    emitInventoryRefresh("blood-units", { unitId: unit._id });
    res.status(200).json({ success: true, unit });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// ---------------------------------------------------------------------------
// Inter-Bank Blood Transfers
// ---------------------------------------------------------------------------
router.get("/api/bloodbank/transfers", guardLegacyRoute({ roles: BB_ROLES }), async (_req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) return res.status(200).json({ success: true, transfers: [] });
    const transfers = await BloodTransfer.find({}).sort({ createdAt: -1 }).limit(100).lean();
    res.status(200).json({ success: true, transfers });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/bloodbank/transfers", guardLegacyRoute({ roles: BB_WRITE_ROLES }), async (req, res) => {
  try {
    const { fromBloodBankId, fromBloodBankName, toBloodBankId, toBloodBankName, bloodGroup, component = "Whole Blood", unitsCount = 1, notes = "" } = req.body;
    if (!fromBloodBankName || !toBloodBankName || !BLOOD_GROUPS.includes(bloodGroup)) {
      return res.status(400).json({ success: false, message: "Source, destination, and valid bloodGroup are required." });
    }
    const transfer = await BloodTransfer.create({
      transferNumber: `TRN-${Date.now().toString().slice(-6)}`,
      fromBloodBankId: fromBloodBankId || "bank_a",
      fromBloodBankName,
      toBloodBankId: toBloodBankId || "bank_b",
      toBloodBankName,
      bloodGroup,
      component,
      unitsCount: Math.max(1, parseInt(unitsCount, 10) || 1),
      requestedBy: req.auth?.fullName || "Blood Bank Coordinator",
      notes,
    });
    res.status(201).json({ success: true, transfer });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.patch("/api/bloodbank/transfers/:id/status", guardLegacyRoute({ roles: [ROLES.SUPER_ADMIN, ROLES.BLOOD_BANK_ADMIN, ROLES.BLOOD_BANK_STAFF] }), async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ["Requested", "Approved", "Dispatched", "Received", "Rejected", "Cancelled"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid transfer status." });
    }
    const patch = { status };
    if (status === "Approved") patch.approvedBy = req.auth?.fullName || "Admin";
    if (status === "Dispatched") patch.dispatchedAt = new Date();
    if (status === "Received") patch.receivedAt = new Date();

    const transfer = await BloodTransfer.findByIdAndUpdate(req.params.id, { $set: patch }, { new: true });
    if (!transfer) return res.status(404).json({ success: false, message: "Transfer not found." });
    res.status(200).json({ success: true, transfer });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// ---------------------------------------------------------------------------
// Component Compatibility & Smart Blood Bank Routing
// ---------------------------------------------------------------------------
router.get("/api/blood/compatibility", (req, res) => {
  const { bloodGroup = "O+", component = "Whole Blood" } = req.query;
  res.status(200).json({
    success: true,
    ...bloodInventoryService.getCompatibleDonorGroups(bloodGroup, component),
  });
});

router.get("/api/blood-requests/recommend-banks", guardLegacyRoute(), async (req, res) => {
  try {
    const { bloodGroup = "O+", component = "Whole Blood", units = 1, state = "", city = "", lat = 0, lng = 0 } = req.query;
    const BloodBank = mongoose.models.BloodBank;
    const BloodInventory = mongoose.models.BloodInventory;

    if (mongoose.connection.readyState !== 1) {
      return res.status(200).json({ success: true, recommendations: [], clinicalAdvisory: bloodInventoryService.CLINICAL_COMPATIBILITY_DISCLAIMER });
    }

    const [orgs, legacyBanks, inventoryRecords, bloodUnits] = await Promise.all([
      Organization.find({ type: { $in: ["blood_bank", "hybrid"] }, isActive: true }).lean(),
      BloodBank ? BloodBank.find({ isDeleted: { $ne: true } }).lean() : [],
      BloodInventory ? BloodInventory.find({}).lean() : [],
      BloodUnit.find({ status: "Available", screeningStatus: "Cleared" }).lean(),
    ]);

    const combinedBanks = [
      ...orgs,
      ...legacyBanks.map((b) => ({
        _id: b._id,
        name: b.name || b.hospital,
        city: b.city,
        state: b.state,
        phone: b.phone,
        verificationStatus: b.verificationStatus,
      })),
    ];

    const recommendations = bloodInventoryService.rankBloodBanksForRequest({
      bloodBanks: combinedBanks,
      inventoryRecords,
      bloodUnits,
      bloodGroup,
      component,
      unitsNeeded: Math.max(1, parseInt(units, 10) || 1),
      targetState: state,
      targetCity: city,
      targetLat: Number(lat) || 0,
      targetLng: Number(lng) || 0,
    });

    res.status(200).json({
      success: true,
      recommendations: recommendations.slice(0, 15),
      compatibility: bloodInventoryService.getCompatibleDonorGroups(bloodGroup, component),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Controlled State Machine Endpoint for Blood Requests
router.post("/api/blood-requests/:requestId/transition", guardLegacyRoute({ roles: BB_ROLES.concat([ROLES.DOCTOR, ROLES.NURSE]) }), async (req, res) => {
  try {
    const BloodRequest = mongoose.models.BloodRequest;
    if (!BloodRequest || mongoose.connection.readyState !== 1) {
      return res.status(503).json({ success: false, message: "Database unavailable." });
    }

    const br = await BloodRequest.findById(req.params.requestId);
    if (!br) return res.status(404).json({ success: false, message: "Blood request not found." });

    const { targetStatus, notes = "", reserveUnitsFefo = false, bloodBankId = "" } = req.body;
    const actorRole = req.auth?.role || req.body.actorRole || ROLES.HOSPITAL_STAFF;
    const actorName = req.auth?.fullName || req.body.actorName || "Clinical Officer";

    const check = bloodRequestStateMachine.validateTransitionRequest({
      currentStatus: br.status,
      targetStatus,
      actorRole,
    });
    if (!check.valid) {
      return res.status(check.code).json({ success: false, message: check.message });
    }

    let reservationDetails = null;
    if (targetStatus === "Stock Reserved" && reserveUnitsFefo) {
      const resv = await bloodInventoryService.reserveUnitsFefoAtomic({
        bloodGroup: br.bloodGroup,
        component: br.component || "Whole Blood",
        unitsCount: br.units || 1,
        requestId: br._id,
        organizationId: bloodBankId || null,
        reservedBy: actorName,
      });
      if (!resv.success) return res.status(409).json(resv);
      reservationDetails = resv;
    }

    br.status = targetStatus;
    br.timeline = br.timeline || [];
    br.timeline.push({
      status: targetStatus,
      updatedBy: req.auth?.clerkId || actorRole,
      updatedByName: actorName,
      timestamp: new Date().toISOString(),
      notes,
    });
    await br.save();

    await notificationService.createAndSendNotification({
      recipientUserId: br.patientId,
      recipientRole: "patient",
      recipientEmail: br.patientEmail,
      recipientName: br.patientName,
      senderUserId: req.auth?.clerkId || "system",
      senderRole: actorRole,
      senderName: actorName,
      title: `Blood Request ${targetStatus}`,
      message: `Your blood requisition #${br.requestNumber} (${br.bloodGroup}) is now ${targetStatus}.`,
      notificationType: `Request ${targetStatus}`,
      relatedEntityType: "BloodRequest",
      relatedEntityId: br._id,
      requestId: br._id,
      priority: br.urgency === "Critical" ? "Critical" : "Normal",
      actionUrl: "/patient/blood-requests",
    });

    emitInventoryRefresh("blood-requests", { requestId: br._id, status: targetStatus });
    res.status(200).json({ success: true, bloodRequest: br, reservationDetails });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ---------------------------------------------------------------------------
// Public Privacy-Safe QR Verification Endpoints
// ---------------------------------------------------------------------------
router.get("/api/verify/blood-unit/:unitCode", async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) return res.status(503).json({ verified: false, message: "Verification service offline." });
    const unit = await BloodUnit.findOne({ unitCode: req.params.unitCode }).lean();
    if (!unit) return res.status(404).json({ verified: false, message: "Blood unit record not found." });

    const today = new Date().toISOString().split("T")[0];
    res.status(200).json({
      verified: true,
      unitCode: unit.unitCode,
      bloodGroup: unit.bloodGroup,
      component: unit.component,
      collectionDate: unit.collectionDate,
      expiryDate: unit.expiryDate,
      isExpired: unit.expiryDate <= today || unit.status === "Expired",
      screeningStatus: unit.screeningStatus,
      status: unit.status,
      collectionCenter: unit.collectionCenter,
      // Explicitly omit donor/patient identity for privacy
    });
  } catch (err) {
    res.status(500).json({ verified: false, message: err.message });
  }
});

router.get("/api/verify/certificate/:certNumber", async (req, res) => {
  try {
    const Certificate = mongoose.models.Certificate;
    if (!Certificate || mongoose.connection.readyState !== 1) {
      return res.status(503).json({ verified: false, message: "Verification service offline." });
    }
    const cert = await Certificate.findOne({ certificateNumber: req.params.certNumber }).lean();
    if (!cert) return res.status(404).json({ verified: false, message: "Certificate not found." });

    res.status(200).json({
      verified: true,
      certificateNumber: cert.certificateNumber,
      bloodGroup: cert.bloodGroup,
      bloodBankName: cert.bloodBankName,
      issuedDate: cert.issuedDate || cert.donationDate,
      certificateType: cert.certificateType,
      // Minimize personal exposure: initials only
      donorInitials: (cert.donorName || "Donor")
        .split(/\s+/)
        .map((w) => (w ? `${w[0].toUpperCase()}.` : ""))
        .join(" "),
    });
  } catch (err) {
    res.status(500).json({ verified: false, message: err.message });
  }
});

module.exports = router;
