const mongoose = require("mongoose");
const crypto = require("crypto");

const genId = (prefix = "org") => `${prefix}_${crypto.randomBytes(4).toString("hex")}`;

const organizationSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => genId("org") },
    name: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ["hospital", "blood_bank", "hybrid"],
      required: true,
      index: true,
    },
    registrationCode: { type: String, default: "", index: true },
    licenseNumber: { type: String, default: "" },
    ownershipType: { type: String, enum: ["Government", "Private", "Trust", "NGO"], default: "Government" },
    verificationStatus: {
      type: String,
      enum: ["Pending", "Verified", "Suspended", "Rejected"],
      default: "Pending",
      index: true,
    },
    isActive: { type: Boolean, default: true },
    address: { type: String, default: "" },
    city: { type: String, default: "", index: true },
    state: { type: String, default: "", index: true },
    pincode: { type: String, default: "" },
    coordinates: {
      latitude: { type: Number, default: 0 },
      longitude: { type: Number, default: 0 },
    },
    phone: { type: String, default: "" },
    emergencyPhone: { type: String, default: "" },
    email: { type: String, default: "" },
    operatingHours: { type: String, default: "24/7" },
    bedCapacity: { type: Number, default: 0 },
    bloodStorageCapacity: { type: Number, default: 0 },
    adminClerkIds: [{ type: String }],
    verifiedBy: { type: String, default: "" },
    verifiedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

organizationSchema.index({ type: 1, state: 1, city: 1 });

const departmentSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => genId("dept") },
    organizationId: { type: String, default: "default_hospital", index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, default: "", trim: true },
    description: { type: String, default: "" },
    headDoctorId: { type: String, default: "" },
    headDoctorName: { type: String, default: "" },
    contactExtension: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

departmentSchema.index({ organizationId: 1, name: 1 }, { unique: true });

const Organization = mongoose.models.Organization || mongoose.model("Organization", organizationSchema);
const Department = mongoose.models.Department || mongoose.model("Department", departmentSchema);

module.exports = {
  Organization,
  Department,
};
