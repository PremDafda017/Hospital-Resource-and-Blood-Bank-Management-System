/**
 * HemoCare 2.0 Security Middleware
 * Configures Helmet security headers, restrictive CORS, rate limiting,
 * HTTP compression, and recursive NoSQL injection/prototype pollution sanitization.
 */

const helmet = require("helmet");
const cors = require("cors");
const { rateLimit } = require("express-rate-limit");
const compression = require("compression");

const DEFAULT_DEV_ORIGINS = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:3001",
  "http://127.0.0.1:3001",
  "http://localhost:5000",
  "http://127.0.0.1:5000",
  "https://hospital-resource-and-blood-bank-ma-ivory.vercel.app",
  "https://hospital-resource-and-blood-bank.onrender.com",
];

function getAllowedOrigins() {
  const envOrigins = (process.env.ALLOWED_ORIGINS || process.env.FRONTEND_URL || "")
    .split(",")
    .map((o) => o.trim().replace(/\/$/, ""))
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_DEV_ORIGINS, ...envOrigins]));
}

function isLocalNetworkOrigin(origin = "") {
  return /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(:\d+)?$/i.test(
    origin
  );
}

function buildCorsOptions() {
  const allowed = getAllowedOrigins();
  const isProd = process.env.NODE_ENV === "production";
  const hasLocalConfiguredFrontend = allowed.some((o) => isLocalNetworkOrigin(o));

  return {
    origin(origin, callback) {
      // Allow server-to-server / Postman / curl / test runner calls with no Origin header
      if (!origin) return callback(null, true);
      const cleanOrigin = origin.replace(/\/$/, "");
      if (allowed.includes(cleanOrigin)) return callback(null, true);
      // Allow Vercel deployment and preview subdomains for this project
      if (/^https:\/\/(hospital-resource-and-blood-bank|hospital-bloodbank).*\.vercel\.app$/i.test(cleanOrigin)) {
        return callback(null, true);
      }
      // Allow localhost / LAN dev origins when in dev or when FRONTEND_URL points locally
      if ((!isProd || hasLocalConfiguredFrontend) && isLocalNetworkOrigin(cleanOrigin)) {
        return callback(null, true);
      }
      console.warn(`[CORS] Rejected disallowed origin: ${cleanOrigin}`);
      return callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Idempotency-Key"],
  };
}

/**
 * Recursively strips MongoDB operator keys (`$gt`, `$ne`, etc.) and prototype
 * pollution vectors (`__proto__`, `constructor`, `prototype`) from objects.
 */
function sanitizeValue(input, depth = 0) {
  if (depth > 12 || input === null || typeof input !== "object") {
    return input;
  }
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeValue(item, depth + 1));
  }
  const cleanObj = {};
  for (const [rawKey, val] of Object.entries(input)) {
    if (
      rawKey.startsWith("$") ||
      rawKey.includes("\0") ||
      rawKey === "__proto__" ||
      rawKey === "constructor" ||
      rawKey === "prototype"
    ) {
      continue;
    }
    cleanObj[rawKey] = sanitizeValue(val, depth + 1);
  }
  return cleanObj;
}

function sanitizeMiddleware(req, _res, next) {
  if (req.body && typeof req.body === "object") {
    req.body = sanitizeValue(req.body);
  }
  if (req.query && typeof req.query === "object") {
    req.query = sanitizeValue(req.query);
  }
  if (req.params && typeof req.params === "object") {
    req.params = sanitizeValue(req.params);
  }
  next();
}

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX || "1000", 10),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many requests from this client. Please retry shortly." },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: parseInt(process.env.AUTH_RATE_LIMIT_MAX || "60", 10),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many authentication attempts. Please wait and retry." },
});

const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Payment rate limit reached. Please retry shortly." },
});

function applySecurityMiddleware(app) {
  app.set("trust proxy", 1);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
      contentSecurityPolicy: false,
    })
  );
  app.use(compression());
  app.use(cors(buildCorsOptions()));
  app.use(sanitizeMiddleware);
  app.use("/api/", apiLimiter);
}

module.exports = {
  applySecurityMiddleware,
  buildCorsOptions,
  getAllowedOrigins,
  sanitizeValue,
  sanitizeMiddleware,
  apiLimiter,
  authLimiter,
  paymentLimiter,
};
