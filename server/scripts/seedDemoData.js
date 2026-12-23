/**
 * HemoCare 2.0 Isolated Development / Staging Demo Seeder
 *
 * STRICTLY BLOCKED IN PRODUCTION (process.env.NODE_ENV === "production").
 * Populates representative non-clinical sample records for local testing and UI verification.
 */

const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const { Organization, Department } = require("../models/Organization");
const { Bed, MedicalEquipment, Ambulance, StaffProfile } = require("../models/HospitalOperations");
const { BloodUnit, BLOOD_GROUPS } = require("../models/BloodBankUnit");
const { LabTest } = require("../models/ClinicalSupport");

async function seedDemoData() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("SECURITY BLOCK: seedDemoData cannot execute when NODE_ENV=production.");
  }

  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri || mongoUri.includes("<")) {
    throw new Error("MONGODB_URI must point to an isolated development/testing database.");
  }

  await mongoose.connect(mongoUri);
  console.log("[Demo Seed] Connected to development database.");

  await Organization.updateOne(
    { _id: "demo_hospital_01" },
    {
      $setOnInsert: {
        _id: "demo_hospital_01",
        name: "HemoCare Demo General Hospital",
        type: "hybrid",
        state: "Gujarat",
        city: "Ahmedabad",
        licenseNumber: "DEMO-LIC-001",
        verificationStatus: "Verified",
        isActive: true,
      },
    },
    { upsert: true }
  );

  for (const name of ["Emergency", "ICU", "Cardiology", "Blood Bank", "Laboratory"]) {
    await Department.updateOne(
      { organizationId: "demo_hospital_01", name },
      { $setOnInsert: { organizationId: "demo_hospital_01", name, code: name.slice(0, 4).toUpperCase(), isActive: true } },
      { upsert: true }
    );
  }

  await StaffProfile.updateOne(
    { email: "demo.doctor@hemocare.local" },
    {
      $setOnInsert: {
        clerkId: "demo_doc_1",
        employeeId: "EMP-DEMO-01",
        fullName: "Dr. Aarav Patel",
        email: "demo.doctor@hemocare.local",
        department: "Emergency",
        role: "doctor",
        designation: "Senior Emergency Physician",
        organizationId: "demo_hospital_01",
        isAvailableForEmergencyCall: true,
      },
    },
    { upsert: true }
  );

  await Bed.updateOne(
    { organizationId: "demo_hospital_01", bedNumber: "ICU-DEMO-1" },
    { $setOnInsert: { organizationId: "demo_hospital_01", bedNumber: "ICU-DEMO-1", ward: "Critical Care Wing", bedType: "ICU", status: "Available" } },
    { upsert: true }
  );

  await MedicalEquipment.updateOne(
    { organizationId: "demo_hospital_01", assetCode: "VENT-DEMO-1" },
    { $setOnInsert: { organizationId: "demo_hospital_01", assetCode: "VENT-DEMO-1", name: "ICU Ventilator Unit 1", category: "Ventilator", department: "ICU", status: "Available" } },
    { upsert: true }
  );

  await Ambulance.updateOne(
    { vehicleNumber: "GJ-01-DEMO-108" },
    { $setOnInsert: { organizationId: "demo_hospital_01", vehicleNumber: "GJ-01-DEMO-108", vehicleType: "Advanced Life Support", driverName: "Ramesh Kumar", driverPhone: "+91-9000000001", status: "Available" } },
    { upsert: true }
  );

  const today = new Date().toISOString().split("T")[0];
  const nextMonth = new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0];
  for (const bg of BLOOD_GROUPS.slice(0, 4)) {
    const unitCode = `HC-DEMO-${bg.replace("+", "P").replace("-", "N")}-01`;
    await BloodUnit.updateOne(
      { unitCode },
      {
        $setOnInsert: {
          unitCode,
          bloodGroup: bg,
          component: "Packed Red Blood Cells",
          collectionDate: today,
          expiryDate: nextMonth,
          collectionCenter: "HemoCare Demo Blood Center",
          organizationId: "demo_hospital_01",
          screeningStatus: "Cleared",
          testingStatus: "Verified Clean",
          status: "Available",
        },
      },
      { upsert: true }
    );
  }

  await LabTest.updateOne(
    { sampleCode: "LAB-DEMO-01" },
    {
      $setOnInsert: {
        sampleCode: "LAB-DEMO-01",
        testType: "Viral Screening (HIV/HBV/HCV)",
        patientName: "Demo Screening Sample",
        status: "Verified Clear",
        resultSummary: "Non-reactive across viral screening panel",
      },
    },
    { upsert: true }
  );

  console.log("[Demo Seed] Isolated development demo records seeded successfully.");
  await mongoose.disconnect();
}

if (require.main === module) {
  seedDemoData().catch((err) => {
    console.error("[Demo Seed Error]:", err.message);
    process.exit(1);
  });
}

module.exports = { seedDemoData };
