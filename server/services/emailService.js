/**
 * HemoCare 2.0 Transactional Email Delivery Service
 *
 * Supports:
 * - Multi-provider delivery (`smtp` via Nodemailer, `resend`, `brevo`, `sendgrid`)
 * - Persistent `EmailJob` queue in MongoDB with idempotency, retries & backoff
 * - Privacy-preserving clinical HTML templates (never includes plaintext chat contents or PHI in email bodies)
 * - Honest delivery state tracking (`queued`, `processing`, `provider_accepted`, `delivered`, `bounced`, `failed`, `skipped`)
 */

const nodemailer = require("nodemailer");
const mongoose = require("mongoose");
const crypto = require("crypto");
const { EmailJob } = require("../models/ClinicalSupport");

const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";

let transporter = null;
let configuredProvider = "none";

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getProviderConfig() {
  const provider = (process.env.EMAIL_PROVIDER || "").toLowerCase().trim();
  const smtpUser = process.env.SMTP_USER || "";
  const smtpPass = process.env.SMTP_PASS || "";
  const resendKey = process.env.RESEND_API_KEY || "";
  const brevoKey = process.env.BREVO_API_KEY || "";
  const sendgridKey = process.env.SENDGRID_API_KEY || "";

  if (provider === "resend" || (!provider && resendKey)) {
    return { provider: "resend", apiKey: resendKey, configured: Boolean(resendKey) };
  }
  if (provider === "brevo" || (!provider && brevoKey)) {
    return { provider: "brevo", apiKey: brevoKey, configured: Boolean(brevoKey) };
  }
  if (provider === "sendgrid" || (!provider && sendgridKey)) {
    return { provider: "sendgrid", apiKey: sendgridKey, configured: Boolean(sendgridKey) };
  }
  if (smtpUser && smtpPass) {
    return {
      provider: "smtp",
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: parseInt(process.env.SMTP_PORT || "587", 10),
      secure: process.env.SMTP_SECURE === "true" || parseInt(process.env.SMTP_PORT || "587", 10) === 465,
      user: smtpUser,
      pass: smtpPass,
      configured: true,
    };
  }
  return { provider: "none", configured: false };
}

function initTransporter() {
  const cfg = getProviderConfig();
  configuredProvider = cfg.provider;
  if (cfg.provider === "smtp" && cfg.configured) {
    try {
      if (cfg.host.toLowerCase().includes("gmail")) {
        transporter = nodemailer.createTransport({
          service: "gmail",
          auth: { user: cfg.user, pass: cfg.pass },
        });
      } else {
        transporter = nodemailer.createTransport({
          host: cfg.host,
          port: cfg.port,
          secure: cfg.secure,
          auth: { user: cfg.user, pass: cfg.pass },
        });
      }
      return true;
    } catch (err) {
      console.error("[EmailService] SMTP initialization error:", err.message);
      transporter = null;
      return false;
    }
  }
  transporter = null;
  return cfg.configured;
}

initTransporter();

function getFromAddress() {
  if (process.env.EMAIL_FROM) return process.env.EMAIL_FROM;
  if (process.env.SMTP_USER) return `"HemoCare Clinical Network" <${process.env.SMTP_USER}>`;
  return '"HemoCare Clinical Network" <notifications@hemocare.org>';
}

async function verifyConnection() {
  const cfg = getProviderConfig();
  if (!cfg.configured) {
    return {
      success: false,
      provider: cfg.provider,
      reason: "Email provider credentials are not configured in environment variables.",
    };
  }
  if (cfg.provider === "smtp") {
    initTransporter();
    if (!transporter) return { success: false, provider: "smtp", reason: "Transporter unavailable." };
    try {
      await transporter.verify();
      return { success: true, provider: "smtp" };
    } catch (err) {
      return { success: false, provider: "smtp", error: err.message };
    }
  }
  return { success: true, provider: cfg.provider, note: "API key configured." };
}

async function dispatchViaProvider({ to, subject, html, text }) {
  const cfg = getProviderConfig();
  const from = getFromAddress();
  const plainText = text || html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

  if (!cfg.configured) {
    return {
      success: false,
      skipped: true,
      provider: "none",
      reason: "Email provider credentials not configured.",
    };
  }

  if (cfg.provider === "resend") {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject, html, text: plainText }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || `Resend HTTP ${res.status}`);
    return { success: true, provider: "resend", messageId: data.id || `resend_${Date.now()}`, sentAt: new Date() };
  }

  if (cfg.provider === "brevo") {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": cfg.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        sender: { email: process.env.SMTP_USER || "notifications@hemocare.org", name: "HemoCare" },
        to: [{ email: to }],
        subject,
        htmlContent: html,
        textContent: plainText,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || `Brevo HTTP ${res.status}`);
    return { success: true, provider: "brevo", messageId: data.messageId || `brevo_${Date.now()}`, sentAt: new Date() };
  }

  if (cfg.provider === "sendgrid") {
    const senderEmail = process.env.SMTP_USER || "notifications@hemocare.org";
    const res = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: to }] }],
        from: { email: senderEmail, name: "HemoCare" },
        subject,
        content: [
          { type: "text/plain", value: plainText },
          { type: "text/html", value: html },
        ],
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(errText || `SendGrid HTTP ${res.status}`);
    }
    return {
      success: true,
      provider: "sendgrid",
      messageId: res.headers.get("x-message-id") || `sg_${Date.now()}`,
      sentAt: new Date(),
    };
  }

  initTransporter();
  if (!transporter) {
    throw new Error("SMTP transporter not initialized");
  }
  const info = await transporter.sendMail({
    from,
    to,
    subject,
    html,
    text: plainText,
  });
  return {
    success: true,
    provider: "smtp",
    messageId: info.messageId,
    sentAt: new Date(),
  };
}

/**
 * Persists an email job with idempotency protection and attempts initial delivery.
 */
async function sendEmail({ to, subject, html, text, category = "System", relatedEntityId = "", idempotencyKey = "" }) {
  if (!to || typeof to !== "string" || !to.includes("@")) {
    return { success: false, status: "skipped", reason: "Invalid or missing recipient email address" };
  }

  const effectiveKey =
    idempotencyKey ||
    crypto.createHash("sha256").update(`${to}:${subject}:${relatedEntityId}:${Math.floor(Date.now() / 15000)}`).digest("hex");

  const isDbConnected = mongoose.connection.readyState === 1;
  let job = null;

  if (isDbConnected) {
    const existing = await EmailJob.findOne({ idempotencyKey: effectiveKey }).lean();
    if (existing && ["provider_accepted", "delivered", "processing"].includes(existing.status)) {
      return {
        success: true,
        deduplicated: true,
        status: existing.status,
        jobId: existing._id,
        messageId: existing.providerMessageId,
      };
    }

    job = await EmailJob.create({
      idempotencyKey: effectiveKey,
      to: to.trim().toLowerCase(),
      subject,
      html,
      text: text || "",
      provider: getProviderConfig().provider,
      category,
      relatedEntityId,
      status: "processing",
      attempts: 1,
    });
  }

  try {
    const result = await dispatchViaProvider({ to: to.trim(), subject, html, text });
    if (result.skipped) {
      if (job) {
        await EmailJob.findByIdAndUpdate(job._id, {
          status: "skipped",
          lastError: result.reason,
        });
      }
      return { success: false, skipped: true, status: "skipped", jobId: job?._id, reason: result.reason };
    }

    if (job) {
      await EmailJob.findByIdAndUpdate(job._id, {
        status: "provider_accepted",
        provider: result.provider,
        providerMessageId: result.messageId || "",
        sentAt: result.sentAt || new Date(),
        lastError: "",
      });
    }

    return {
      success: true,
      status: "provider_accepted",
      provider: result.provider,
      messageId: result.messageId,
      sentAt: result.sentAt,
      jobId: job?._id,
    };
  } catch (err) {
    if (job) {
      const backoffMs = Math.pow(2, job.attempts || 1) * 60000;
      await EmailJob.findByIdAndUpdate(job._id, {
        status: "failed",
        lastError: err.message,
        nextRetryAt: new Date(Date.now() + backoffMs),
      });
    }
    return {
      success: false,
      status: "failed",
      jobId: job?._id,
      error: err.message,
    };
  }
}

/**
 * Retries failed email jobs with exponential backoff.
 */
async function processRetryQueue(limit = 20) {
  if (mongoose.connection.readyState !== 1) return { processed: 0 };
  const cfg = getProviderConfig();
  if (!cfg.configured) return { processed: 0, skipped: true };

  const dueJobs = await EmailJob.find({
    status: { $in: ["queued", "failed"] },
    attempts: { $lt: 3 },
    nextRetryAt: { $lte: new Date() },
  })
    .sort({ createdAt: 1 })
    .limit(limit);

  let sentCount = 0;
  for (const job of dueJobs) {
    const claimed = await EmailJob.findOneAndUpdate(
      { _id: job._id, status: { $in: ["queued", "failed"] } },
      { $set: { status: "processing" }, $inc: { attempts: 1 } },
      { new: true }
    );
    if (!claimed) continue;

    try {
      const result = await dispatchViaProvider({
        to: claimed.to,
        subject: claimed.subject,
        html: claimed.html,
        text: claimed.text,
      });
      await EmailJob.findByIdAndUpdate(claimed._id, {
        status: "provider_accepted",
        provider: result.provider,
        providerMessageId: result.messageId || "",
        sentAt: result.sentAt || new Date(),
        lastError: "",
      });
      sentCount += 1;
    } catch (err) {
      const backoffMs = Math.pow(2, claimed.attempts || 1) * 60000;
      await EmailJob.findByIdAndUpdate(claimed._id, {
        status: "failed",
        lastError: err.message,
        nextRetryAt: new Date(Date.now() + backoffMs),
      });
    }
  }
  return { processed: dueJobs.length, sent: sentCount };
}

async function resendEmailJob(jobId) {
  if (mongoose.connection.readyState !== 1) {
    return { success: false, message: "Database offline" };
  }
  const job = await EmailJob.findById(jobId);
  if (!job) return { success: false, message: "Email job not found" };

  try {
    const result = await dispatchViaProvider({
      to: job.to,
      subject: job.subject,
      html: job.html,
      text: job.text,
    });
    if (result.skipped) {
      return { success: false, status: "skipped", message: result.reason };
    }
    job.status = "provider_accepted";
    job.provider = result.provider;
    job.providerMessageId = result.messageId || "";
    job.sentAt = new Date();
    job.attempts = (job.attempts || 0) + 1;
    job.lastError = "";
    await job.save();
    return { success: true, job };
  } catch (err) {
    job.status = "failed";
    job.attempts = (job.attempts || 0) + 1;
    job.lastError = err.message;
    await job.save();
    return { success: false, message: err.message, job };
  }
}

async function recordProviderWebhookEvent({ messageId, event }) {
  if (!messageId || mongoose.connection.readyState !== 1) return null;
  const statusMap = {
    delivered: "delivered",
    bounced: "bounced",
    bounce: "bounced",
    dropped: "failed",
    failed: "failed",
  };
  const nextStatus = statusMap[String(event || "").toLowerCase()];
  if (!nextStatus) return null;
  return EmailJob.findOneAndUpdate(
    { providerMessageId: messageId },
    { $set: { status: nextStatus } },
    { new: true }
  );
}

/**
 * Modern Clinical Intelligence Email HTML Layout
 */
function createBaseEmailTemplate({
  title,
  badgeText,
  badgeColor = "#1769AA",
  recipientName,
  bodyContent,
  actionButton,
  details = [],
}) {
  const detailsHtml =
    details.length > 0
      ? `
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #F5F9FD; border: 1px solid #E5EAF0; border-radius: 10px; margin: 20px 0; padding: 14px 18px;">
      ${details
        .map(
          (d) => `
        <tr>
          <td style="padding: 6px 0; font-size: 13px; font-weight: 600; color: #64748B; width: 38%;">${escapeHtml(d.label)}:</td>
          <td style="padding: 6px 0; font-size: 14px; font-weight: 700; color: #102A43;">${escapeHtml(d.value)}</td>
        </tr>
      `
        )
        .join("")}
    </table>
  `
      : "";

  const actionButtonHtml = actionButton
    ? `
    <div style="text-align: center; margin: 28px 0 12px;">
      <a href="${escapeHtml(actionButton.url)}" style="background-color: #1769AA; color: #FFFFFF; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-size: 14px; font-weight: 700; display: inline-block; letter-spacing: 0.01em;">
        ${escapeHtml(actionButton.text)}
      </a>
    </div>
  `
    : "";

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F5F9FD; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #243447;">
  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
    <tr>
      <td align="center" style="padding: 32px 16px;">
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; background-color: #FFFFFF; border-radius: 14px; overflow: hidden; box-shadow: 0 4px 20px rgba(16, 42, 67, 0.06); border: 1px solid #E5EAF0;">
          <tr>
            <td height="5" style="background: linear-gradient(90deg, #1769AA 0%, #16A6A1 100%);"></td>
          </tr>
          <tr>
            <td style="padding: 22px 32px; background-color: #FFFFFF; border-bottom: 1px solid #E5EAF0; text-align: left;">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td>
                    <span style="font-size: 20px; font-weight: 800; color: #102A43; letter-spacing: -0.02em;">Hemo<span style="color: #1769AA;">Care</span></span>
                    <div style="font-size: 12px; color: #64748B; margin-top: 2px; font-weight: 500;">Hospital Resource &amp; Blood Bank Platform</div>
                  </td>
                  ${
                    badgeText
                      ? `
                    <td align="right">
                      <span style="display: inline-block; padding: 4px 11px; border-radius: 16px; font-size: 11px; font-weight: 700; color: #FFFFFF; background-color: ${escapeHtml(badgeColor)}; text-transform: uppercase; letter-spacing: 0.04em;">
                        ${escapeHtml(badgeText)}
                      </span>
                    </td>
                  `
                      : ""
                  }
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding: 30px 32px;">
              ${recipientName ? `<p style="font-size: 15px; font-weight: 600; color: #102A43; margin: 0 0 14px;">Dear ${escapeHtml(recipientName)},</p>` : ""}
              <div style="font-size: 14px; line-height: 1.65; color: #243447;">
                ${bodyContent}
              </div>
              ${detailsHtml}
              ${actionButtonHtml}
            </td>
          </tr>
          <tr>
            <td style="padding: 18px 32px; background-color: #F5F9FD; border-top: 1px solid #E5EAF0; text-align: center; font-size: 12px; color: #64748B; line-height: 1.55;">
              <p style="margin: 0 0 4px;">Automated clinical coordination notice from <strong>HemoCare</strong>.</p>
              <p style="margin: 0 0 4px; color: #718096; font-size: 11px;">Private clinical record contents are omitted from email alerts. Sign in to view full details.</p>
              <p style="margin: 0; font-size: 11px;"><a href="${escapeHtml(FRONTEND_URL)}/notifications" style="color: #1769AA; text-decoration: none;">Manage Notification Preferences</a></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

const EmailTemplates = {
  registrationConfirmation: ({ name, role, email }) => ({
    subject: `Welcome to HemoCare - Account Registered`,
    html: createBaseEmailTemplate({
      title: "Welcome to HemoCare",
      badgeText: "Registered",
      badgeColor: "#16803D",
      recipientName: name,
      bodyContent: `<p>Your HemoCare account has been registered for role <strong>${escapeHtml(String(role).replace(/_/g, " ").toUpperCase())}</strong>. Sign in to access your workspace.</p>`,
      details: [
        { label: "Registered Email", value: email },
        { label: "Assigned Role", value: String(role).replace(/_/g, " ").toUpperCase() },
        { label: "Timestamp", value: new Date().toISOString() },
      ],
      actionButton: { text: "Sign In to HemoCare", url: `${FRONTEND_URL}/login` },
    }),
  }),

  profileCompleted: ({ name, bloodGroup }) => ({
    subject: "HemoCare - Patient Profile Completed",
    html: createBaseEmailTemplate({
      title: "Profile Completed",
      badgeText: "Profile Active",
      badgeColor: "#1769AA",
      recipientName: name,
      bodyContent: `<p>Your patient contact and emergency profile has been saved. You can now submit appointments and blood requests from your HemoCare portal.</p>`,
      details: [{ label: "Recorded Blood Group", value: bloodGroup || "Recorded" }],
      actionButton: { text: "Open Patient Dashboard", url: `${FRONTEND_URL}/patient-dashboard` },
    }),
  }),

  bloodRequestSubmitted: ({ requestNumber, bloodGroup, units, hospitalName, urgency }) => {
    const isCritical = urgency === "Critical" || urgency === "Emergency";
    return {
      subject: `[${String(urgency || "Normal").toUpperCase()}] Blood Requisition ${requestNumber} Submitted`,
      html: createBaseEmailTemplate({
        title: "New Blood Request Submitted",
        badgeText: urgency || "Normal",
        badgeColor: isCritical ? "#DC3545" : "#1769AA",
        recipientName: "Hospital Clinical Staff",
        bodyContent: `<p>A new blood requisition (<strong>${escapeHtml(requestNumber)}</strong>) has been submitted for clinical review and verification.</p>`,
        details: [
          { label: "Requisition ID", value: requestNumber },
          { label: "Blood Group", value: bloodGroup },
          { label: "Units Required", value: `${units} Unit(s)` },
          { label: "Facility", value: hospitalName || "Partner Hospital" },
          { label: "Priority", value: urgency || "Normal" },
        ],
        actionButton: { text: "Review Requisition", url: `${FRONTEND_URL}/hospital-blood-requests` },
      }),
    };
  },

  bloodRequestForwarded: ({ requestNumber, bloodGroup, units, hospitalName, forwardedByName }) => ({
    subject: `Blood Requisition Forwarded: ${requestNumber} (${bloodGroup})`,
    html: createBaseEmailTemplate({
      title: "Requisition Forwarded to Blood Bank",
      badgeText: "Action Required",
      badgeColor: "#B45309",
      recipientName: "Blood Bank Officer",
      bodyContent: `<p><strong>${escapeHtml(forwardedByName || "Hospital Staff")}</strong> has verified and forwarded requisition <strong>${escapeHtml(requestNumber)}</strong> for unit reservation and dispatch.</p>`,
      details: [
        { label: "Request Number", value: requestNumber },
        { label: "Hospital", value: hospitalName || "Partner Hospital" },
        { label: "Blood Group", value: bloodGroup },
        { label: "Quantity", value: `${units} Unit(s)` },
      ],
      actionButton: { text: "Open Blood Bank Queue", url: `${FRONTEND_URL}/bloodbank-requests` },
    }),
  }),

  bloodRequestApproved: ({ requestNumber, recipientName, bloodGroup, units, bloodBankName }) => ({
    subject: `Blood Requisition Ready: ${requestNumber} (${bloodGroup})`,
    html: createBaseEmailTemplate({
      title: "Blood Requisition Ready",
      badgeText: "Approved / Ready",
      badgeColor: "#16803D",
      recipientName,
      bodyContent: `<p>Blood requisition <strong>${escapeHtml(requestNumber)}</strong> has cleared laboratory verification and units are allocated for release or dispatch. Sign in for release instructions.</p>`,
      details: [
        { label: "Request Number", value: requestNumber },
        { label: "Blood Group", value: bloodGroup },
        { label: "Approved Units", value: `${units} Unit(s)` },
        { label: "Blood Bank", value: bloodBankName || "Central Blood Bank" },
      ],
      actionButton: { text: "View Requisition Status", url: `${FRONTEND_URL}/patient/blood-requests` },
    }),
  }),

  bloodRequestRejected: ({ requestNumber, recipientName, bloodGroup, units, rejectedByName }) => ({
    subject: `Blood Requisition Status Update: ${requestNumber}`,
    html: createBaseEmailTemplate({
      title: "Requisition Status Updated",
      badgeText: "Not Fulfilled",
      badgeColor: "#DC3545",
      recipientName,
      bodyContent: `<p>Requisition <strong>${escapeHtml(requestNumber)}</strong> could not be fulfilled with the current request parameters. Please sign in to HemoCare to view the reviewer decision and explore alternate blood banks.</p>`,
      details: [
        { label: "Request Number", value: requestNumber },
        { label: "Blood Group", value: bloodGroup },
        { label: "Units", value: `${units} Unit(s)` },
        { label: "Reviewed By", value: rejectedByName || "Clinical Coordinator" },
      ],
      actionButton: { text: "View Decision Details", url: `${FRONTEND_URL}/patient/blood-requests` },
    }),
  }),

  appointmentBooked: ({ appointmentId, recipientName, doctorName, hospitalName, date, time, type }) => ({
    subject: `Appointment Confirmed: ${date} at ${time}`,
    html: createBaseEmailTemplate({
      title: "Appointment Confirmed",
      badgeText: "Confirmed",
      badgeColor: "#16803D",
      recipientName,
      bodyContent: `<p>Your clinical appointment has been recorded in HemoCare. Sign in to view preparation instructions or reschedule if needed.</p>`,
      details: [
        { label: "Reference ID", value: String(appointmentId) },
        { label: "Facility", value: hospitalName },
        { label: "Clinician", value: doctorName || "Clinical Team" },
        { label: "Date", value: date },
        { label: "Time", value: time },
        { label: "Type", value: type || "Consultation" },
      ],
      actionButton: { text: "View My Appointments", url: `${FRONTEND_URL}/my-appointments` },
    }),
  }),

  donorAppointmentApproved: ({ donorName, bloodBankName, date, time, location }) => ({
    subject: `Donation Appointment Approved - ${bloodBankName}`,
    html: createBaseEmailTemplate({
      title: "Donation Appointment Approved",
      badgeText: "Approved",
      badgeColor: "#16803D",
      recipientName: donorName,
      bodyContent: `<p>Your voluntary blood donation appointment has been approved. Final medical screening will be performed on-site prior to collection.</p>`,
      details: [
        { label: "Center", value: bloodBankName },
        { label: "Location", value: location || "Donation Center" },
        { label: "Date", value: date },
        { label: "Time", value: time },
      ],
      actionButton: { text: "View Donor Schedule", url: `${FRONTEND_URL}/donor/appointments` },
    }),
  }),

  donorAppointmentRejected: ({ donorName }) => ({
    subject: `Donation Appointment Update - HemoCare`,
    html: createBaseEmailTemplate({
      title: "Donation Appointment Update",
      badgeText: "Status Update",
      badgeColor: "#DC3545",
      recipientName: donorName,
      bodyContent: `<p>Your recent donation appointment request could not be accommodated at this time. Please sign in to view coordinator notes and select another available slot.</p>`,
      actionButton: { text: "Open Donor Portal", url: `${FRONTEND_URL}/donor-dashboard` },
    }),
  }),

  donationCompleted: ({ donorName, bloodGroup, units, date, location }) => ({
    subject: `Donation Recorded & Certificate Available (${bloodGroup})`,
    html: createBaseEmailTemplate({
      title: "Donation Recorded",
      badgeText: "Completed",
      badgeColor: "#16803D",
      recipientName: donorName,
      bodyContent: `<p>Thank you for your blood donation. Your contribution has entered blood bank screening and your verifiable donation certificate is available in your portal.</p>`,
      details: [
        { label: "Blood Group", value: bloodGroup },
        { label: "Units", value: `${units} Unit(s)` },
        { label: "Date", value: date },
        { label: "Center", value: location },
      ],
      actionButton: { text: "View Certificate", url: `${FRONTEND_URL}/donor-dashboard` },
    }),
  }),

  // Privacy-safe message alert: NEVER embeds message plaintext in email
  newMessage: ({ recipientName, senderRole, requestNumber, requestId }) => ({
    subject: `HemoCare Secure Message Notification`,
    html: createBaseEmailTemplate({
      title: "New Secure Message",
      badgeText: "Message",
      badgeColor: "#1769AA",
      recipientName,
      bodyContent: `<p>You have received a new secure message from a ${escapeHtml(String(senderRole || "clinical user").replace(/_/g, " "))} on HemoCare. Sign in to HemoCare to view it.</p>`,
      details: requestNumber || requestId ? [{ label: "Thread Ref", value: requestNumber || requestId }] : [],
      actionButton: { text: "Sign In to View Message", url: `${FRONTEND_URL}/messages` },
    }),
  }),

  stockAlert: ({ recipientName, bloodGroup, remainingUnits, hospitalName, threshold }) => ({
    subject: `LOW STOCK ALERT: Blood Group ${bloodGroup} (${remainingUnits} units)`,
    html: createBaseEmailTemplate({
      title: "Blood Inventory Alert",
      badgeText: remainingUnits <= 5 ? "Critical" : "Low Stock",
      badgeColor: "#DC3545",
      recipientName,
      bodyContent: `<p>Verified inventory for <strong>${escapeHtml(bloodGroup)}</strong> has fallen below the threshold of ${threshold} unit(s) at <strong>${escapeHtml(hospitalName)}</strong>.</p>`,
      details: [
        { label: "Blood Group", value: bloodGroup },
        { label: "Remaining Units", value: `${remainingUnits}` },
        { label: "Threshold", value: `${threshold}` },
        { label: "Facility", value: hospitalName },
      ],
      actionButton: { text: "Inspect Blood Inventory", url: `${FRONTEND_URL}/bloodbank-inventory` },
    }),
  }),

  systemAnnouncement: ({ recipientName, title, message }) => ({
    subject: `HemoCare Notice: ${title}`,
    html: createBaseEmailTemplate({
      title,
      badgeText: "Notice",
      badgeColor: "#1769AA",
      recipientName,
      bodyContent: `<p>${escapeHtml(message)}</p>`,
      actionButton: { text: "Open HemoCare", url: `${FRONTEND_URL}` },
    }),
  }),
};

module.exports = {
  sendEmail,
  processRetryQueue,
  resendEmailJob,
  recordProviderWebhookEvent,
  verifyConnection,
  EmailTemplates,
  isConfigured: () => getProviderConfig().configured,
  getProviderName: () => getProviderConfig().provider,
};
