const mongoose = require("mongoose");
const crypto = require("crypto");

const genId = (prefix) => `${prefix}_${crypto.randomBytes(4).toString("hex")}`;

const staffProfileSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => genId("stf") },
    clerkId: { type: String, required: true, unique: true },
    employeeId: { type: String, required: true, unique: true },
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, index: true },
    phone: { type: String, default: "" },
    organizationId: { type: String, default: "default_hospital", index: true },
    organizationName: { type: String, default: "Central Clinical Facility" },
    departmentId: { type: String, default: "" },
    department: { type: String, default: "General Medicine", index: true },
    role: {
      type: String,
      enum: [
        "super_admin",
        "hospital_admin",
        "hospital_staff",
        "doctor",
        "nurse",
        "blood_bank_admin",
        "blood_bank_staff",
        "lab_technician",
        "receptionist",
      ],
      required: true,
      index: true,
    },
    designation: { type: String, default: "" },
    joiningDate: { type: String, default: () => new Date().toISOString().split("T")[0] },
    employmentStatus: {
      type: String,
      enum: ["Active", "On Leave", "Suspended", "Inactive"],
      default: "Active",
      index: true,
    },
    isAvailableForEmergencyCall: { type: Boolean, default: false },
    attendanceLog: [
      {
        date: { type: String, required: true },
        status: { type: String, enum: ["Present", "Absent", "Late", "Half Day", "On Leave"], default: "Present" },
        checkInTime: { type: String, default: "" },
        checkOutTime: { type: String, default: "" },
        markedBy: { type: String, default: "" },
      },
    ],
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const shiftScheduleSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => genId("shf") },
    organizationId: { type: String, default: "default_hospital", index: true },
    staffId: { type: String, required: true, index: true },
    staffClerkId: { type: String, default: "", index: true },
    staffName: { type: String, required: true },
    department: { type: String, required: true },
    shiftDate: { type: String, required: true, index: true },
    shiftType: { type: String, enum: ["Morning", "Evening", "Night", "On-Call Emergency"], default: "Morning" },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    assignedWard: { type: String, default: "" },
    status: { type: String, enum: ["Scheduled", "Active", "Completed", "Cancelled"], default: "Scheduled" },
    createdBy: { type: String, default: "" },
  },
  { timestamps: true }
);

shiftScheduleSchema.index({ staffId: 1, shiftDate: 1, startTime: 1 });

const leaveRequestSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => genId("lvr") },
    organizationId: { type: String, default: "default_hospital", index: true },
    staffId: { type: String, required: true, index: true },
    staffClerkId: { type: String, default: "", index: true },
    staffName: { type: String, required: true },
    department: { type: String, default: "" },
    leaveType: { type: String, enum: ["Annual", "Sick", "Emergency", "Compensatory"], default: "Annual" },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    reason: { type: String, required: true },
    status: { type: String, enum: ["Pending", "Approved", "Rejected", "Cancelled"], default: "Pending", index: true },
    reviewedBy: { type: String, default: "" },
    reviewedByName: { type: String, default: "" },
    reviewedAt: { type: Date, default: null },
    reviewNotes: { type: String, default: "" },
  },
  { timestamps: true }
);

const bedSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => genId("bed") },
    organizationId: { type: String, default: "default_hospital", index: true },
    bedNumber: { type: String, required: true },
    ward: { type: String, required: true },
    floor: { type: String, default: "Ground" },
    bedType: {
      type: String,
      enum: ["General", "ICU", "Emergency", "Private", "Isolation"],
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["Available", "Occupied", "Reserved", "Maintenance"],
      default: "Available",
      index: true,
    },
    currentPatientId: { type: String, default: "" },
    currentPatientName: { type: String, default: "" },
    assignedDoctorId: { type: String, default: "" },
    assignedDoctorName: { type: String, default: "" },
    admittedAt: { type: Date, default: null },
    allocationHistory: [
      {
        action: { type: String, enum: ["Admitted", "Transferred", "Discharged", "Reserved", "Maintenance"] },
        patientId: { type: String, default: "" },
        patientName: { type: String, default: "" },
        performedBy: { type: String, default: "" },
        notes: { type: String, default: "" },
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

bedSchema.index({ organizationId: 1, bedNumber: 1 }, { unique: true });

const medicalEquipmentSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => genId("eqp") },
    organizationId: { type: String, default: "default_hospital", index: true },
    assetCode: { type: String, required: true },
    name: { type: String, required: true },
    category: {
      type: String,
      enum: ["Ventilator", "Oxygen Cylinder", "Wheelchair", "Patient Monitor", "Diagnostic", "OT Equipment", "Other"],
      required: true,
      index: true,
    },
    department: { type: String, default: "General" },
    location: { type: String, default: "" },
    status: {
      type: String,
      enum: ["Available", "Allocated", "Maintenance", "Out of Service"],
      default: "Available",
      index: true,
    },
    allocatedToWard: { type: String, default: "" },
    allocatedToPatientId: { type: String, default: "" },
    lastMaintenanceDate: { type: String, default: "" },
    nextMaintenanceDate: { type: String, default: "" },
    history: [
      {
        action: { type: String },
        details: { type: String },
        performedBy: { type: String },
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

medicalEquipmentSchema.index({ organizationId: 1, assetCode: 1 }, { unique: true });

const ambulanceSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => genId("amb") },
    organizationId: { type: String, default: "default_hospital", index: true },
    vehicleNumber: { type: String, required: true, unique: true },
    vehicleType: { type: String, enum: ["Basic Life Support", "Advanced Life Support", "Patient Transport", "Blood Courier"], default: "Basic Life Support" },
    driverName: { type: String, required: true },
    driverPhone: { type: String, required: true },
    status: {
      type: String,
      enum: ["Available", "Dispatched", "En Route", "Returning", "Maintenance"],
      default: "Available",
      index: true,
    },
    activeDispatch: {
      requestId: { type: String, default: "" },
      destination: { type: String, default: "" },
      dispatchedAt: { type: Date, default: null },
      contactNumber: { type: String, default: "" },
      notes: { type: String, default: "" },
    },
    tripHistory: [
      {
        requestId: { type: String, default: "" },
        destination: { type: String, default: "" },
        status: { type: String, default: "" },
        dispatchedAt: { type: Date },
        completedAt: { type: Date },
        dispatchedBy: { type: String, default: "" },
      },
    ],
  },
  { timestamps: true }
);

const StaffProfile = mongoose.models.StaffProfile || mongoose.model("StaffProfile", staffProfileSchema);
const ShiftSchedule = mongoose.models.ShiftSchedule || mongoose.model("ShiftSchedule", shiftScheduleSchema);
const LeaveRequest = mongoose.models.LeaveRequest || mongoose.model("LeaveRequest", leaveRequestSchema);
const Bed = mongoose.models.Bed || mongoose.model("Bed", bedSchema);
const MedicalEquipment = mongoose.models.MedicalEquipment || mongoose.model("MedicalEquipment", medicalEquipmentSchema);
const Ambulance = mongoose.models.Ambulance || mongoose.model("Ambulance", ambulanceSchema);

module.exports = {
  StaffProfile,
  ShiftSchedule,
  LeaveRequest,
  Bed,
  MedicalEquipment,
  Ambulance,
};
