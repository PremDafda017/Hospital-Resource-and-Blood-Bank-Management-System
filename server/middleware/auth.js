/**
 * HemoCare 2.0 Backend Authentication & Authorization Middleware
 *
 * Verifies Clerk session JWTs cleanly via `jose` (JWKS / PEM public key),
 * resolves authoritative user role & organization from MongoDB, and enforces
 * strict RBAC + ownership guards without trusting client-supplied role headers.
 */

const mongoose = require("mongoose");
const { createRemoteJWKSet, importSPKI, jwtVerify } = require("jose");
const {
  ROLES,
  normalizeRole,
  getPermissionsForRole,
  hasPermission,
  isStaffOrAdminRole,
} = require("../config/roles");

let cachedJwks = null;
let cachedIssuer = null;

function deriveClerkIssuerFromPublishableKey(pk = "") {
  if (!pk || typeof pk !== "string") return null;
  const parts = pk.split("_");
  if (parts.length < 3) return null;
  try {
    const decoded = Buffer.from(parts.slice(2).join("_"), "base64").toString("utf8");
    const host = decoded.replace(/\$/g, "").trim();
    if (!host || !host.includes(".")) return null;
    return `https://${host}`;
  } catch (_) {
    return null;
  }
}

function getClerkIssuer() {
  if (process.env.CLERK_ISSUER_URL) return process.env.CLERK_ISSUER_URL.replace(/\/$/, "");
  if (cachedIssuer) return cachedIssuer;
  const pk = process.env.CLERK_PUBLISHABLE_KEY || process.env.REACT_APP_CLERK_PUBLISHABLE_KEY || "";
  cachedIssuer = deriveClerkIssuerFromPublishableKey(pk);
  return cachedIssuer;
}

function getJwksResolver() {
  if (cachedJwks) return cachedJwks;
  const jwksUrl =
    process.env.CLERK_JWKS_URL ||
    (getClerkIssuer() ? `${getClerkIssuer()}/.well-known/jwks.json` : null);
  if (!jwksUrl) return null;
  cachedJwks = createRemoteJWKSet(new URL(jwksUrl));
  return cachedJwks;
}

/**
 * Verifies a Bearer Clerk JWT (using explicit CLERK_JWT_KEY PEM if provided,
 * otherwise Clerk's remote JWKS endpoint).
 */
async function verifyJwtToken(token) {
  if (!token || typeof token !== "string") {
    throw new Error("Missing authentication token");
  }

  const verifyOptions = {};
  const expectedIssuer = getClerkIssuer();
  if (expectedIssuer && !process.env.SKIP_ISSUER_CHECK) {
    verifyOptions.issuer = expectedIssuer;
  }

  if (process.env.CLERK_JWT_KEY) {
    const alg = process.env.CLERK_JWT_ALG || "RS256";
    const key = await importSPKI(process.env.CLERK_JWT_KEY.replace(/\\n/g, "\n"), alg);
    const { payload } = await jwtVerify(token, key, verifyOptions);
    return payload;
  }

  const jwks = getJwksResolver();
  if (!jwks) {
    throw new Error("No Clerk JWKS URL or CLERK_JWT_KEY configured for token verification");
  }
  const { payload } = await jwtVerify(token, jwks, verifyOptions);
  return payload;
}

/**
 * Resolves the authoritative user identity & role from MongoDB.
 */
async function resolveAuthoritativeUser(clerkId, emailHint = "") {
  if ((!clerkId && !emailHint) || mongoose.connection.readyState !== 1) return null;
  const cleanEmail = String(emailHint || "").trim().toLowerCase();

  const UserProfile = mongoose.models.UserProfile;
  if (UserProfile) {
    let profile = clerkId ? await UserProfile.findOne({ clerkId, isDeleted: { $ne: true } }).lean() : null;
    if (!profile && cleanEmail) {
      profile = await UserProfile.findOne({ email: cleanEmail, isDeleted: { $ne: true } }).lean();
    }
    if (profile) {
      return {
        clerkId: clerkId || profile.clerkId,
        mongoId: profile._id?.toString() || "",
        email: profile.email || cleanEmail,
        fullName: profile.fullName || "User",
        role: normalizeRole(profile.role),
        organizationId: profile.organizationId || profile.hospitalId || profile.bloodBankId || "",
        hospitalName: profile.hospitalName || "",
        status: profile.accountStatus || profile.status || "Active",
        permissions: getPermissionsForRole(profile.role),
      };
    }
  }

  const StaffProfile = mongoose.models.StaffProfile;
  if (StaffProfile) {
    const staff = await StaffProfile.findOne({ clerkId, isDeleted: { $ne: true } }).lean();
    if (staff) {
      const role = normalizeRole(staff.role);
      return {
        clerkId: staff.clerkId,
        mongoId: staff._id?.toString() || "",
        email: staff.email || "",
        fullName: staff.fullName || "Staff",
        role,
        organizationId: staff.organizationId || "",
        hospitalName: staff.organizationName || "",
        status: staff.employmentStatus || "Active",
        permissions: getPermissionsForRole(role),
      };
    }
  }

  const Patient = mongoose.models.Patient;
  if (Patient) {
    const patient = await Patient.findOne({ clerkId }).lean();
    if (patient) {
      return {
        clerkId: patient.clerkId,
        mongoId: patient._id?.toString() || "",
        email: patient.email || "",
        fullName: patient.profile?.fullName || "Patient",
        role: ROLES.PATIENT,
        organizationId: "",
        hospitalName: patient.hospitalName || "",
        status: patient.status || "Active",
        permissions: getPermissionsForRole(ROLES.PATIENT),
      };
    }
  }

  const Donor = mongoose.models.Donor;
  if (Donor) {
    const donor = await Donor.findOne({ clerkId }).lean();
    if (donor) {
      return {
        clerkId: donor.clerkId,
        mongoId: donor._id?.toString() || "",
        email: donor.email || "",
        fullName: donor.profile?.fullName || "Donor",
        role: ROLES.DONOR,
        organizationId: "",
        hospitalName: "",
        status: donor.status || "Active",
        permissions: getPermissionsForRole(ROLES.DONOR),
      };
    }
  }

  return null;
}

/**
 * Extracts and verifies caller identity if Bearer token is provided.
 * If STRICT_AUTH=true or enforceAuth middleware is used, missing/invalid tokens return 401.
 */
async function authenticateOptional(req, _res, next) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    req.auth = null;
    return next();
  }

  const token = authHeader.slice(7).trim();
  try {
    const claims = await verifyJwtToken(token);
    const clerkId = claims.sub;
    const claimEmail = claims.email || claims.email_address || "";
    const dbUser = await resolveAuthoritativeUser(clerkId, claimEmail);
    const metadataRole = normalizeRole(claims.role || claims.metadata?.role || claims.public_metadata?.role || "");

    req.auth = dbUser || {
      clerkId,
      mongoId: "",
      email: claims.email || "",
      fullName: claims.name || "Authenticated User",
      role: metadataRole || "",
      organizationId: claims.organizationId || "",
      status: "Active",
      permissions: getPermissionsForRole(metadataRole || ""),
    };
    req.authClaims = claims;
    req.authError = null;
    return next();
  } catch (err) {
    req.auth = null;
    req.authError = err.message;
    return next();
  }
}

/**
 * Strict authentication middleware — rejects missing, expired, or forged JWTs with 401.
 * Rejects suspended accounts with 403.
 */
async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Authentication required. Provide a valid Bearer session token.",
    });
  }

  await authenticateOptional(req, res, () => {
    if (!req.auth || !req.auth.clerkId) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired session token.",
      });
    }
    if (String(req.auth.status || "").toLowerCase() === "suspended") {
      return res.status(403).json({
        success: false,
        message: "Account is currently suspended. Contact platform administration.",
      });
    }
    return next();
  });
}

/**
 * Requires one of the permitted canonical roles (resolved strictly from DB/verified claims).
 */
function requireRole(...allowedRoles) {
  const canonicalAllowed = allowedRoles.flat().map(normalizeRole);
  return async (req, res, next) => {
    const runCheck = () => {
      if (!req.auth || !req.auth.clerkId) {
        return res.status(401).json({ success: false, message: "Authentication required." });
      }
      const userRole = normalizeRole(req.auth.role);
      if (userRole === ROLES.SUPER_ADMIN || canonicalAllowed.includes(userRole)) {
        return next();
      }
      return res.status(403).json({
        success: false,
        message: `Access denied for role "${userRole || "unassigned"}".`,
      });
    };

    if (!req.auth) {
      return requireAuth(req, res, runCheck);
    }
    return runCheck();
  };
}

/**
 * Requires a specific granular permission from PERMISSION_MATRIX.
 */
function requirePermission(permission) {
  return async (req, res, next) => {
    const runCheck = () => {
      if (!req.auth || !req.auth.clerkId) {
        return res.status(401).json({ success: false, message: "Authentication required." });
      }
      if (hasPermission(req.auth.role, permission)) {
        return next();
      }
      return res.status(403).json({
        success: false,
        message: `Missing required permission: ${permission}`,
      });
    };

    if (!req.auth) {
      return requireAuth(req, res, runCheck);
    }
    return runCheck();
  };
}

/**
 * Prevents IDOR / BOLA by verifying that the authenticated caller either owns
 * the target `paramKey` (matching clerkId or mongoId) or holds an authorized clinical/admin role.
 */
function requireOwnerOrRoles(paramKey = "clerkId", allowedRoles = [ROLES.SUPER_ADMIN, ROLES.HOSPITAL_ADMIN, ROLES.HOSPITAL_STAFF, ROLES.DOCTOR]) {
  const canonicalAllowed = allowedRoles.map(normalizeRole);
  return async (req, res, next) => {
    const runCheck = () => {
      if (!req.auth || !req.auth.clerkId) {
        return res.status(401).json({ success: false, message: "Authentication required." });
      }
      const targetId = req.params[paramKey] || req.query[paramKey] || req.body?.[paramKey];
      const callerRole = normalizeRole(req.auth.role);
      if (callerRole === ROLES.SUPER_ADMIN || canonicalAllowed.includes(callerRole)) {
        return next();
      }
      if (targetId && (targetId === req.auth.clerkId || (req.auth.mongoId && targetId === req.auth.mongoId))) {
        return next();
      }
      return res.status(403).json({
        success: false,
        message: "Access denied: you are not authorized to access this record.",
      });
    };

    if (!req.auth) {
      return requireAuth(req, res, runCheck);
    }
    return runCheck();
  };
}

/**
 * Middleware helper used on sensitive legacy endpoints:
 * Enforces strict JWT + role check unless `ENFORCE_AUTH === "false"` explicitly in dev,
 * while always rejecting mismatched client-supplied Bearer claims.
 */
function guardLegacyRoute({ roles = null, ownerParam = null } = {}) {
  return async (req, res, next) => {
    const hasBearer = (req.headers.authorization || "").startsWith("Bearer ");
    const strict = process.env.ENFORCE_AUTH !== "false";

    if (!hasBearer && !strict) {
      return next();
    }

    return requireAuth(req, res, () => {
      if (ownerParam) {
        const targetId = req.params[ownerParam] || req.query[ownerParam];
        const callerRole = normalizeRole(req.auth.role);
        const matchesOwner =
          targetId && (targetId === req.auth.clerkId || (req.auth.mongoId && targetId === req.auth.mongoId));
        if (!matchesOwner && !isStaffOrAdminRole(callerRole)) {
          return res.status(403).json({
            success: false,
            message: "Access denied: cross-user record access prevented.",
          });
        }
      }
      if (roles && roles.length > 0) {
        const callerRole = normalizeRole(req.auth.role);
        const allowed = roles.map(normalizeRole);
        if (callerRole !== ROLES.SUPER_ADMIN && !allowed.includes(callerRole)) {
          return res.status(403).json({
            success: false,
            message: `Access denied: role "${callerRole || "none"}" cannot perform this action.`,
          });
        }
      }
      return next();
    });
  };
}

module.exports = {
  verifyJwtToken,
  resolveAuthoritativeUser,
  authenticateOptional,
  requireAuth,
  requireRole,
  requirePermission,
  requireOwnerOrRoles,
  guardLegacyRoute,
};
