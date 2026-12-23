/**
 * HemoCare 2.0 Hospital Staff, Departments & Resource Management Routes
 */

const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const { Department } = require("../models/Organization");
const {
  StaffProfile,
  ShiftSchedule,
  LeaveRequest,
  Bed,
  MedicalEquipment,
  Ambulance,
} = require("../models/HospitalOperations");
const resourceService = require("../services/resourceService");
const notificationService = require("../services/notificationService");
const { guardLegacyRoute } = require("../middleware/auth");
const { ROLES, normalizeRole } = require("../config/roles");

let globalIo = null;
function setSocketIo(io) {
  globalIo = io;
}
router.setSocketIo = setSocketIo;

const DEFAULT_DEPARTMENTS = [
  "Emergency",
  "Cardiology",
  "Neurology",
  "Orthopedics",
  "Pediatrics",
  "General Medicine",
  "Surgery",
  "ICU",
  "Laboratory",
  "Blood Bank",
  "Radiology",
  "Administration",
];

const HOSPITAL_OPS_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.HOSPITAL_ADMIN,
  ROLES.HOSPITAL_STAFF,
  ROLES.DOCTOR,
  ROLES.NURSE,
  ROLES.RECEPTIONIST,
];

const HOSPITAL_ADMIN_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.HOSPITAL_ADMIN,
  ROLES.HOSPITAL_STAFF,
];

function emitResourceRefresh(entity, detail = {}) {
  if (globalIo) {
    globalIo.emit("data:refresh", { entity, ...detail, timestamp: new Date().toISOString() });
  }
}

// ---------------------------------------------------------------------------
// Departments
// ---------------------------------------------------------------------------
router.get("/api/hospital/departments", async (_req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(200).json({ success: true, departments: DEFAULT_DEPARTMENTS.map((name) => ({ name, isDefault: true })) });
    }
    let departments = await Department.find({ isActive: true }).sort({ name: 1 }).lean();
    if (departments.length === 0) {
      await Department.insertMany(
        DEFAULT_DEPARTMENTS.map((name, i) => ({
          organizationId: "default_hospital",
          name,
          code: name.slice(0, 4).toUpperCase() + (i + 1),
          isDefault: true,
        })),
        { ordered: false }
      ).catch(() => {});
      departments = await Department.find({ isActive: true }).sort({ name: 1 }).lean();
    }
    res.status(200).json({ success: true, departments });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/hospital/departments", guardLegacyRoute({ roles: HOSPITAL_ADMIN_ROLES }), async (req, res) => {
  try {
    const { name, code = "", description = "", organizationId = "default_hospital", headDoctorName = "", contactExtension = "" } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: "Department name is required." });
    }
    const dept = await Department.create({
      organizationId,
      name: name.trim(),
      code: code.trim() || name.trim().slice(0, 4).toUpperCase(),
      description,
      headDoctorName,
      contactExtension,
    });
    res.status(201).json({ success: true, department: dept });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// ---------------------------------------------------------------------------
// Staff Management (Profiles, Attendance, Shifts, Leaves)
// ---------------------------------------------------------------------------
router.get("/api/hospital/staff", guardLegacyRoute({ roles: [...HOSPITAL_OPS_ROLES, ROLES.BLOOD_BANK_ADMIN] }), async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) return res.status(200).json({ success: true, staff: [] });
    const { department, role, status, onCall } = req.query;
    const filter = { isDeleted: { $ne: true } };
    if (department) filter.department = department;
    if (role) filter.role = normalizeRole(role);
    if (status) filter.employmentStatus = status;
    if (onCall === "true") filter.isAvailableForEmergencyCall = true;
    const staff = await StaffProfile.find(filter).sort({ createdAt: -1 }).lean();
    res.status(200).json({ success: true, staff });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/hospital/staff", guardLegacyRoute({ roles: HOSPITAL_ADMIN_ROLES }), async (req, res) => {
  try {
    const {
      clerkId,
      fullName,
      email,
      phone = "",
      department = "General Medicine",
      role = ROLES.HOSPITAL_STAFF,
      designation = "",
      organizationId = "default_hospital",
      organizationName = "Central Clinical Facility",
      joiningDate,
      isAvailableForEmergencyCall = false,
    } = req.body;

    if (!fullName || !email) {
      return res.status(400).json({ success: false, message: "fullName and email are required." });
    }

    const employeeId = `EMP-${Date.now().toString().slice(-6)}-${Math.floor(10 + Math.random() * 89)}`;
    const staff = await StaffProfile.create({
      clerkId: clerkId || `staff_${employeeId}`,
      employeeId,
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      phone,
      department,
      role: normalizeRole(role) || ROLES.HOSPITAL_STAFF,
      designation,
      organizationId,
      organizationName,
      joiningDate: joiningDate || new Date().toISOString().split("T")[0],
      isAvailableForEmergencyCall: Boolean(isAvailableForEmergencyCall),
    });

    emitResourceRefresh("staff", { staffId: staff._id });
    res.status(201).json({ success: true, staff });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.patch("/api/hospital/staff/:staffId", guardLegacyRoute({ roles: HOSPITAL_ADMIN_ROLES }), async (req, res) => {
  try {
    const allowed = ["department", "designation", "employmentStatus", "phone", "isAvailableForEmergencyCall", "role"];
    const patch = {};
    for (const k of allowed) {
      if (req.body[k] !== undefined) {
        patch[k] = k === "role" ? normalizeRole(req.body[k]) : req.body[k];
      }
    }
    const updated = await StaffProfile.findByIdAndUpdate(req.params.staffId, { $set: patch }, { new: true });
    if (!updated) return res.status(404).json({ success: false, message: "Staff profile not found." });
    emitResourceRefresh("staff", { staffId: updated._id });
    res.status(200).json({ success: true, staff: updated });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.post("/api/hospital/staff/:staffId/attendance", guardLegacyRoute({ roles: HOSPITAL_OPS_ROLES }), async (req, res) => {
  try {
    const { date = new Date().toISOString().split("T")[0], status = "Present", checkInTime = "", checkOutTime = "" } = req.body;
    const staff = await StaffProfile.findByIdAndUpdate(
      req.params.staffId,
      {
        $push: {
          attendanceLog: {
            date,
            status,
            checkInTime,
            checkOutTime,
            markedBy: req.auth?.clerkId || "staff",
          },
        },
      },
      { new: true }
    );
    if (!staff) return res.status(404).json({ success: false, message: "Staff member not found." });
    res.status(200).json({ success: true, staff });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.get("/api/hospital/shifts", guardLegacyRoute({ roles: HOSPITAL_OPS_ROLES }), async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) return res.status(200).json({ success: true, shifts: [] });
    const filter = req.query.shiftDate ? { shiftDate: req.query.shiftDate } : {};
    const shifts = await ShiftSchedule.find(filter).sort({ shiftDate: 1, startTime: 1 }).lean();
    res.status(200).json({ success: true, shifts });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/hospital/shifts", guardLegacyRoute({ roles: HOSPITAL_ADMIN_ROLES }), async (req, res) => {
  try {
    const { staffId, staffClerkId = "", staffName, department, shiftDate, shiftType = "Morning", startTime, endTime, assignedWard = "" } = req.body;
    if (!staffId || !staffName || !department || !shiftDate || !startTime || !endTime) {
      return res.status(400).json({ success: false, message: "Missing required shift schedule fields." });
    }
    // Prevent overlapping shifts for the same staff on same date & startTime
    const conflict = await ShiftSchedule.findOne({ staffId, shiftDate, startTime, status: { $ne: "Cancelled" } }).lean();
    if (conflict) {
      return res.status(409).json({ success: false, message: "Staff member already has a shift at this date and start time." });
    }
    const shift = await ShiftSchedule.create({
      staffId,
      staffClerkId,
      staffName,
      department,
      shiftDate,
      shiftType,
      startTime,
      endTime,
      assignedWard,
      createdBy: req.auth?.clerkId || "admin",
    });

    if (staffClerkId) {
      await notificationService.createAndSendNotification({
        recipientUserId: staffClerkId,
        recipientRole: "hospital_staff",
        recipientName: staffName,
        title: "Shift Assigned",
        message: `You are scheduled for ${shiftType} shift (${department}) on ${shiftDate} (${startTime}-${endTime}).`,
        notificationType: "Shift Assignment",
        relatedEntityType: "Other",
        actionUrl: "/hospital-operations",
      });
    }

    emitResourceRefresh("shifts", { shiftId: shift._id });
    res.status(201).json({ success: true, shift });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.get("/api/hospital/leaves", guardLegacyRoute({ roles: [...HOSPITAL_OPS_ROLES, ROLES.BLOOD_BANK_STAFF, ROLES.BLOOD_BANK_ADMIN, ROLES.LAB_TECHNICIAN] }), async (_req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) return res.status(200).json({ success: true, leaves: [] });
    const leaves = await LeaveRequest.find({}).sort({ createdAt: -1 }).lean();
    res.status(200).json({ success: true, leaves });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/hospital/leaves", guardLegacyRoute({ roles: [...HOSPITAL_OPS_ROLES, ROLES.BLOOD_BANK_STAFF, ROLES.LAB_TECHNICIAN] }), async (req, res) => {
  try {
    const { staffId, staffClerkId = "", staffName, department = "", leaveType = "Annual", startDate, endDate, reason } = req.body;
    if (!startDate || !endDate || !reason) {
      return res.status(400).json({ success: false, message: "startDate, endDate, and reason are required." });
    }
    const leave = await LeaveRequest.create({
      staffId: staffId || req.auth?.clerkId || "staff",
      staffClerkId: staffClerkId || req.auth?.clerkId || "",
      staffName: staffName || req.auth?.fullName || "Staff Member",
      department,
      leaveType,
      startDate,
      endDate,
      reason,
    });
    res.status(201).json({ success: true, leave });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.patch("/api/hospital/leaves/:leaveId/review", guardLegacyRoute({ roles: HOSPITAL_ADMIN_ROLES }), async (req, res) => {
  try {
    const { status, reviewNotes = "" } = req.body;
    if (!["Approved", "Rejected"].includes(status)) {
      return res.status(400).json({ success: false, message: "status must be Approved or Rejected." });
    }
    const leave = await LeaveRequest.findByIdAndUpdate(
      req.params.leaveId,
      {
        $set: {
          status,
          reviewNotes,
          reviewedBy: req.auth?.clerkId || "admin",
          reviewedByName: req.auth?.fullName || "Hospital Admin",
          reviewedAt: new Date(),
        },
      },
      { new: true }
    );
    if (!leave) return res.status(404).json({ success: false, message: "Leave request not found." });

    if (leave.staffClerkId) {
      await notificationService.createAndSendNotification({
        recipientUserId: leave.staffClerkId,
        recipientRole: "hospital_staff",
        recipientName: leave.staffName,
        title: `Leave Request ${status}`,
        message: `Your ${leave.leaveType} leave (${leave.startDate} to ${leave.endDate}) was ${status}.`,
        notificationType: "Leave Decision",
        relatedEntityType: "Other",
        actionUrl: "/hospital-operations",
      });
    }

    res.status(200).json({ success: true, leave });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// ---------------------------------------------------------------------------
// Hospital Resource Management (Beds, Equipment, Ambulances)
// ---------------------------------------------------------------------------
router.get("/api/resources/beds", guardLegacyRoute({ roles: HOSPITAL_OPS_ROLES }), async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) return res.status(200).json({ success: true, beds: [] });
    const filter = {};
    if (req.query.bedType) filter.bedType = req.query.bedType;
    if (req.query.status) filter.status = req.query.status;
    const beds = await Bed.find(filter).sort({ ward: 1, bedNumber: 1 }).lean();
    res.status(200).json({ success: true, beds });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/resources/beds", guardLegacyRoute({ roles: HOSPITAL_ADMIN_ROLES }), async (req, res) => {
  try {
    const { bedNumber, ward, floor = "Ground", bedType = "General", organizationId = "default_hospital" } = req.body;
    if (!bedNumber || !ward) return res.status(400).json({ success: false, message: "bedNumber and ward are required." });
    const bed = await Bed.create({ bedNumber: bedNumber.trim(), ward: ward.trim(), floor, bedType, organizationId });
    emitResourceRefresh("beds", { bedId: bed._id });
    res.status(201).json({ success: true, bed });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.post("/api/resources/beds/:bedId/admit", guardLegacyRoute({ roles: HOSPITAL_OPS_ROLES }), async (req, res) => {
  try {
    const { patientId, patientName, doctorId = "", doctorName = "", notes = "" } = req.body;
    if (!patientId || !patientName) return res.status(400).json({ success: false, message: "patientId and patientName are required." });
    const result = await resourceService.admitPatientToBedAtomic({
      bedId: req.params.bedId,
      patientId,
      patientName,
      doctorId,
      doctorName,
      performedBy: req.auth?.fullName || "Hospital Staff",
      notes,
    });
    if (!result.success) return res.status(409).json(result);
    emitResourceRefresh("beds", { bedId: req.params.bedId });
    res.status(200).json(result);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/resources/beds/:bedId/discharge", guardLegacyRoute({ roles: HOSPITAL_OPS_ROLES }), async (req, res) => {
  try {
    const result = await resourceService.dischargePatientFromBedAtomic({
      bedId: req.params.bedId,
      performedBy: req.auth?.fullName || "Hospital Staff",
      notes: req.body.notes || "",
    });
    if (!result.success) return res.status(400).json(result);
    emitResourceRefresh("beds", { bedId: req.params.bedId });
    res.status(200).json(result);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/resources/beds/transfer", guardLegacyRoute({ roles: HOSPITAL_OPS_ROLES }), async (req, res) => {
  try {
    const { fromBedId, toBedId, notes = "" } = req.body;
    const result = await resourceService.transferPatientBedAtomic({
      fromBedId,
      toBedId,
      performedBy: req.auth?.fullName || "Hospital Staff",
      notes,
    });
    if (!result.success) return res.status(409).json(result);
    emitResourceRefresh("beds", { fromBedId, toBedId });
    res.status(200).json(result);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Equipment
router.get("/api/resources/equipment", guardLegacyRoute({ roles: HOSPITAL_OPS_ROLES }), async (_req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) return res.status(200).json({ success: true, equipment: [] });
    const equipment = await MedicalEquipment.find({}).sort({ category: 1, name: 1 }).lean();
    res.status(200).json({ success: true, equipment });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/resources/equipment", guardLegacyRoute({ roles: HOSPITAL_ADMIN_ROLES }), async (req, res) => {
  try {
    const { assetCode, name, category = "Other", department = "General", location = "", nextMaintenanceDate = "" } = req.body;
    if (!name) return res.status(400).json({ success: false, message: "Equipment name is required." });
    const eq = await MedicalEquipment.create({
      assetCode: assetCode || `EQ-${Date.now().toString().slice(-6)}`,
      name,
      category,
      department,
      location,
      nextMaintenanceDate,
    });
    emitResourceRefresh("equipment", { equipmentId: eq._id });
    res.status(201).json({ success: true, equipment: eq });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.post("/api/resources/equipment/:id/allocate", guardLegacyRoute({ roles: HOSPITAL_OPS_ROLES }), async (req, res) => {
  try {
    const result = await resourceService.allocateEquipmentAtomic({
      equipmentId: req.params.id,
      ward: req.body.ward || "ICU",
      patientId: req.body.patientId || "",
      performedBy: req.auth?.fullName || "Hospital Staff",
    });
    if (!result.success) return res.status(409).json(result);
    emitResourceRefresh("equipment", { equipmentId: req.params.id });
    res.status(200).json(result);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/resources/equipment/:id/return", guardLegacyRoute({ roles: HOSPITAL_OPS_ROLES }), async (req, res) => {
  try {
    const eq = await MedicalEquipment.findByIdAndUpdate(
      req.params.id,
      {
        $set: { status: "Available", allocatedToWard: "", allocatedToPatientId: "" },
        $push: {
          history: { action: "Returned", details: req.body.notes || "Returned to asset pool", performedBy: req.auth?.fullName || "Staff" },
        },
      },
      { new: true }
    );
    if (!eq) return res.status(404).json({ success: false, message: "Equipment not found." });
    emitResourceRefresh("equipment", { equipmentId: req.params.id });
    res.status(200).json({ success: true, equipment: eq });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.patch("/api/resources/equipment/:id/status", guardLegacyRoute({ roles: HOSPITAL_OPS_ROLES }), async (req, res) => {
  try {
    const { status, notes = "" } = req.body;
    const eq = await MedicalEquipment.findByIdAndUpdate(
      req.params.id,
      {
        $set: { status },
        $push: { history: { action: `Marked ${status}`, details: notes, performedBy: req.auth?.fullName || "Staff" } },
      },
      { new: true }
    );
    if (!eq) return res.status(404).json({ success: false, message: "Equipment not found." });
    emitResourceRefresh("equipment", { equipmentId: req.params.id });
    res.status(200).json({ success: true, equipment: eq });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Ambulances
router.get("/api/resources/ambulances", guardLegacyRoute({ roles: HOSPITAL_OPS_ROLES }), async (_req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) return res.status(200).json({ success: true, ambulances: [] });
    const ambulances = await Ambulance.find({}).sort({ vehicleNumber: 1 }).lean();
    res.status(200).json({ success: true, ambulances });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/resources/ambulances", guardLegacyRoute({ roles: HOSPITAL_ADMIN_ROLES }), async (req, res) => {
  try {
    const { vehicleNumber, vehicleType = "Basic Life Support", driverName, driverPhone } = req.body;
    if (!vehicleNumber || !driverName || !driverPhone) {
      return res.status(400).json({ success: false, message: "vehicleNumber, driverName, and driverPhone are required." });
    }
    const amb = await Ambulance.create({ vehicleNumber: vehicleNumber.toUpperCase().trim(), vehicleType, driverName, driverPhone });
    emitResourceRefresh("ambulances", { ambulanceId: amb._id });
    res.status(201).json({ success: true, ambulance: amb });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.post("/api/resources/ambulances/:id/dispatch", guardLegacyRoute({ roles: HOSPITAL_OPS_ROLES }), async (req, res) => {
  try {
    const { requestId = "", destination, contactNumber = "", notes = "" } = req.body;
    if (!destination) return res.status(400).json({ success: false, message: "destination is required." });
    const result = await resourceService.dispatchAmbulanceAtomic({
      ambulanceId: req.params.id,
      requestId,
      destination,
      contactNumber,
      notes,
      dispatchedBy: req.auth?.fullName || "Hospital Staff",
    });
    if (!result.success) return res.status(409).json(result);
    emitResourceRefresh("ambulances", { ambulanceId: req.params.id });
    res.status(200).json(result);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post("/api/resources/ambulances/:id/complete", guardLegacyRoute({ roles: HOSPITAL_OPS_ROLES }), async (req, res) => {
  try {
    const amb = await Ambulance.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          status: "Available",
          activeDispatch: { requestId: "", destination: "", dispatchedAt: null, contactNumber: "", notes: "" },
        },
      },
      { new: true }
    );
    if (!amb) return res.status(404).json({ success: false, message: "Ambulance not found." });
    emitResourceRefresh("ambulances", { ambulanceId: req.params.id });
    res.status(200).json({ success: true, ambulance: amb });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
