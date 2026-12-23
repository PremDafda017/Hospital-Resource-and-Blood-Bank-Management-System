/**
 * HemoCare 2.0 Canonical Role-Based Access Control (RBAC) Matrix
 * Supports 11 clinical & administrative roles mapped cleanly to permission sets.
 */

const ROLES = {
  SUPER_ADMIN: "super_admin",
  HOSPITAL_ADMIN: "hospital_admin",
  HOSPITAL_STAFF: "hospital_staff",
  DOCTOR: "doctor",
  NURSE: "nurse",
  BLOOD_BANK_ADMIN: "blood_bank_admin",
  BLOOD_BANK_STAFF: "blood_bank_staff",
  LAB_TECHNICIAN: "lab_technician",
  RECEPTIONIST: "receptionist",
  PATIENT: "patient",
  DONOR: "donor",
};

const ROLE_ALIASES = {
  super_admin: ROLES.SUPER_ADMIN,
  superadmin: ROLES.SUPER_ADMIN,
  admin: ROLES.SUPER_ADMIN,
  administrator: ROLES.SUPER_ADMIN,
  hospital_admin: ROLES.HOSPITAL_ADMIN,
  hospitaladmin: ROLES.HOSPITAL_ADMIN,
  hospital_staff: ROLES.HOSPITAL_STAFF,
  hospitalstaff: ROLES.HOSPITAL_STAFF,
  hospital: ROLES.HOSPITAL_STAFF,
  doctor: ROLES.DOCTOR,
  nurse: ROLES.NURSE,
  blood_bank_admin: ROLES.BLOOD_BANK_ADMIN,
  bloodbank_admin: ROLES.BLOOD_BANK_ADMIN,
  blood_bank_staff: ROLES.BLOOD_BANK_STAFF,
  bloodbank_staff: ROLES.BLOOD_BANK_STAFF,
  bloodbankstaff: ROLES.BLOOD_BANK_STAFF,
  blood_bank: ROLES.BLOOD_BANK_STAFF,
  bloodbank: ROLES.BLOOD_BANK_STAFF,
  lab_technician: ROLES.LAB_TECHNICIAN,
  lab_tech: ROLES.LAB_TECHNICIAN,
  lab: ROLES.LAB_TECHNICIAN,
  receptionist: ROLES.RECEPTIONIST,
  patient: ROLES.PATIENT,
  donor: ROLES.DONOR,
  blood_donor: ROLES.DONOR,
};

const PERMISSION_MATRIX = {
  [ROLES.SUPER_ADMIN]: ["*"],

  [ROLES.HOSPITAL_ADMIN]: [
    "hospital:read",
    "hospital:manage",
    "staff:read",
    "staff:manage",
    "department:manage",
    "doctor:read",
    "doctor:manage",
    "resource:read",
    "resource:manage",
    "bed:admit",
    "bed:discharge",
    "equipment:manage",
    "ambulance:dispatch",
    "patient:read",
    "patient:manage",
    "appointment:read",
    "appointment:manage",
    "blood_request:read",
    "blood_request:create",
    "blood_request:verify",
    "lab:read",
    "analytics:read",
    "audit:read_org",
    "support:manage",
    "message:send",
    "notification:read",
  ],

  [ROLES.HOSPITAL_STAFF]: [
    "hospital:read",
    "staff:read_self",
    "staff:leave_request",
    "doctor:read",
    "resource:read",
    "bed:admit",
    "bed:discharge",
    "equipment:allocate",
    "ambulance:dispatch",
    "patient:read",
    "patient:manage",
    "appointment:read",
    "appointment:manage",
    "blood_request:read",
    "blood_request:create",
    "blood_request:verify",
    "lab:read",
    "analytics:read",
    "support:create",
    "message:send",
    "notification:read",
  ],

  [ROLES.DOCTOR]: [
    "doctor:read",
    "doctor:schedule_self",
    "resource:read",
    "bed:admit",
    "patient:read",
    "patient:prescribe",
    "appointment:read",
    "appointment:complete",
    "blood_request:read",
    "blood_request:create",
    "blood_request:verify",
    "lab:read",
    "lab:order",
    "staff:leave_request",
    "message:send",
    "notification:read",
  ],

  [ROLES.NURSE]: [
    "resource:read",
    "bed:admit",
    "bed:transfer",
    "equipment:allocate",
    "patient:read",
    "appointment:read",
    "blood_request:read",
    "lab:read",
    "staff:read_self",
    "staff:leave_request",
    "message:send",
    "notification:read",
  ],

  [ROLES.BLOOD_BANK_ADMIN]: [
    "bloodbank:read",
    "bloodbank:manage",
    "inventory:read",
    "inventory:manage",
    "inventory:transfer",
    "inventory:dispose",
    "blood_request:read",
    "blood_request:reserve",
    "blood_request:dispatch",
    "donor:read",
    "donor:manage",
    "campaign:manage",
    "lab:read",
    "lab:verify",
    "analytics:read",
    "support:manage",
    "message:send",
    "notification:read",
  ],

  [ROLES.BLOOD_BANK_STAFF]: [
    "bloodbank:read",
    "inventory:read",
    "inventory:manage",
    "inventory:transfer",
    "blood_request:read",
    "blood_request:reserve",
    "blood_request:dispatch",
    "donor:read",
    "donor:verify",
    "campaign:manage",
    "lab:read",
    "analytics:read",
    "staff:leave_request",
    "message:send",
    "notification:read",
  ],

  [ROLES.LAB_TECHNICIAN]: [
    "inventory:read",
    "lab:read",
    "lab:manage",
    "lab:verify",
    "blood_request:read",
    "staff:read_self",
    "staff:leave_request",
    "message:send",
    "notification:read",
  ],

  [ROLES.RECEPTIONIST]: [
    "doctor:read",
    "patient:read",
    "patient:register",
    "appointment:read",
    "appointment:manage",
    "resource:read",
    "staff:read_self",
    "staff:leave_request",
    "support:create",
    "message:send",
    "notification:read",
  ],

  [ROLES.PATIENT]: [
    "patient:self",
    "appointment:create_self",
    "appointment:read_self",
    "blood_request:create_self",
    "blood_request:read_self",
    "payment:create_self",
    "lab:read_self",
    "support:create",
    "message:send",
    "notification:read",
  ],

  [ROLES.DONOR]: [
    "donor:self",
    "donor:eligibility_self",
    "appointment:donor_self",
    "campaign:participate",
    "support:create",
    "message:send",
    "notification:read",
  ],
};

function normalizeRole(role) {
  if (!role || typeof role !== "string") return "";
  const cleaned = role.toLowerCase().trim().replace(/[\s-]+/g, "_");
  return ROLE_ALIASES[cleaned] || cleaned;
}

function getPermissionsForRole(role) {
  const canonical = normalizeRole(role);
  return PERMISSION_MATRIX[canonical] || [];
}

function hasPermission(role, permission) {
  const perms = getPermissionsForRole(role);
  return perms.includes("*") || perms.includes(permission);
}

function isStaffOrAdminRole(role) {
  const canonical = normalizeRole(role);
  return ![ROLES.PATIENT, ROLES.DONOR, ""].includes(canonical);
}

function isAdminRole(role) {
  const canonical = normalizeRole(role);
  return [ROLES.SUPER_ADMIN, ROLES.HOSPITAL_ADMIN, ROLES.BLOOD_BANK_ADMIN].includes(canonical);
}

module.exports = {
  ROLES,
  ROLE_ALIASES,
  PERMISSION_MATRIX,
  normalizeRole,
  getPermissionsForRole,
  hasPermission,
  isStaffOrAdminRole,
  isAdminRole,
};
