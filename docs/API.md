# HemoCare 2.0 Backend REST & Socket.IO API Specification

All protected routes require `Authorization: Bearer <Clerk_JWT>` (verified cryptographically via `jose` against Clerk JWKS / PEM keys when `ENFORCE_AUTH=true` or whenever a Bearer token is presented).

## 1. Authentication & Security (`server/middleware/auth.js`, `server/index.js`)
- `POST /api/users/create-profile` — Creates/updates user profile. Privilege escalation prevention blocks non-super-admins from assigning `super_admin`, `administrator`, `hospital_admin`, `blood_bank_admin`.
- `GET /api/users/profile/:clerkId` — Owner or Staff/Admin only (`requireOwnerOrRoles`).
- `GET /api/users/role/:role` — Staff/Admin only (`guardLegacyRoute`).
- `GET /api/patient/all` — Staff/Admin only (`guardLegacyRoute`).
- `GET /api/patient/:clerkId` — Owner or clinical staff/admin only (`requireOwnerOrRoles`).

## 2. Hospital Operations & Resources (`server/routes/hospitalOpsRoutes.js`)
- `GET /api/hospital/departments` — List active hospital departments (populates 12 clinical defaults when DB is empty).
- `POST /api/hospital/departments` — Hospital/Super Admin (`HOSPITAL_ADMIN_ROLES`).
- `GET /api/hospital/staff` — List workforce profiles (filterable by `department`, `role`, `status`, `onCall`).
- `POST /api/hospital/staff` — Register staff member (auto-generates unique `EMP-...` Employee ID).
- `PATCH /api/hospital/staff/:staffId` — Update department, designation, employmentStatus, on-call flag.
- `POST /api/hospital/staff/:staffId/attendance` — Append shift attendance timestamped entry.
- `GET /api/hospital/shifts` | `POST /api/hospital/shifts` — Shift schedules with overlap detection (`409` on duplicate time slot) and Socket notification.
- `GET /api/hospital/leaves` | `POST /api/hospital/leaves` | `PATCH /api/hospital/leaves/:leaveId/review` — Leave workflow & real-time notification.
- `GET /api/resources/beds` | `POST /api/resources/beds` — List or register hospital beds (`General`, `ICU`, `Emergency`, `Private`, `Isolation`).
- `POST /api/resources/beds/:bedId/admit` — Atomic conditional admission (`findOneAndUpdate` verifying `status: "Available"`).
- `POST /api/resources/beds/:bedId/discharge` — Release bed to `Available` and append movement history.
- `POST /api/resources/beds/transfer` — Atomic bed-to-bed inpatient transfer.
- `GET /api/resources/equipment` | `POST /api/resources/equipment` | `POST /api/resources/equipment/:id/allocate` | `POST /api/resources/equipment/:id/return` | `PATCH /api/resources/equipment/:id/status`.
- `GET /api/resources/ambulances` | `POST /api/resources/ambulances` | `POST /api/resources/ambulances/:id/dispatch` | `POST /api/resources/ambulances/:id/complete`.

## 3. Blood Bank FEFO Inventory, Smart Routing & Verification (`server/routes/bloodBankRoutes.js`)
- `GET /api/organizations` | `POST /api/organizations` | `PATCH /api/organizations/:id/verify`.
- `GET /api/bloodbank/units` — Sorted by earliest `expiryDate` ascending (FEFO).
- `POST /api/bloodbank/units` — Registers barcoded/QR `BloodUnit` (defaults to `Quarantined` unless pre-cleared).
- `PATCH /api/bloodbank/units/:unitId/screening` — Updates viral/testing screening status & moves valid units to `Available`.
- `POST /api/bloodbank/units/reserve-fefo` — Atomic conditional reservation sorted strictly by `expiryDate: 1`, excluding expired/quarantined/untested units (`409` if insufficient cleared stock).
- `POST /api/bloodbank/units/:unitId/dispose` — Quarantine/Damaged/Expired/Disposed tracking.
- `GET /api/bloodbank/transfers` | `POST /api/bloodbank/transfers` | `PATCH /api/bloodbank/transfers/:id/status`.
- `GET /api/blood/compatibility?bloodGroup=O+&component=Whole%20Blood` — Component compatibility matrix + clinical disclaimer.
- `GET /api/blood-requests/recommend-banks` — Ranks facilities by exact stock, compatible stock, verification status, and geographic distance.
- `POST /api/blood-requests/:requestId/transition` — Enforces strict `BloodRequest` state machine transitions + optional atomic FEFO reservation.
- `GET /api/verify/blood-unit/:unitCode` & `GET /api/verify/certificate/:certNumber` — Public privacy-safe QR verification endpoints (no PHI exposed).

## 4. Laboratories, Documents & Support (`server/routes/labAndSupportRoutes.js`)
- `GET /api/labs` | `POST /api/labs` | `PATCH /api/labs/:id/verify` — Verification syncs linked `BloodUnit` status automatically.
- `GET /api/documents` | `POST /api/documents` — Owner/staff-scoped private medical documents vault.
- `GET /api/support/tickets` | `POST /api/support/tickets` | `POST /api/support/tickets/:id/reply` | `PATCH /api/support/tickets/:id/status`.
- `GET /api/search?q=...` — Role-scoped cross-module search.

## 5. Statistical Analytics (`server/routes/analyticsRoutes.js`)
- `GET /api/analytics/blood-forecast?windowDays=30` — Rolling historical demand baseline with `dataConfidence` indicator (`insufficient_data`, `moderate`, `sufficient`).
- `GET /api/analytics/hospital-utilization` — Live Bed occupancy %, Equipment allocation, Ambulance dispatch, and Request fulfillment metrics.

## 6. Website CMS, Transactional Email & Payments
- `GET /api/cms/public` | `PUT /api/admin/cms` — Hero, branding, announcements, dynamic FAQs, maintenance banner, feature flags.
- `GET /api/admin/email-jobs` | `POST /api/admin/email-jobs/:jobId/resend` | `POST /api/admin/test-email` | `POST /api/webhooks/email`.
- `GET /api/admin/backup/export` | `GET /api/rbac/matrix`.
- `POST /api/payment/create-order` | `POST /api/payment/verify` | `POST /api/payment/webhook` | `GET /api/payment/transactions` | `POST /api/payment/:id/refund`.

## 7. Messaging, Notifications & Socket.IO (`server/routes/messageRoutes.js`, `notificationRoutes.js`, `server/index.js`)
- `GET /api/messages/conversations` | `POST /api/messages/conversations` — Role-verified 1:1 & group conversations.
- `GET /api/messages/thread/:threadId` — Cursor-paginated message history after participant verification.
- `POST /api/messages` — Persists message, validates attachment MIME/URL, delivers real-time via Socket.IO, queues privacy-safe email alert.
- `PATCH /api/messages/:id` | `DELETE /api/messages/:id` | `POST /api/messages/:id/react` | `POST /api/messages/:id/pin` | `POST /api/messages/:id/star` | `PUT /api/messages/:id/read`.
- Socket events (`io.use` Clerk JWT auth): `join-user-room`, `join-org-room`, `join-conversation`, `typing`, `data:refresh`, `new-message`, `new-notification`, `cms:updated`.
