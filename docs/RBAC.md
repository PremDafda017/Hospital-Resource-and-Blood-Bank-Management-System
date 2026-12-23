# HemoCare 2.0 Role-Based Access Control (RBAC) Matrix

Defined canonically in `server/config/roles.js` and enforced on backend routes via `requireRole`, `requirePermission`, `requireOwnerOrRoles`, and `guardLegacyRoute`. Frontend `ProtectedRoute` provides complementary navigation gating.

## Supported Roles (11 Canonical Roles + Aliases)
1. `super_admin` (aliases: `administrator`, `admin`, `superadmin`) — Full platform permissions (`*`), CMS control, organization verification, refunds, email diagnostics, sanitized backup export.
2. `hospital_admin` — Hospital management, department configuration, staff registration/shifts/leave approval, bed/equipment/ambulance resources, patient/appointment/blood request oversight.
3. `hospital_staff` (alias: `hospital`) — Bed admit/transfer/discharge, equipment allocation, ambulance dispatch, patient care, appointment management, blood requests, leave application.
4. `doctor` — Patient records, prescriptions, lab orders, appointment completion, bed admission, blood request creation & medical verification.
5. `nurse` — Bed admission/transfer, equipment allocation, inpatient care monitoring, lab read, shift & leave self-service.
6. `blood_bank_admin` — Full blood bank management, FEFO inventory & disposal, inter-bank transfers, lab verification, donor/campaign management, analytics & support management.
7. `blood_bank_staff` (aliases: `blood_bank`, `bloodbank`) — Blood unit registration, FEFO reservation, request dispatch, inter-bank transfer requests, donor appointment/campaign workflows.
8. `lab_technician` (aliases: `lab_tech`, `lab`) — Laboratory sample queue, viral screening & crossmatch verification (`Verified Clear` / `Flagged Reactive` auto-updates linked `BloodUnit` clearance).
9. `receptionist` — Patient check-in/registration, doctor directory lookup, appointment scheduling & desk support.
10. `patient` — Strict self-scoped access (`patient:self`): own appointments, own blood requests, own receipts & payments, own lab reports, own documents/support tickets.
11. `donor` (alias: `blood_donor`) — Strict self-scoped donor dashboard (`donor:self`): pre-screening questionnaire, donation appointments, participation in campaigns, donation certificates, opt-in emergency donation notifications.

## Security Boundaries
- **Authoritative Role Resolution**: Server resolves roles from the database (`UserProfile`) and cryptographically verified Clerk JWT metadata — never trusting arbitrary role headers or request body overrides.
- **Privilege Escalation Block**: `POST /api/users/create-profile` explicitly rejects unauthorized attempts to self-assign `super_admin`, `administrator`, `hospital_admin`, or `blood_bank_admin`.
- **Private Conversation Isolation**: Direct messages (`Conversation` & `Message`) enforce participant-membership checks on both HTTP routes and Socket.IO room subscriptions (`join-conversation`).
- **Owner / IDOR Protection**: Patient, notification, payment ledger, and document routes validate `clerkId === req.auth.clerkId` unless the caller holds a verified clinical/admin staff role.
