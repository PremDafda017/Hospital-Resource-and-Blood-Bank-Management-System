const mongoose = require("mongoose");

const generateCustomId = () => {
  return Math.random().toString(36).substring(2, 9);
};

const messageSchema = new mongoose.Schema(
  {
    _id: { type: String, default: generateCustomId },
    messageId: { type: String, default: generateCustomId },

    // Canonical conversation container plus legacy requestId link
    conversationId: { type: String, default: "", index: true },
    requestId: { type: String, required: true, index: true },
    requestNumber: { type: String, default: "" },

    // Sender details
    senderUserId: { type: String, required: true, index: true },
    senderRole: { type: String, required: true },
    senderName: { type: String, required: true },
    senderEmail: { type: String, default: "" },

    // Recipient details
    recipientUserId: { type: String, required: true, index: true },
    recipientRole: { type: String, required: true },
    recipientName: { type: String, required: true },
    recipientEmail: { type: String, default: "" },

    // Message Content
    subject: { type: String, default: "" },
    message: { type: String, required: true },

    // Rich reply & forward references
    replyTo: {
      messageId: { type: String, default: "" },
      senderName: { type: String, default: "" },
      excerpt: { type: String, default: "" },
    },
    forwardedFrom: { type: String, default: "" },

    // Attachments (validated mime types & max sizes)
    attachments: [
      {
        fileName: { type: String, default: "" },
        fileUrl: { type: String, default: "" },
        fileType: { type: String, default: "" },
        fileSize: { type: Number, default: 0 },
      },
    ],

    // WhatsApp-style reactions, editing, pinning, starring & deletion
    reactions: [
      {
        emoji: { type: String, required: true },
        userId: { type: String, required: true },
        userName: { type: String, default: "" },
      },
    ],
    isEdited: { type: Boolean, default: false },
    editedAt: { type: Date, default: null },
    deletedForEveryone: { type: Boolean, default: false },
    deletedFor: [{ type: String }],
    starredBy: [{ type: String }],
    isPinned: { type: Boolean, default: false },

    // Delivery & Read Lifecycle
    deliveryStatus: {
      type: String,
      enum: ["sending", "sent", "delivered", "read", "failed", "retrying"],
      default: "sent",
    },
    deliveredAt: { type: Date, default: null },
    read: { type: Boolean, default: false },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

messageSchema.index({ requestId: 1, createdAt: 1 });
messageSchema.index({ conversationId: 1, createdAt: 1 });

const Message = mongoose.models.Message || mongoose.model("Message", messageSchema);

module.exports = Message;
