/**
 * HemoCare 2.0 Statistical Operational Analytics & Forecasting Service/Routes
 *
 * Computes real DB-backed metrics cleanly. Strictly avoids fabricated percentages
 * or synthetic data: returns `dataConfidence: "insufficient_data"` whenever
 * sample sizes are too small for statistically meaningful projection.
 */

const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const { BloodUnit } = require("../models/BloodBankUnit");
const { Bed, MedicalEquipment, Ambulance } = require("../models/HospitalOperations");
const { guardLegacyRoute } = require("../middleware/auth");
const { BLOOD_GROUPS } = require("../models/BloodBankUnit");

/**
 * Pure forecast computation helper (deterministic & testable with unit tests)
 */
function computeBloodDemandForecast({ requests = [], unitCountsByGroup = {}, windowDays = 30 }) {
  const cutoffMs = Date.now() - windowDays * 86400000;
  const recentRequests = requests.filter((r) => {
    const ts = new Date(r.createdAt || r.date || Date.now()).getTime();
    return Number.isFinite(ts) && ts >= cutoffMs;
  });

  const forecast = BLOOD_GROUPS.map((group) => {
    const groupReqs = recentRequests.filter((r) => r.bloodGroup === group);
    const totalRequestedUnits = groupReqs.reduce((sum, r) => sum + (Number(r.units) || 0), 0);
    const availableUnits = Number(unitCountsByGroup[group] || 0);
    const avgDailyDemand = Math.round((totalRequestedUnits / Math.max(1, windowDays)) * 100) / 100;
    const projectedWeeklyNeed = Math.ceil(avgDailyDemand * 7);
    const daysOfCover = avgDailyDemand > 0 ? Math.round((availableUnits / avgDailyDemand) * 10) / 10 : null;

    let riskLevel = "Normal";
    if (availableUnits === 0 && totalRequestedUnits > 0) riskLevel = "Critical";
    else if (daysOfCover !== null && daysOfCover <= 3) riskLevel = "Critical";
    else if (daysOfCover !== null && daysOfCover <= 7) riskLevel = "Warning";

    return {
      bloodGroup: group,
      availableUnits,
      requestsInWindow: groupReqs.length,
      unitsRequestedInWindow: totalRequestedUnits,
      avgDailyDemand,
      projected7DayNeed: projectedWeeklyNeed,
      estimatedDaysOfCover: daysOfCover,
      shortageRisk: riskLevel,
    };
  });

  return {
    windowDays,
    sampleRequestsCount: recentRequests.length,
    dataConfidence: recentRequests.length < 5 ? "insufficient_data" : recentRequests.length < 25 ? "moderate" : "sufficient",
    advisory:
      recentRequests.length < 5
        ? "Limited historical demand samples in the selected window. Treat estimates conservatively alongside manual blood bank oversight."
        : "Moving-window demand baseline computed from historical requests; does not substitute clinical judgment.",
    byBloodGroup: forecast,
  };
}

router.get("/api/analytics/blood-forecast", guardLegacyRoute(), async (req, res) => {
  try {
    const windowDays = Math.min(90, Math.max(7, parseInt(req.query.windowDays, 10) || 30));
    if (mongoose.connection.readyState !== 1) {
      return res.status(200).json({
        success: true,
        ...computeBloodDemandForecast({ requests: [], unitCountsByGroup: {}, windowDays }),
      });
    }

    const BloodRequest = mongoose.models.BloodRequest;
    const BloodInventory = mongoose.models.BloodInventory;
    const today = new Date().toISOString().split("T")[0];
    const soonDate = new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0];

    const [requests, availableUnits, legacyInventory, expiringSoonUnits] = await Promise.all([
      BloodRequest ? BloodRequest.find({}).select("bloodGroup units urgency status createdAt").lean() : [],
      BloodUnit.find({ status: "Available", expiryDate: { $gt: today } }).select("bloodGroup expiryDate").lean(),
      BloodInventory ? BloodInventory.find({}).select("bloodGroup units").lean() : [],
      BloodUnit.countDocuments({ status: "Available", expiryDate: { $gte: today, $lte: soonDate } }),
    ]);

    const unitCountsByGroup = {};
    for (const g of BLOOD_GROUPS) unitCountsByGroup[g] = 0;

    if (availableUnits.length > 0) {
      for (const u of availableUnits) {
        unitCountsByGroup[u.bloodGroup] = (unitCountsByGroup[u.bloodGroup] || 0) + 1;
      }
    } else {
      for (const inv of legacyInventory) {
        unitCountsByGroup[inv.bloodGroup] = (unitCountsByGroup[inv.bloodGroup] || 0) + (Number(inv.units) || 0);
      }
    }

    const forecast = computeBloodDemandForecast({ requests, unitCountsByGroup, windowDays });
    res.status(200).json({
      success: true,
      expiringWithin7Days: expiringSoonUnits,
      ...forecast,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get("/api/analytics/hospital-utilization", guardLegacyRoute(), async (_req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(200).json({ success: true, beds: { total: 0 }, equipment: { total: 0 }, ambulances: { total: 0 } });
    }

    const PatientAppointment = mongoose.models.PatientAppointment;
    const BloodRequest = mongoose.models.BloodRequest;

    const [beds, equipment, ambulances, appointments, requests] = await Promise.all([
      Bed.find({}).select("bedType status").lean(),
      MedicalEquipment.find({}).select("category status").lean(),
      Ambulance.find({}).select("status").lean(),
      PatientAppointment ? PatientAppointment.find({}).select("department status").lean() : [],
      BloodRequest ? BloodRequest.find({}).select("status urgency").lean() : [],
    ]);

    const bedTotal = beds.length;
    const bedOccupied = beds.filter((b) => b.status === "Occupied").length;
    const bedAvailable = beds.filter((b) => b.status === "Available").length;

    const eqTotal = equipment.length;
    const eqAllocated = equipment.filter((e) => e.status === "Allocated").length;

    const ambTotal = ambulances.length;
    const ambDispatched = ambulances.filter((a) => ["Dispatched", "En Route"].includes(a.status)).length;

    const fulfilledReqs = requests.filter((r) => ["Completed", "Received", "Blood Ready"].includes(r.status)).length;
    const fulfillmentRate = requests.length > 0 ? Math.round((fulfilledReqs / requests.length) * 100) : null;

    const deptBreakdown = {};
    for (const apt of appointments) {
      const d = apt.department || "General";
      deptBreakdown[d] = (deptBreakdown[d] || 0) + 1;
    }

    res.status(200).json({
      success: true,
      beds: {
        total: bedTotal,
        occupied: bedOccupied,
        available: bedAvailable,
        occupancyPercent: bedTotal > 0 ? Math.round((bedOccupied / bedTotal) * 100) : null,
      },
      equipment: {
        total: eqTotal,
        allocated: eqAllocated,
        available: equipment.filter((e) => e.status === "Available").length,
      },
      ambulances: {
        total: ambTotal,
        dispatched: ambDispatched,
        available: ambulances.filter((a) => a.status === "Available").length,
      },
      appointments: {
        total: appointments.length,
        departmentBreakdown: deptBreakdown,
      },
      bloodRequests: {
        total: requests.length,
        fulfilled: fulfilledReqs,
        fulfillmentPercent: fulfillmentRate,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = {
  router,
  computeBloodDemandForecast,
};
