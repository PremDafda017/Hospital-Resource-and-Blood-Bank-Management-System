const mongoose = require("mongoose");
const crypto = require("crypto");

const genId = (prefix) => `${prefix}_${crypto.randomBytes(4).toString("hex")}`;

const conversationSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => genId("conv") },
    conversationKey: { type: String, required: true, unique: true },
    type: {
      type: String,
      enum: ["direct", "request_thread", "department_group", "staff_group", "support"],
      default: "request_thread",
      index: true,
    },
    title: { type: String, default: "" },
    requestId: { type: String, default: "", index: true },
    requestNumber: { type: String, default: "" },
    department: { type: String, default: "" },
    organizationId: { type: String, default: "" },
    participants: [
      {
        userId: { type: String, required: true },
        role: { type: String, default: "" },
        name: { type: String, default: "" },
        joinedAt: { type: Date, default: Date.now },
        archived: { type: Boolean, default: false },
        muted: { type: Boolean, default: false },
        pinned: { type: Boolean, default: false },
      },
    ],
    allowedRoles: [{ type: String }],
    lastMessagePreview: { type: String, default: "" },
    lastMessageAt: { type: Date, default: Date.now, index: true },
    lastSenderId: { type: String, default: "" },
    pinnedMessageId: { type: String, default: "" },
  },
  { timestamps: true }
);

conversationSchema.index({ "participants.userId": 1, lastMessageAt: -1 });

const Conversation = mongoose.models.Conversation || mongoose.model("Conversation", conversationSchema);

module.exports = Conversation;
