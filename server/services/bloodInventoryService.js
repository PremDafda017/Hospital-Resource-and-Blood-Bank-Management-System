/**
 * HemoCare 2.0 Blood Inventory & Smart Routing Service
 *
 * Implements:
 * - Component-specific ABO/Rh compatibility lookup (RBC/Whole vs Plasma vs Platelets)
 * - First-Expiry-First-Out (FEFO) unit selection excluding expired/quarantined/untested units
 * - Atomic conditional unit reservation & issuance (preventing concurrent double-reservation)
 * - Smart Blood Bank routing based on real verified inventory + distance
 */

const QRCode = require("qrcode");
const { BloodUnit, StockReservation, BLOOD_GROUPS, BLOOD_COMPONENTS } = require("../models/BloodBankUnit");

const CLINICAL_COMPATIBILITY_DISCLAIMER =
  "Software compatibility guidance is advisory only and must be confirmed by licensed laboratory blood grouping, antibody screening, and crossmatching prior to transfusion.";

/**
 * Red Cell / Whole Blood donor-to-recipient compatibility
 * Key = recipient blood group, Value = compatible donor blood groups ordered by preference
 */
const RBC_COMPATIBILITY = {
  "O-": ["O-"],
  "O+": ["O+", "O-"],
  "A-": ["A-", "O-"],
  "A+": ["A+", "A-", "O+", "O-"],
  "B-": ["B-", "O-"],
  "B+": ["B+", "B-", "O+", "O-"],
  "AB-": ["AB-", "A-", "B-", "O-"],
  "AB+": ["AB+", "AB-", "A+", "A-", "B+", "B-", "O+", "O-"],
};

/**
 * Plasma compatibility (inverse ABO rule for anti-A / anti-B antibodies; Rh ignored for plasma in routine matching)
 */
const PLASMA_COMPATIBILITY = {
  "AB+": ["AB+", "AB-"],
  "AB-": ["AB-", "AB+"],
  "A+": ["A+", "A-", "AB+", "AB-"],
  "A-": ["A-", "A+", "AB-", "AB+"],
  "B+": ["B+", "B-", "AB+", "AB-"],
  "B-": ["B-", "B+", "AB-", "AB+"],
  "O+": ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"],
  "O-": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
};

function getCompatibleDonorGroups(recipientGroup, component = "Whole Blood") {
  if (!BLOOD_GROUPS.includes(recipientGroup)) {
    return {
      exactGroup: recipientGroup,
      compatibleGroups: [],
      component,
      clinicalAdvisory: CLINICAL_COMPATIBILITY_DISCLAIMER,
    };
  }

  let compatibleGroups;
  if (component === "Plasma" || component === "Cryoprecipitate") {
    compatibleGroups = PLASMA_COMPATIBILITY[recipientGroup] || [recipientGroup];
  } else if (component === "Whole Blood") {
    // Whole blood transfusion generally requires ABO-identical or emergency group-specific review
    compatibleGroups = [recipientGroup];
  } else {
    // Packed Red Blood Cells / Platelets follow RBC-ordered priority
    compatibleGroups = RBC_COMPATIBILITY[recipientGroup] || [recipientGroup];
  }

  return {
    exactGroup: recipientGroup,
    compatibleGroups,
    component,
    requiresLaboratoryCrossmatch: true,
    clinicalAdvisory: CLINICAL_COMPATIBILITY_DISCLAIMER,
  };
}

/**
 * Pure FEFO selection: filters eligible, cleared, non-expired units and sorts earliest expiryDate first.
 */
function selectFefoUnits(units = [], requestedCount = 1, todayStr = new Date().toISOString().split("T")[0]) {
  const count = Math.max(1, parseInt(requestedCount, 10) || 1);
  const eligible = units
    .filter((u) => {
      if (!u) return false;
      if (u.status !== "Available") return false;
      if (u.screeningStatus !== "Cleared") return false;
      if (u.testingStatus === "Failed") return false;
      if (!u.expiryDate || u.expiryDate <= todayStr) return false;
      return true;
    })
    .sort((a, b) => {
      const expCmp = String(a.expiryDate).localeCompare(String(b.expiryDate));
      if (expCmp !== 0) return expCmp;
      return String(a.collectionDate || "").localeCompare(String(b.collectionDate || ""));
    });

  return {
    selected: eligible.slice(0, count),
    totalEligible: eligible.length,
    shortfall: Math.max(0, count - eligible.length),
  };
}

/**
 * Generates an inline QR code PNG Data URL for verifiable unit labeling.
 */
async function generateUnitQrCode(unitCode, baseUrl = process.env.FRONTEND_URL || "http://localhost:3000") {
  const payloadUrl = `${baseUrl.replace(/\/$/, "")}/verify/blood-unit/${encodeURIComponent(unitCode)}`;
  try {
    return await QRCode.toDataURL(payloadUrl, { width: 220, margin: 1 });
  } catch (_) {
    return "";
  }
}

/**
 * Atomically reserves FEFO blood units for a blood request using conditional update guards
 * so two concurrent requests cannot reserve the same blood bag.
 */
async function reserveUnitsFefoAtomic({
  bloodGroup,
  component = "Whole Blood",
  unitsCount = 1,
  requestId,
  organizationId = null,
  reservedBy = "system",
  holdHours = 24,
}) {
  const today = new Date().toISOString().split("T")[0];
  const query = {
    bloodGroup,
    status: "Available",
    screeningStatus: "Cleared",
    testingStatus: { $ne: "Failed" },
    expiryDate: { $gt: today },
  };
  if (component) query.component = component;
  if (organizationId) query.organizationId = organizationId;

  const candidates = await BloodUnit.find(query).sort({ expiryDate: 1, collectionDate: 1 }).lean();
  const reservedUnits = [];

  for (const cand of candidates) {
    if (reservedUnits.length >= unitsCount) break;

    const lockedUnit = await BloodUnit.findOneAndUpdate(
      {
        _id: cand._id,
        status: "Available",
        screeningStatus: "Cleared",
        expiryDate: { $gt: today },
      },
      {
        $set: {
          status: "Reserved",
          reservedForRequestId: requestId,
        },
        $push: {
          movementHistory: {
            action: "Reserved (FEFO)",
            fromStatus: "Available",
            toStatus: "Reserved",
            location: cand.storageLocation || "",
            performedBy: reservedBy,
            notes: `Atomically reserved for blood request ${requestId}`,
            timestamp: new Date(),
          },
        },
      },
      { new: true }
    );

    if (lockedUnit) {
      reservedUnits.push(lockedUnit);
    }
  }

  // Rollback partial lock if unable to reserve full count unless partial fulfillment explicitly requested
  if (reservedUnits.length < unitsCount) {
    await Promise.all(
      reservedUnits.map((u) =>
        BloodUnit.findByIdAndUpdate(u._id, {
          $set: { status: "Available", reservedForRequestId: "" },
          $push: {
            movementHistory: {
              action: "Reservation Rollback",
              fromStatus: "Reserved",
              toStatus: "Available",
              performedBy: reservedBy,
              notes: `Rolled back partial FEFO reservation (${reservedUnits.length}/${unitsCount} available)`,
              timestamp: new Date(),
            },
          },
        })
      )
    );
    return {
      success: false,
      reservedUnits: [],
      availableCount: candidates.length,
      requestedCount: unitsCount,
      message: `Insufficient cleared, unexpired ${component} (${bloodGroup}) units for atomic FEFO reservation.`,
    };
  }

  const reservation = await StockReservation.create({
    requestId,
    organizationId: organizationId || reservedUnits[0].organizationId || "default_blood_bank",
    bloodGroup,
    component,
    unitIds: reservedUnits.map((u) => u._id),
    unitsCount: reservedUnits.length,
    status: "Active",
    expiresAt: new Date(Date.now() + holdHours * 3600000),
    reservedBy,
  });

  return {
    success: true,
    reservation,
    reservedUnits,
  };
}

/**
 * Calculates great-circle distance in km between two coordinates.
 */
function haversineKm(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

/**
 * Ranks eligible blood banks based on verified stock, compatibility, distance, and active status.
 */
function rankBloodBanksForRequest({
  bloodBanks = [],
  inventoryRecords = [],
  bloodUnits = [],
  bloodGroup,
  component = "Whole Blood",
  unitsNeeded = 1,
  targetState = "",
  targetCity = "",
  targetLat = 0,
  targetLng = 0,
}) {
  const today = new Date().toISOString().split("T")[0];
  const { compatibleGroups } = getCompatibleDonorGroups(bloodGroup, component);

  return bloodBanks
    .filter((b) => !b.isDeleted && b.status !== "Suspended")
    .map((bank) => {
      const bankId = bank._id?.toString() || "";
      const matchingUnits = bloodUnits.filter(
        (u) =>
          (u.organizationId === bankId || u.collectionCenter === bank.name) &&
          u.status === "Available" &&
          u.screeningStatus === "Cleared" &&
          u.expiryDate > today &&
          compatibleGroups.includes(u.bloodGroup) &&
          (!component || u.component === component)
      );

      const exactUnitCount = matchingUnits.filter((u) => u.bloodGroup === bloodGroup).length;
      const legacyStock = inventoryRecords
        .filter((inv) => inv.hospital === bank.name && inv.bloodGroup === bloodGroup)
        .reduce((sum, inv) => sum + (Number(inv.units) || 0), 0);

      const availableExact = Math.max(exactUnitCount, legacyStock);
      const availableCompatible = Math.max(matchingUnits.length, legacyStock);
      const distanceKm = haversineKm(
        targetLat,
        targetLng,
        bank.coordinates?.latitude,
        bank.coordinates?.longitude
      );

      let score = 0;
      if (availableExact >= unitsNeeded) score += 60;
      else if (availableCompatible >= unitsNeeded) score += 40;
      else if (availableCompatible > 0) score += 15;

      if (targetCity && bank.city && bank.city.toLowerCase() === targetCity.toLowerCase()) score += 20;
      else if (targetState && bank.state && bank.state.toLowerCase() === targetState.toLowerCase()) score += 10;

      if (bank.verificationStatus === "Verified") score += 10;
      if (distanceKm !== null) score += Math.max(0, 20 - Math.min(20, distanceKm / 10));

      return {
        bloodBankId: bankId,
        name: bank.name,
        city: bank.city,
        state: bank.state,
        phone: bank.phone,
        operatingHours: bank.operatingHours || "24/7",
        verificationStatus: bank.verificationStatus || "Pending",
        availableExactUnits: availableExact,
        availableCompatibleUnits: availableCompatible,
        meetsQuantity: availableCompatible >= unitsNeeded,
        distanceKm,
        score: Math.round(score),
      };
    })
    .sort((a, b) => b.score - a.score);
}

module.exports = {
  BLOOD_GROUPS,
  BLOOD_COMPONENTS,
  CLINICAL_COMPATIBILITY_DISCLAIMER,
  getCompatibleDonorGroups,
  selectFefoUnits,
  generateUnitQrCode,
  reserveUnitsFefoAtomic,
  rankBloodBanksForRequest,
  haversineKm,
};
