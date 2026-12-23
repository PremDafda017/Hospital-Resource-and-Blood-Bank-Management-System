/**
 * HemoCare 2.0 Automated Idempotent Background Workers
 *
 * Handles:
 * 1. Transactional Email retry queue processing (with exponential backoff)
 * 2. Expired StockReservation cleanup (unlocks uncollected reserved blood units)
 * 3. BloodUnit expiry & 7-day near-expiry alerting
 */

const mongoose = require("mongoose");
const emailService = require("../services/emailService");
const notificationService = require("../services/notificationService");
const { BloodUnit, StockReservation } = require("../models/BloodBankUnit");

let schedulerStarted = false;
const timers = [];

async function runEmailRetryWorker() {
  try {
    await emailService.processRetryQueue(25);
  } catch (err) {
    console.warn("[Scheduler] Email retry worker warning:", err.message);
  }
}

async function releaseExpiredReservations() {
  if (mongoose.connection.readyState !== 1) return { released: 0 };
  try {
    const expiredReservations = await StockReservation.find({
      status: "Active",
      expiresAt: { $lte: new Date() },
    }).limit(50);

    let released = 0;
    for (const resv of expiredReservations) {
      const claimed = await StockReservation.findOneAndUpdate(
        { _id: resv._id, status: "Active" },
        { $set: { status: "Expired", releasedBy: "system_scheduler" } },
        { new: true }
      );
      if (!claimed) continue;

      for (const unitId of claimed.unitIds || []) {
        await BloodUnit.findOneAndUpdate(
          { _id: unitId, status: "Reserved", reservedForRequestId: claimed.requestId },
          {
            $set: { status: "Available", reservedForRequestId: "" },
            $push: {
              movementHistory: {
                action: "Reservation Expired",
                fromStatus: "Reserved",
                toStatus: "Available",
                performedBy: "system_scheduler",
                notes: `Reservation hold ${claimed._id} expired without dispatch.`,
                timestamp: new Date(),
              },
            },
          }
        );
      }
      released += 1;
    }
    return { released };
  } catch (err) {
    console.warn("[Scheduler] Reservation release warning:", err.message);
    return { released: 0 };
  }
}

async function checkBloodUnitExpiries() {
  if (mongoose.connection.readyState !== 1) return { expired: 0, expiringSoon: 0 };
  try {
    const today = new Date().toISOString().split("T")[0];
    const soonDate = new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0];

    const expiredResult = await BloodUnit.updateMany(
      {
        status: { $in: ["Available", "Quarantined", "Reserved"] },
        expiryDate: { $lt: today },
      },
      {
        $set: { status: "Expired" },
        $push: {
          movementHistory: {
            action: "Auto-Expired",
            toStatus: "Expired",
            performedBy: "system_scheduler",
            notes: `Unit past expiry date (${today})`,
            timestamp: new Date(),
          },
        },
      }
    );

    const expiringSoonCount = await BloodUnit.countDocuments({
      status: "Available",
      expiryDate: { $gte: today, $lte: soonDate },
    });

    if ((expiredResult.modifiedCount || 0) > 0) {
      await notificationService.createAndSendNotification({
        recipientUserId: "blood_bank_staff_role",
        recipientRole: "blood_bank_staff",
        title: "Blood Units Expired",
        message: `${expiredResult.modifiedCount} blood unit(s) reached expiry and were removed from issueable stock.`,
        notificationType: "Stock Alert",
        relatedEntityType: "Stock",
        priority: "Critical",
        actionUrl: "/bloodbank-units",
      });
    }

    return { expired: expiredResult.modifiedCount || 0, expiringSoon: expiringSoonCount };
  } catch (err) {
    console.warn("[Scheduler] Blood unit expiry warning:", err.message);
    return { expired: 0, expiringSoon: 0 };
  }
}

function startBackgroundJobs() {
  if (schedulerStarted || process.env.NODE_ENV === "test") return;
  schedulerStarted = true;

  const t1 = setInterval(runEmailRetryWorker, 60 * 1000);
  const t2 = setInterval(releaseExpiredReservations, 5 * 60 * 1000);
  const t3 = setInterval(checkBloodUnitExpiries, 60 * 60 * 1000);
  [t1, t2, t3].forEach((t) => t.unref && t.unref());
  timers.push(t1, t2, t3);

  // Initial staggered run after startup
  const t0 = setTimeout(() => {
    releaseExpiredReservations();
    checkBloodUnitExpiries();
  }, 8000);
  if (t0.unref) t0.unref();
}

function stopBackgroundJobs() {
  timers.forEach((t) => clearInterval(t));
  timers.length = 0;
  schedulerStarted = false;
}

module.exports = {
  startBackgroundJobs,
  stopBackgroundJobs,
  runEmailRetryWorker,
  releaseExpiredReservations,
  checkBloodUnitExpiries,
};
