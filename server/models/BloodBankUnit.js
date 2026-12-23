const mongoose = require("mongoose");
const crypto = require("crypto");

const genId = (prefix) => `${prefix}_${crypto.randomBytes(4).toString("hex")}`;

const BLOOD_COMPONENTS = [
  "Whole Blood",
  "Packed Red Blood Cells",
  "Plasma",
  "Platelets",
  "Cryoprecipitate",
];

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const bloodUnitSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => genId("bu") },
    unitCode: { type: String, required: true, unique: true },
    barcodeValue: { type: String, default: "" },
    qrCodeDataUrl: { type: String, default: "" },
    bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true, index: true },
    component: { type: String, enum: BLOOD_COMPONENTS, default: "Whole Blood", index: true },
    volumeMl: { type: Number, default: 450, min: 1 },
    batchId: { type: String, default: () => `BATCH-${Date.now().toString().slice(-6)}` },
    collectionDate: { type: String, required: true },
    expiryDate: { type: String, required: true, index: true },
    collectionCenter: { type: String, required: true },
    organizationId: { type: String, default: "default_blood_bank", index: true },
    donorRefId: { type: String, default: "" },
    donorClerkId: { type: String, default: "" },
    screeningStatus: {
      type: String,
      enum: ["Pending", "Screened", "Cleared", "Reactive", "Failed"],
      default: "Pending",
      index: true,
    },
    testingStatus: {
      type: String,
      enum: ["Untested", "In Progress", "Verified Clean", "Failed"],
      default: "Untested",
      index: true,
    },
    testedBy: { type: String, default: "" },
    testedAt: { type: Date, default: null },
    storageLocation: { type: String, default: "Cold Room A - Rack 1" },
    storageTempCelsius: { type: String, default: "2°C to 6°C" },
    status: {
      type: String,
      enum: [
        "Quarantined",
        "Available",
        "Reserved",
        "Issued",
        "Dispatched",
        "Returned",
        "Damaged",
        "Expired",
        "Disposed",
      ],
      default: "Quarantined",
      index: true,
    },
    reservedForRequestId: { type: String, default: "" },
    issuedToHospital: { type: String, default: "" },
    disposalReason: { type: String, default: "" },
    movementHistory: [
      {
        action: { type: String, required: true },
        fromStatus: { type: String, default: "" },
        toStatus: { type: String, default: "" },
        location: { type: String, default: "" },
        performedBy: { type: String, default: "" },
        notes: { type: String, default: "" },
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

bloodUnitSchema.index({ organizationId: 1, bloodGroup: 1, component: 1, status: 1, expiryDate: 1 });

const stockReservationSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => genId("res") },
    requestId: { type: String, required: true, index: true },
    organizationId: { type: String, default: "default_blood_bank" },
    bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true },
    component: { type: String, enum: BLOOD_COMPONENTS, default: "Whole Blood" },
    unitIds: [{ type: String, required: true }],
    unitsCount: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ["Active", "Fulfilled", "Released", "Expired"],
      default: "Active",
      index: true,
    },
    expiresAt: { type: Date, required: true, index: true },
    reservedBy: { type: String, default: "" },
    releasedBy: { type: String, default: "" },
  },
  { timestamps: true }
);

const bloodTransferSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => genId("trn") },
    transferNumber: { type: String, required: true, unique: true },
    fromBloodBankId: { type: String, required: true, index: true },
    fromBloodBankName: { type: String, required: true },
    toBloodBankId: { type: String, required: true, index: true },
    toBloodBankName: { type: String, required: true },
    bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true },
    component: { type: String, enum: BLOOD_COMPONENTS, default: "Whole Blood" },
    unitIds: [{ type: String }],
    unitsCount: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ["Requested", "Approved", "Dispatched", "Received", "Rejected", "Cancelled"],
      default: "Requested",
      index: true,
    },
    requestedBy: { type: String, default: "" },
    approvedBy: { type: String, default: "" },
    dispatchedAt: { type: Date, default: null },
    receivedAt: { type: Date, default: null },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

const BloodUnit = mongoose.models.BloodUnit || mongoose.model("BloodUnit", bloodUnitSchema);
const StockReservation = mongoose.models.StockReservation || mongoose.model("StockReservation", stockReservationSchema);
const BloodTransfer = mongoose.models.BloodTransfer || mongoose.model("BloodTransfer", bloodTransferSchema);

module.exports = {
  BloodUnit,
  StockReservation,
  BloodTransfer,
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
};
