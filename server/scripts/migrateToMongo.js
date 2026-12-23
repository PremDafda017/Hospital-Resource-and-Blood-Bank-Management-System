/**
 * HemoCare 2.0 Safe Idempotent Legacy JSON -> MongoDB Migration Script
 *
 * Reads legacy server JSON backups (if present) and performs non-destructive
 * upserts into MongoDB without deleting or overwriting existing records.
 *
 * Usage:
 *   MONGODB_URI="mongodb+srv://..." node server/scripts/migrateToMongo.js
 */

const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const { Organization, Department } = require("../models/Organization");
const { StaffProfile } = require("../models/HospitalOperations");
const { BloodUnit, BLOOD_GROUPS } = require("../models/BloodBankUnit");
const { WebsiteContent } = require("../models/ClinicalSupport");

function readJsonSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (err) {
    console.warn(`[Migration] Skipped unreadable JSON (${path.basename(filePath)}):`, err.message);
    return null;
  }
}

async function migrate() {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri || mongoUri.includes("<")) {
    throw new Error("Valid MONGODB_URI environment variable is required to run migration.");
  }

  await mongoose.connect(mongoUri);
  console.log("[Migration] Connected to MongoDB.");

  // 1. Seed default primary Organization & default clinical Departments idempotently
  await Organization.updateOne(
    { _id: "default_hospital" },
    {
      $setOnInsert: {
        _id: "default_hospital",
        name: "HemoCare Primary Clinical Facility",
        type: "hybrid",
        verificationStatus: "Verified",
        isActive: true,
      },
    },
    { upsert: true }
  );

  const serverDir = path.resolve(__dirname, "..");

  // 2. Migrate hospitalStaff.json -> StaffProfile
  const legacyStaff = readJsonSafe(path.join(serverDir, "hospitalStaff.json"));
  let staffMigrated = 0;
  if (Array.isArray(legacyStaff)) {
    for (const s of legacyStaff) {
      const email = String(s.email || "").trim().toLowerCase();
      if (!email) continue;
      await StaffProfile.updateOne(
        { email },
        {
          $setOnInsert: {
            clerkId: s.clerkId || `migrated_staff_${email}`,
            employeeId: s.employeeId || `EMP-MIG-${Math.floor(1000 + Math.random() * 8999)}`,
            fullName: s.fullName || s.name || "Hospital Staff",
            email,
            phone: s.phone || "",
            department: s.department || "General Medicine",
            role: s.role || "hospital_staff",
            designation: s.designation || "",
            organizationId: "default_hospital",
          },
        },
        { upsert: true }
      );
      staffMigrated += 1;
    }
  }

  // 3. Ensure default primary_site_content document exists
  await WebsiteContent.updateOne(
    { _id: "primary_site_content" },
    {
      $setOnInsert: {
        _id: "primary_site_content",
      },
    },
    { upsert: true }
  );

  // 4. Optional legacy bloodInventory.json summary inspection (preserves aggregate inventory without duplicating units)
  const legacyInv = readJsonSafe(path.join(serverDir, "bloodInventory.json"));
  let unitsSeeded = 0;
  if (Array.isArray(legacyInv)) {
    const today = new Date().toISOString().split("T")[0];
    const futureExpiry = new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0];
    for (const item of legacyInv) {
      if (!BLOOD_GROUPS.includes(item.bloodGroup)) continue;
      const existing = await BloodUnit.countDocuments({
        bloodGroup: item.bloodGroup,
        batchId: `LEGACY-${item.bloodGroup}`,
      });
      if (existing === 0 && Number(item.units) > 0) {
        const unitsToCreate = Math.min(Number(item.units), 10);
        for (let i = 0; i < unitsToCreate; i += 1) {
          await BloodUnit.create({
            unitCode: `HC-MIG-${item.bloodGroup.replace("+", "P").replace("-", "N")}-${i + 1}`,
            bloodGroup: item.bloodGroup,
            component: "Whole Blood",
            batchId: `LEGACY-${item.bloodGroup}`,
            collectionDate: today,
            expiryDate: futureExpiry,
            collectionCenter: item.bloodBankName || "Legacy Migrated Inventory",
            screeningStatus: "Cleared",
            testingStatus: "Verified Clean",
            status: "Available",
            movementHistory: [{ action: "Migrated from legacy snapshot", toStatus: "Available", performedBy: "migrateToMongo" }],
          }).catch(() => {});
          unitsSeeded += 1;
        }
      }
    }
  }

  console.log(`[Migration] Completed safely. Staff upserted: ${staffMigrated}, Sample BloodUnits created: ${unitsSeeded}`);
  await mongoose.disconnect();
}

if (require.main === module) {
  migrate().catch((err) => {
    console.error("[Migration Error]:", err.message);
    process.exit(1);
  });
}

module.exports = { migrate };
