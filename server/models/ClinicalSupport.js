const mongoose = require("mongoose");
const crypto = require("crypto");

const genId = (prefix) => `${prefix}_${crypto.randomBytes(4).toString("hex")}`;

const labTestSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => genId("lab") },
    sampleCode: { type: String, required: true, unique: true },
    testType: {
      type: String,
      enum: [
        "Blood Grouping & Rh",
        "Viral Screening (HIV/HBV/HCV)",
        "Crossmatch Verification",
        "Complete Blood Count",
        "Hemoglobin Check",
        "Other",
      ],
      required: true,
      index: true,
    },
    patientId: { type: String, default: "", index: true },
    patientName: { type: String, default: "" },
    bloodUnitId: { type: String, default: "", index: true },
    bloodRequestId: { type: String, default: "", index: true },
    organizationId: { type: String, default: "default_hospital", index: true },
    status: {
      type: String,
      enum: ["Sample Collected", "Processing", "Pending Verification", "Verified Clear", "Flagged Reactive", "Cancelled"],
      default: "Sample Collected",
      index: true,
    },
    resultSummary: { type: String, default: "" },
    findings: { type: Object, default: {} },
    orderedBy: { type: String, default: "" },
    verifiedBy: { type: String, default: "" },
    verifiedAt: { type: Date, default: null },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

const medicalDocumentSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => genId("doc") },
    ownerUserId: { type: String, required: true, index: true },
    ownerRole: { type: String, default: "patient" },
    title: { type: String, required: true },
    category: {
      type: String,
      enum: ["Lab Report", "Blood Requisition", "Appointment Receipt", "Donation Certificate", "Prescription", "Inventory Report", "Other"],
      required: true,
      index: true,
    },
    relatedEntityId: { type: String, default: "", index: true },
    mimeType: { type: String, default: "application/pdf" },
    sizeBytes: { type: Number, default: 0 },
    storagePath: { type: String, default: "" },
    externalUrl: { type: String, default: "" },
    checksumSha256: { type: String, default: "" },
    accessLog: [
      {
        userId: { type: String },
        role: { type: String },
        action: { type: String },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const supportTicketSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => genId("tkt") },
    ticketNumber: { type: String, required: true, unique: true },
    createdByClerkId: { type: String, required: true, index: true },
    createdByName: { type: String, required: true },
    createdByRole: { type: String, required: true },
    createdByEmail: { type: String, default: "" },
    category: {
      type: String,
      enum: ["Emergency Coordination", "Blood Request Issue", "Appointment Help", "Account & Access", "Payment & Billing", "Technical Bug", "Feedback"],
      default: "Technical Bug",
      index: true,
    },
    priority: { type: String, enum: ["Low", "Normal", "High", "Critical"], default: "Normal", index: true },
    subject: { type: String, required: true },
    description: { type: String, required: true },
    status: { type: String, enum: ["Open", "In Progress", "Waiting on User", "Resolved", "Closed"], default: "Open", index: true },
    assignedToId: { type: String, default: "" },
    assignedToName: { type: String, default: "" },
    replies: [
      {
        authorId: { type: String, required: true },
        authorName: { type: String, required: true },
        authorRole: { type: String, required: true },
        message: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

const paymentTransactionSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => genId("pay") },
    orderId: { type: String, required: true, unique: true },
    provider: { type: String, enum: ["razorpay", "test_stub"], default: "razorpay" },
    paymentId: { type: String, default: "", index: true },
    signatureVerified: { type: Boolean, default: false },
    payerClerkId: { type: String, required: true, index: true },
    relatedEntityType: { type: String, enum: ["BloodRequest", "Appointment", "HospitalService"], default: "BloodRequest" },
    relatedEntityId: { type: String, default: "", index: true },
    amountInr: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "INR" },
    status: {
      type: String,
      enum: ["created", "authorized", "captured", "failed", "refund_initiated", "refunded"],
      default: "created",
      index: true,
    },
    receiptNumber: { type: String, default: "" },
    refundId: { type: String, default: "" },
    refundReason: { type: String, default: "" },
    idempotencyKey: { type: String, default: "", index: true },
    metadata: { type: Object, default: {} },
  },
  { timestamps: true }
);

const emailJobSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => genId("eml") },
    idempotencyKey: { type: String, default: "", index: true },
    to: { type: String, required: true, index: true },
    subject: { type: String, required: true },
    html: { type: String, required: true },
    text: { type: String, default: "" },
    provider: { type: String, default: "smtp" },
    providerMessageId: { type: String, default: "" },
    category: { type: String, default: "System" },
    relatedEntityId: { type: String, default: "" },
    status: {
      type: String,
      enum: ["queued", "processing", "provider_accepted", "delivered", "bounced", "failed", "skipped"],
      default: "queued",
      index: true,
    },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 3 },
    nextRetryAt: { type: Date, default: Date.now, index: true },
    lastError: { type: String, default: "" },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const websiteContentSchema = new mongoose.Schema(
  {
    _id: { type: String, default: "primary_site_content" },
    branding: {
      platformName: { type: String, default: "HemoCare" },
      tagline: { type: String, default: "Clinical Blood Bank & Hospital Resource Network" },
      emergencyHelpline: { type: String, default: "108 / 112" },
      supportEmail: { type: String, default: "support@hemocare.org" },
      logoUrl: { type: String, default: "" },
      faviconUrl: { type: String, default: "" },
    },
    hero: {
      badgeText: { type: String, default: "Hospital Resource & Blood Bank Platform" },
      headline: { type: String, default: "Connecting Healthcare. Saving Lives." },
      subheadline: {
        type: String,
        default: "A unified clinical platform connecting hospitals, blood banks, voluntary donors, and patients through verified blood stock visibility and structured emergency request workflows.",
      },
      primaryCtaText: { type: String, default: "Find Blood Availability" },
      secondaryCtaText: { type: String, default: "Become a Blood Donor" },
    },
    aboutUs: {
      title: { type: String, default: "About HemoCare" },
      summary: {
        type: String,
        default: "HemoCare centralizes blood bank inventory, emergency requisitions, hospital bed & equipment allocation, and donor scheduling within a single role-secured platform.",
      },
    },
    announcements: [
      {
        id: { type: String, default: () => genId("ann") },
        title: { type: String, required: true },
        message: { type: String, required: true },
        severity: { type: String, enum: ["info", "warning", "emergency"], default: "info" },
        isActive: { type: Boolean, default: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    faqs: [
      {
        question: { type: String, required: true },
        answer: { type: String, required: true },
      },
    ],
    maintenanceMode: {
      enabled: { type: Boolean, default: false },
      message: { type: String, default: "Scheduled clinical platform maintenance is in progress." },
    },
    featureFlags: {
      enableDonorEmergencyAlerts: { type: Boolean, default: true },
      enableOnlinePayments: { type: Boolean, default: true },
      enableMultilingualUi: { type: Boolean, default: true },
      enableAnalyticsForecasting: { type: Boolean, default: true },
    },
    policies: {
      privacySummary: { type: String, default: "Patient health records and contact details are strictly scoped to authorized clinical care teams and protected under role-based access control." },
      termsSummary: { type: String, default: "Medical compatibility and transfusion approvals require licensed laboratory crossmatch and qualified physician oversight." },
    },
    updatedBy: { type: String, default: "" },
  },
  { timestamps: true }
);

const LabTest = mongoose.models.LabTest || mongoose.model("LabTest", labTestSchema);
const MedicalDocument = mongoose.models.MedicalDocument || mongoose.model("MedicalDocument", medicalDocumentSchema);
const SupportTicket = mongoose.models.SupportTicket || mongoose.model("SupportTicket", supportTicketSchema);
const PaymentTransaction = mongoose.models.PaymentTransaction || mongoose.model("PaymentTransaction", paymentTransactionSchema);
const EmailJob = mongoose.models.EmailJob || mongoose.model("EmailJob", emailJobSchema);
const WebsiteContent = mongoose.models.WebsiteContent || mongoose.model("WebsiteContent", websiteContentSchema);

module.exports = {
  LabTest,
  MedicalDocument,
  SupportTicket,
  PaymentTransaction,
  EmailJob,
  WebsiteContent,
};
