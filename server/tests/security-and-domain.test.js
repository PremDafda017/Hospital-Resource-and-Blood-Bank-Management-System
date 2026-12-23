const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { SignJWT } = require("jose");
const request = require("supertest");

process.env.NODE_ENV = "test";
process.env.ENFORCE_AUTH = "true";
process.env.SKIP_ISSUER_CHECK = "true";

// Generate ephemeral RSA keypair for authentic RS256 JWT tests
const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});
process.env.CLERK_JWT_KEY = publicKey;
process.env.CLERK_JWT_ALG = "RS256";
process.env.RAZORPAY_KEY_SECRET = "unit_test_hmac_secret_12345";

const { app, server } = require("../index");
const { ROLES, PERMISSION_MATRIX, normalizeRole, hasPermission } = require("../config/roles");
const { sanitizeValue, buildCorsOptions } = require("../middleware/security");
const { selectFefoUnits, getCompatibleDonorGroups } = require("../services/bloodInventoryService");
const { validateTransitionRequest } = require("../services/bloodRequestStateMachine");
const { computeBloodDemandForecast } = require("../routes/analyticsRoutes");
const { validateAttachments } = require("../routes/messageRoutes");

async function signTestToken({ sub = "user_test_1", role = "patient", expired = false } = {}) {
  const jwt = new SignJWT({
    sub,
    role,
    email: `${sub}@hemocare.test`,
    name: `Test ${role}`,
  }).setProtectedHeader({ alg: "RS256" });

  if (expired) {
    return jwt.setIssuedAt(Math.floor(Date.now() / 1000) - 7200).setExpirationTime(Math.floor(Date.now() / 1000) - 3600).sign(crypto.createPrivateKey(privateKey));
  }
  return jwt.setIssuedAt().setExpirationTime("1h").sign(crypto.createPrivateKey(privateKey));
}

test.after(() => {
  try {
    if (server?.listening) server.close();
  } catch (_) {}
});

test("1. RBAC Matrix: 11 canonical roles, aliases, and least-privilege checks", () => {
  assert.equal(Object.keys(PERMISSION_MATRIX).length, 11);
  assert.equal(normalizeRole("blood_donor"), ROLES.DONOR);
  assert.equal(normalizeRole("Administrator"), ROLES.SUPER_ADMIN);
  assert.equal(normalizeRole("lab_tech"), ROLES.LAB_TECHNICIAN);
  assert.equal(normalizeRole("hospital"), ROLES.HOSPITAL_STAFF);

  assert.equal(hasPermission(ROLES.SUPER_ADMIN, "inventory:manage"), true);
  assert.equal(hasPermission(ROLES.PATIENT, "patient:self"), true);
  assert.equal(hasPermission(ROLES.PATIENT, "inventory:manage"), false);
  assert.equal(hasPermission(ROLES.DONOR, "lab:verify"), false);
});

test("2. Auth & JWT Verification: rejects missing, expired, and forged RS256 tokens", async () => {
  const unauthRes = await request(app).get("/api/patient/all");
  assert.equal(unauthRes.status, 401);

  const expiredToken = await signTestToken({ sub: "user_exp", role: "super_admin", expired: true });
  const expRes = await request(app).get("/api/rbac/matrix").set("Authorization", `Bearer ${expiredToken}`);
  assert.equal(expRes.status, 401);

  const otherPair = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const forgedToken = await new SignJWT({ sub: "attacker", role: "super_admin" })
    .setProtectedHeader({ alg: "RS256" })
    .setExpirationTime("1h")
    .sign(otherPair.privateKey);
  const forgedRes = await request(app).get("/api/rbac/matrix").set("Authorization", `Bearer ${forgedToken}`);
  assert.equal(forgedRes.status, 401);

  const validAdminToken = await signTestToken({ sub: "admin_1", role: "super_admin" });
  const okRes = await request(app).get("/api/rbac/matrix").set("Authorization", `Bearer ${validAdminToken}`);
  assert.equal(okRes.status, 200);
  assert.equal(okRes.body.success, true);
  assert.equal(okRes.body.roles.length, 11);
});

test("3. Privilege Escalation Prevention: blocks assigning admin roles in create-profile", async () => {
  const patientToken = await signTestToken({ sub: "user_pat_1", role: "patient" });
  const res = await request(app)
    .post("/api/users/create-profile")
    .set("Authorization", `Bearer ${patientToken}`)
    .send({
      clerkId: "user_pat_1",
      email: "pat@test.com",
      fullName: "Patient Attacker",
      role: "super_admin",
    });
  assert.equal(res.status, 403);
});

test("4. Cross-Role & IDOR Access Protection: blocks patients from admin/staff & other patient records", async () => {
  const patientToken = await signTestToken({ sub: "user_pat_a", role: "patient" });

  const adminOutbox = await request(app).get("/api/admin/email-jobs").set("Authorization", `Bearer ${patientToken}`);
  assert.equal(adminOutbox.status, 403);

  const staffDir = await request(app).get("/api/hospital/staff").set("Authorization", `Bearer ${patientToken}`);
  assert.equal(staffDir.status, 403);

  const otherPatient = await request(app).get("/api/patient/user_pat_b").set("Authorization", `Bearer ${patientToken}`);
  assert.equal(otherPatient.status, 403);

  const otherNotifs = await request(app).get("/api/notifications/user_pat_b").set("Authorization", `Bearer ${patientToken}`);
  assert.equal(otherNotifs.status, 403);
});

test("5. NoSQL Operator & Prototype Pollution Sanitization", () => {
  const pollutedInput = JSON.parse('{"email":{"$gt":""},"nested":{"$ne":null},"__proto__":{"isAdmin":true},"safe":"ok"}');
  const sanitized = sanitizeValue(pollutedInput);
  assert.equal(sanitized.safe, "ok");
  assert.deepEqual(sanitized.email, {});
  assert.deepEqual(sanitized.nested, {});
  assert.equal(({}).isAdmin, undefined);
});

test("6. FEFO Blood Unit Selection & Component Compatibility Advisories", () => {
  const units = [
    { _id: "expired", status: "Available", screeningStatus: "Cleared", testingStatus: "Verified Clean", expiryDate: "2020-01-01" },
    { _id: "quarantined", status: "Quarantined", screeningStatus: "Pending", testingStatus: "Untested", expiryDate: "2027-01-01" },
    { _id: "failed", status: "Available", screeningStatus: "Cleared", testingStatus: "Failed", expiryDate: "2027-01-02" },
    { _id: "later", status: "Available", screeningStatus: "Cleared", testingStatus: "Verified Clean", expiryDate: "2027-06-15" },
    { _id: "earliest", status: "Available", screeningStatus: "Cleared", testingStatus: "Verified Clean", expiryDate: "2027-02-01" },
  ];

  const fefo = selectFefoUnits(units, 2, "2026-05-01");
  assert.equal(fefo.totalEligible, 2);
  assert.equal(fefo.selected[0]._id, "earliest");
  assert.equal(fefo.selected[1]._id, "later");
  assert.equal(fefo.shortfall, 0);

  const rbcCompat = getCompatibleDonorGroups("AB+", "Packed Red Blood Cells");
  assert.ok(rbcCompat.compatibleGroups.includes("O-"));
  assert.equal(rbcCompat.requiresLaboratoryCrossmatch, true);

  const plasmaCompat = getCompatibleDonorGroups("O-", "Plasma");
  assert.ok(plasmaCompat.compatibleGroups.includes("AB+"));
});

test("7. BloodRequest State Machine Validation", () => {
  const validHospital = validateTransitionRequest({
    currentStatus: "Submitted",
    targetStatus: "Under Review",
    actorRole: ROLES.HOSPITAL_STAFF,
  });
  assert.equal(validHospital.valid, true);

  const forbiddenPatient = validateTransitionRequest({
    currentStatus: "Approved",
    targetStatus: "Stock Reserved",
    actorRole: ROLES.PATIENT,
  });
  assert.equal(forbiddenPatient.valid, false);
  assert.equal(forbiddenPatient.code, 403);

  const illegalSkip = validateTransitionRequest({
    currentStatus: "Submitted",
    targetStatus: "Dispatched",
    actorRole: ROLES.SUPER_ADMIN,
  });
  assert.equal(illegalSkip.valid, false);
  assert.equal(illegalSkip.code, 400);
});

test("8. Razorpay Cryptographic HMAC-SHA256 Payment Verification", async () => {
  const patientToken = await signTestToken({ sub: "payer_1", role: "patient" });
  const orderId = "order_real_hmac_001";
  const paymentId = "pay_real_hmac_001";

  const badRes = await request(app)
    .post("/api/payment/verify")
    .set("Authorization", `Bearer ${patientToken}`)
    .send({
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: "forged_signature",
    });
  assert.equal(badRes.status, 400);
  assert.equal(badRes.body.signatureIsValid, false);

  const validSig = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  const goodRes = await request(app)
    .post("/api/payment/verify")
    .set("Authorization", `Bearer ${patientToken}`)
    .send({
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: validSig,
    });
  assert.equal(goodRes.status, 200);
  assert.equal(goodRes.body.signatureIsValid, true);
});

test("9. Statistical Forecast Insufficient-Data Safeguard & Attachment Security", () => {
  const smallForecast = computeBloodDemandForecast({
    requests: [{ bloodGroup: "O+", units: 2, createdAt: new Date().toISOString() }],
    unitCountsByGroup: { "O+": 10 },
    windowDays: 30,
  });
  assert.equal(smallForecast.dataConfidence, "insufficient_data");

  assert.throws(
    () => validateAttachments([{ fileName: "payload.exe", fileType: "application/x-msdownload", fileSize: 1024 }]),
    /Unsupported attachment file type/
  );
  assert.throws(
    () => validateAttachments([{ fileName: "huge.pdf", fileType: "application/pdf", fileSize: 10 * 1024 * 1024 }]),
    /exceeds 5 MB/
  );
  const safe = validateAttachments([{ fileName: "../report.pdf", fileType: "application/pdf", fileSize: 2048 }]);
  assert.equal(safe.length, 1);
  assert.equal(safe[0].fileName, ".._report.pdf");
});

test("10. Public Health & CMS Routes Remain Accessible", async () => {
  const cmsRes = await request(app).get("/api/cms/public");
  assert.equal(cmsRes.status, 200);
  assert.equal(cmsRes.body.success, true);
});

test("11. CORS Policy: Permits Local/LAN & Vercel Origins Without 500 Stack Crashes", async () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevFrontend = process.env.FRONTEND_URL;
  process.env.NODE_ENV = "production";
  process.env.FRONTEND_URL = "http://localhost:3000";

  const { origin } = buildCorsOptions();
  const checkOrigin = (o) =>
    new Promise((resolve) => origin(o, (err, allowed) => resolve({ err, allowed })));

  assert.equal((await checkOrigin("http://localhost:3001")).allowed, true);
  assert.equal((await checkOrigin("http://192.168.1.42:3000")).allowed, true);
  assert.equal((await checkOrigin("http://[::1]:3000")).allowed, true);
  assert.equal((await checkOrigin("https://hospital-bloodbank-system-git-main.vercel.app")).allowed, true);

  const untrusted = await checkOrigin("https://untrusted-external.example");
  assert.equal(untrusted.err, null);
  assert.equal(untrusted.allowed, false);

  process.env.NODE_ENV = prevNodeEnv;
  process.env.FRONTEND_URL = prevFrontend;
});
