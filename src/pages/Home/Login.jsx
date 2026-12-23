import React, { useState } from "react";
import "./Login.css";
import { useSignIn, useUser } from "@clerk/clerk-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FaEye,
  FaEyeSlash,
  FaDroplet,
  FaShieldHalved,
  FaChartLine,
  FaHospital,
  FaEnvelope,
  FaLock,
  FaArrowRight,
  FaArrowLeft,
  FaTriangleExclamation,
  FaHeartPulse,
  FaCircleInfo,
} from "react-icons/fa6";
import { useNavigate } from "react-router-dom";
import {
  roleToDashboardPath,
  persistAuthSession,
  resolveUserRole,
} from "../../utils/authUtils";

function ClinicalRailShowcase() {
  return (
    <div className="rail-clinical-figure">
      <div className="clinical-heart" aria-hidden="true">
        <svg viewBox="0 0 480 300" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
          <path id="login-trace" pathLength="100" d="M0 156H39q9-16 18 0h14l6 12 9-63 10 86 8-35h13q14-27 28 0h189q9-16 18 0h14l6 12 9-63 10 86 8-35h13q14-27 28 0h40"/>
          <use href="#login-trace" className="clinical-sweep" />
        </svg>
        <div className="clinical-organ">
          <img src="/images/clinical-heart.png" alt="" />
          <img className="clinical-ventricles" src="/images/clinical-heart.png" alt="" />
        </div>
      </div>
      <div className="rail-clinical-caption">
        <div>
          <strong>Unified Clinical Access</strong>
          <div>Role-verified routing across 5 portals</div>
        </div>
      </div>
    </div>
  );
}

export default function Login() {
  const { isLoaded, signIn, setActive } = useSignIn();
  const { user } = useUser();
  const navigate = useNavigate();

  const [showPassword, setShowPassword]     = useState(false);
  const [showForgotHint, setShowForgotHint] = useState(false);
  const [formData, setFormData]  = useState({ email: "", password: "", remember: false });
  const [loading, setLoading]    = useState(false);
  const [error, setError]        = useState("");

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const email    = formData.email.trim();
    const password = formData.password;

    if (!email || !password) {
      setError("Please enter both email and password.");
      return;
    }

    if (!isLoaded) {
      setError("Auth is still initializing. Please wait a moment.");
      return;
    }

    setLoading(true);
    setError("");

    // ── 1. Try Clerk sign-in ──────────────────────────────────────────────
    try {
      const result = await signIn.create({ identifier: email, password });

      if (result.status === "complete") {
        await setActive({ session: result.createdSessionId });

        // Retrieve actual Clerk user ID immediately upon session activation
        let clerkId = window.Clerk?.user?.id || window.Clerk?.session?.user?.id;
        if (!clerkId && window.Clerk?.client?.sessions) {
          const session = window.Clerk.client.sessions.find((s) => s.id === result.createdSessionId);
          clerkId = session?.user?.id;
        }
        if (!clerkId) {
          clerkId = user?.id;
        }

        // Fetch user's actual saved role from database (database is single source of truth)
        const { role: resolvedRole, profile: profileData } = await resolveUserRole({
          clerkId,
          email,
          clerkUser: window.Clerk?.user || user,
        });

        // Determine definitive role - NEVER default to "donor"
        const finalRole = resolvedRole || "patient";
        const fullName =
          profileData?.fullName ||
          window.Clerk?.user?.fullName ||
          user?.fullName ||
          "";

        persistAuthSession({
          clerkId: clerkId || profileData?.clerkId,
          fullName,
          email,
          role: finalRole,
        });

        navigate(roleToDashboardPath(finalRole));
        return;
      }

      if (result.status === "needs_first_factor" || result.status === "needs_second_factor") {
        setError("Additional verification is required. Please check your email.");
      } else {
        setError("Sign-in could not be completed. Please try again.");
      }
    } catch (clerkErr) {
      console.warn("Clerk sign-in failed:", clerkErr);

      const rawMsg = clerkErr?.errors?.[0]?.message || clerkErr?.message || "";
      const code   = clerkErr?.errors?.[0]?.code    || "";

      // ── 2. Fallback: DB session when Clerk quota / network fails ──────
      const isQuotaOrNetworkError =
        clerkErr?.status === 403 ||
        rawMsg.toLowerCase().includes("quota") ||
        rawMsg.toLowerCase().includes("exceeded") ||
        rawMsg.toLowerCase().includes("network");

      if (isQuotaOrNetworkError) {
        const { role: resolvedRole, profile: profileData } = await resolveUserRole({
          clerkId: null,
          email,
          clerkUser: null,
        });

        if (profileData || resolvedRole) {
          const role = resolvedRole || profileData?.role || "patient";
          persistAuthSession({
            clerkId: profileData?.clerkId || "usr_local_" + Date.now().toString(36),
            fullName: profileData?.fullName || "HRBMS User",
            email: profileData?.email || email,
            role,
          });
          navigate(roleToDashboardPath(role));
          return;
        }
        setError("Service is temporarily at capacity. Please try again shortly.");
        setLoading(false);
        return;
      }

      // ── 3. Human-readable Clerk error messages ────────────────────────
      if (code === "form_password_incorrect" || rawMsg.toLowerCase().includes("password")) {
        setError("Incorrect password. Please try again.");
      } else if (
        code === "form_identifier_not_found" ||
        rawMsg.toLowerCase().includes("identifier") ||
        rawMsg.toLowerCase().includes("not found")
      ) {
        setError("No account found for this email. Please register first.");
      } else if (rawMsg.toLowerCase().includes("locked")) {
        setError("Your account has been locked after too many failed attempts. Please contact support.");
      } else {
        setError(rawMsg || "Sign-in failed. Please check your credentials and try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      {/* ── LEFT RAIL ── */}
      <div className="auth-rail">
        <div className="auth-rail-top">
          <button type="button" className="brand-mark" onClick={() => navigate("/")}>
            <span className="brand-icon"><FaDroplet /></span>
            <div className="brand-text-group">
              <span className="brand-name">HRBMS</span>
              <span className="brand-tag">HemoCare Grid</span>
            </div>
          </button>
          <span className="rail-status">
            <span className="pulse-dot" /> Network Online
          </span>
        </div>

        <div className="auth-rail-mid">
          <div className="rail-eyebrow">
            <FaHeartPulse /> Clinical Resource Network
          </div>
          <h1 className="rail-heading">
            One platform.<br />
            <span className="rail-heading-accent">Every blood drop tracked.</span>
          </h1>
          <p className="rail-sub">
            Coordinate hospitals, blood banks, and donor networks in real time — from intake to transfusion.
          </p>
          <ClinicalRailShowcase />
        </div>

        <div className="auth-rail-bottom">
          <div className="rail-metric">
            <span className="rail-metric-icon"><FaShieldHalved /></span>
            <div>
              <strong>Role-Based</strong>
              <span>Verified access</span>
            </div>
          </div>
          <div className="rail-metric">
            <span className="rail-metric-icon"><FaChartLine /></span>
            <div>
              <strong>Live Tracking</strong>
              <span>Request updates</span>
            </div>
          </div>
          <div className="rail-metric">
            <span className="rail-metric-icon"><FaHospital /></span>
            <div>
              <strong>Multi-Role</strong>
              <span>5 clinical portals</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── RIGHT STAGE ── */}
      <div className="auth-stage">
        <div className="auth-stage-topbar">
          <button type="button" className="back-home-btn" onClick={() => navigate("/")}>
            <FaArrowLeft /> Back to Home
          </button>
          <span className="stage-secure-badge">
            <FaShieldHalved /> TLS Encrypted
          </span>
        </div>

        <motion.div
          className="auth-card"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="auth-card-head">
            <div className="auth-card-pill">Operations Console</div>
            <h2>Welcome back</h2>
            <p>Sign in with your registered credentials to access your role workspace.</p>
          </div>

          <AnimatePresence>
            {error && (
              <motion.div
                className="auth-alert"
                role="alert"
                initial={{ opacity: 0, y: -6, height: 0 }}
                animate={{ opacity: 1, y: 0, height: "auto" }}
                exit={{ opacity: 0, y: -6, height: 0 }}
                transition={{ duration: 0.2 }}
              >
                <FaTriangleExclamation className="auth-alert-icon" />
                <span>{error}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSubmit} noValidate>
            {/* Required for Clerk bot-protection / Smart CAPTCHA */}
            <div id="clerk-captcha" />

            <div className="field">
              <label htmlFor="email">Email address</label>
              <div className="input-icon-wrap">
                <FaEnvelope className="input-leading-icon" />
                <input
                  id="email"
                  type="email"
                  name="email"
                  className="has-leading-icon"
                  placeholder="you@hospital.org"
                  value={formData.email}
                  onChange={handleChange}
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="password">Password</label>
              <div className="field-with-action input-icon-wrap">
                <FaLock className="input-leading-icon" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  className="has-leading-icon has-trailing-action"
                  placeholder="Enter your password"
                  value={formData.password}
                  onChange={handleChange}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="field-action"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <FaEyeSlash /> : <FaEye />}
                </button>
              </div>
            </div>

            <div className="field-row">
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  name="remember"
                  checked={formData.remember}
                  onChange={handleChange}
                />
                <span>Keep me signed in</span>
              </label>
              <button
                type="button"
                className="link-muted"
                onClick={() => setShowForgotHint((v) => !v)}
              >
                Forgot password?
              </button>
            </div>

            <AnimatePresence>
              {showForgotHint && (
                <motion.div
                  className="forgot-hint-box"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                >
                  <FaCircleInfo style={{ marginRight: 6, color: "#2563EB", verticalAlign: "-2px" }} />
                  Password recovery is managed through your HRBMS administrator or verified email support desk.
                </motion.div>
              )}
            </AnimatePresence>

            <button className="btn-primary" disabled={loading || !isLoaded}>
              {loading ? (
                <span className="btn-spinner" />
              ) : (
                <>
                  <span>Sign in to console</span>
                  <FaArrowRight />
                </>
              )}
            </button>
          </form>

          <div className="auth-card-foot">
            New to HRBMS?{" "}
            <button type="button" className="link-accent" onClick={() => navigate("/register")}>
              Create an account
            </button>
          </div>
        </motion.div>

        <div className="auth-trust-note">
          <FaShieldHalved /> Protected by Clerk Identity & Role-Verified Routing
        </div>
      </div>
    </div>
  );
}
