import React, { useState, useEffect, useRef } from "react";
import "./VerifyOTP.css";
import { useSignUp, useSignIn } from "@clerk/clerk-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FaShieldHalved,
  FaCircleCheck,
  FaDroplet,
  FaEnvelope,
  FaArrowLeft,
  FaArrowRight,
  FaCircleInfo,
  FaTriangleExclamation,
  FaRotateRight,
  FaClock,
} from "react-icons/fa6";
import { useNavigate } from "react-router-dom";
import {
  roleToDashboardPath,
  persistAuthSession,
} from "../../utils/authUtils";

const API_LOCAL = "http://127.0.0.1:5000";
const API_REMOTE = "https://hospital-resource-and-blood-bank.onrender.com";

function VerifyOTP() {
  const { isLoaded: signUpLoaded, signUp } = useSignUp();
  const { isLoaded: signInLoaded, setActive } = useSignIn();
  const navigate = useNavigate();

  const [code, setCode] = useState(["", "", "", "", "", ""]);
  const [error, setError] = useState("");
  const [infoNotice, setInfoNotice] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [timer, setTimer] = useState(60);

  const inputs = useRef([]);
  const pendingEmail = localStorage.getItem("pendingEmail") || "";
  const pendingFullName = localStorage.getItem("pendingFullName") || "HRBMS Member";
  const pendingRole =
    localStorage.getItem("pendingRole") ||
    localStorage.getItem("userRole") ||
    "patient";

  useEffect(() => {
    if (timer <= 0) return;
    const interval = setInterval(() => {
      setTimer((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [timer]);

  const handleChange = (value, index) => {
    if (!/^\d?$/.test(value)) return;

    const newCode = [...code];
    newCode[index] = value;
    setCode(newCode);

    if (value && index < 5 && inputs.current[index + 1]) {
      inputs.current[index + 1].focus();
    }
  };

  const handleBackspace = (e, index) => {
    if (e.key === "Backspace" && !code[index] && index > 0 && inputs.current[index - 1]) {
      inputs.current[index - 1].focus();
    } else if (e.key === "ArrowLeft" && index > 0 && inputs.current[index - 1]) {
      inputs.current[index - 1].focus();
    } else if (e.key === "ArrowRight" && index < 5 && inputs.current[index + 1]) {
      inputs.current[index + 1].focus();
    } else if (e.key === "Enter" && code.join("").length === 6 && !loading) {
      verifyOTP();
    }
  };

  const handlePaste = (e) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    e.preventDefault();

    const newCode = ["", "", "", "", "", ""];
    pasted.split("").forEach((digit, i) => {
      newCode[i] = digit;
    });
    setCode(newCode);

    const nextIndex = Math.min(pasted.length, 5);
    inputs.current[nextIndex]?.focus();
  };

  const clearDigits = () => {
    setCode(["", "", "", "", "", ""]);
    inputs.current[0]?.focus();
  };

  // Helper to save user profile to MongoDB / local fallback DB
  const saveProfileToDatabase = async ({ clerkId, fullName, email, role }) => {
    const payload = JSON.stringify({ clerkId, fullName, email, role });
    const headers = { "Content-Type": "application/json" };

    const isLocal = typeof window !== "undefined" && ["localhost", "127.0.0.1"].includes(window.location.hostname);
    const endpoints = isLocal
      ? [`${API_LOCAL}/api/users/create-profile`, `${API_REMOTE}/api/users/create-profile`]
      : [`${API_REMOTE}/api/users/create-profile`];

    for (const url of endpoints) {
      try {
        const res = await fetch(url, { method: "POST", headers, body: payload });
        if (res.ok) {
          console.log(`[HRBMS] Profile successfully synced to backend: ${url}`);
          return true;
        }
      } catch (err) {
        console.warn(`[HRBMS] Could not reach ${url}:`, err.message);
      }
    }
    return false;
  };

  // Complete account activation and establish authenticated session ONLY after verification
  const completeActivation = async (clerkId, sessionId) => {
    if (!clerkId || !sessionId) {
      setError("Authentication failed: Missing verification session.");
      return;
    }

    const email = pendingEmail || signUp?.emailAddress || "";
    const fullName = pendingFullName || "HRBMS Member";
    const role = (pendingRole || "patient").toLowerCase().trim();

    try {
      await saveProfileToDatabase({
        clerkId,
        fullName,
        email,
        role,
      });
    } catch (e) {
      console.warn("DB profile sync fallback:", e);
    }

    // Persist verified session in localStorage
    persistAuthSession({
      clerkId,
      fullName,
      email,
      role,
    });

    // Clean up temporary registration markers
    localStorage.removeItem("pendingEmail");
    localStorage.removeItem("pendingFullName");
    localStorage.removeItem("pendingRole");
    localStorage.removeItem("quotaExceeded");

    if (setActive && typeof setActive === "function") {
      try {
        await setActive({ session: sessionId });
      } catch (err) {
        console.warn("setActive error:", err);
      }
    }

    setSuccess(true);
    setError("");
    setInfoNotice("");

    setTimeout(() => {
      navigate(roleToDashboardPath(role));
    }, 1200);
  };

  const verifyOTP = async () => {
    const otp = code.join("").trim();

    if (!signUpLoaded || !signUp) {
      setError("Authentication service is initializing. Please wait.");
      return;
    }

    if (otp.length !== 6) {
      setError("Please enter the complete 6-digit verification code.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const completeSignUp = await signUp.attemptEmailAddressVerification({
        code: otp,
      });

      const createdSessionId = completeSignUp?.createdSessionId;

      if (completeSignUp?.status === "complete" && createdSessionId) {
        const clerkId = completeSignUp.createdUserId;
        await completeActivation(clerkId, createdSessionId);
      } else {
        setError("Verification could not be completed. Please enter a valid code.");
      }
    } catch (err) {
      console.warn("Clerk OTP verification exception:", err);
      const rawMsg = err?.errors?.[0]?.message || err?.message || "";
      setError(rawMsg || "Invalid verification code. Please check your email and try again.");
    } finally {
      setLoading(false);
    }
  };

  const resendOTP = async () => {
    if (!signUpLoaded || !signUp) {
      setError("Auth is still initializing. Please wait.");
      return;
    }

    try {
      setLoading(true);
      await signUp.prepareEmailAddressVerification({
        strategy: "email_code",
      });
      setTimer(60);
      setError("");
      setInfoNotice("A new 6-digit code has been sent to your email.");
    } catch (err) {
      const rawMsg = err?.errors?.[0]?.message || err?.message || "";
      setError("Failed to resend code: " + (rawMsg || "Please try again later."));
    } finally {
      setLoading(false);
    }
  };

  const maskedEmail = pendingEmail
    ? pendingEmail.replace(/(.{2}).+(@.+)/, "$1••••$2")
    : "your registered email";

  const filledCount = code.filter(Boolean).length;

  return (
    <div className="verify-shell">
      <div className="verify-bg-grid" aria-hidden="true" />

      {/* Top Navigation */}
      <div className="verify-topbar">
        <button type="button" className="verify-brand-btn" onClick={() => navigate("/")}>
          <span className="verify-brand-icon">
            <FaDroplet />
          </span>
          <span>HRBMS</span>
        </button>

        {!success && (
          <button type="button" className="verify-nav-link" onClick={() => navigate("/register")}>
            <FaArrowLeft /> Back to Register
          </button>
        )}
      </div>

      {/* Clerk bot-protection / Smart CAPTCHA container */}
      <div id="clerk-captcha" />

      <motion.div
        className="verify-card"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className={`verify-icon-ring ${success ? "is-success" : ""}`}>
          <div className="verify-icon-pulse" />
          {success ? <FaCircleCheck /> : <FaShieldHalved />}
        </div>

        <div className="verify-step-pill">
          {success ? "Identity Verified" : "2-Step Email Verification"}
        </div>

        <h1>{success ? "Account Activated!" : "Verify your email"}</h1>

        <p>
          {success ? (
            "Your identity has been confirmed. Preparing your role workspace…"
          ) : (
            <>
              Enter the 6-digit security code dispatched to
              <br />
              <span className="verify-email-pill">
                <FaEnvelope /> {maskedEmail}
              </span>
            </>
          )}
        </p>

        <AnimatePresence>
          {infoNotice && (
            <motion.div
              className="verify-info"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
            >
              <FaCircleInfo style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{infoNotice}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {error && (
            <motion.div
              className="verify-error"
              role="alert"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
            >
              <FaTriangleExclamation style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {success ? (
          <div className="success-text">
            <span className="success-bar" />
            Redirecting to your dashboard…
          </div>
        ) : (
          <>
            <div className="otp-section-meta">
              <span>{filledCount} of 6 digits entered</span>
              {filledCount > 0 && (
                <button type="button" className="otp-clear-btn" onClick={clearDigits}>
                  Clear code
                </button>
              )}
            </div>

            <div className="otp-box" onPaste={handlePaste}>
              {code.map((digit, index) => (
                <React.Fragment key={index}>
                  {index === 3 && <span className="otp-separator" aria-hidden="true" />}
                  <input
                    ref={(el) => (inputs.current[index] = el)}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength="1"
                    autoFocus={index === 0}
                    className={digit ? "is-filled" : ""}
                    value={digit}
                    onChange={(e) => handleChange(e.target.value.replace(/\D/g, ""), index)}
                    onKeyDown={(e) => handleBackspace(e, index)}
                    aria-label={`Digit ${index + 1} of 6`}
                  />
                </React.Fragment>
              ))}
            </div>

            <button
              className="verify-btn"
              onClick={verifyOTP}
              disabled={loading}
            >
              {loading ? (
                <span className="btn-spinner" />
              ) : (
                <>
                  <span>Verify & Continue</span>
                  <FaArrowRight />
                </>
              )}
            </button>

            <div className="resend-area">
              {timer > 0 ? (
                <span className="resend-timer-pill">
                  <FaClock /> Resend code available in <strong>{timer}s</strong>
                </span>
              ) : (
                <button className="resend-btn" onClick={resendOTP} disabled={loading}>
                  <FaRotateRight /> Resend verification code
                </button>
              )}
            </div>

            <div className="verify-alt-links">
              <span>Already verified?</span>
              <button type="button" className="verify-alt-btn" onClick={() => navigate("/login")}>
                Sign in instead
              </button>
            </div>
          </>
        )}

        <div className="verify-footer-mark">
          <FaDroplet /> HRBMS Secure Verification · Role-Routed Access
        </div>
      </motion.div>
    </div>
  );
}

export default VerifyOTP;
