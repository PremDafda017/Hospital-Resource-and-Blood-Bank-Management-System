import React, { useState } from "react";
import "./Register.css";
import { useSignUp } from "@clerk/clerk-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FaDroplet,
  FaEye,
  FaEyeSlash,
  FaUser,
  FaUserDoctor,
  FaUserNurse,
  FaHandHoldingMedical,
  FaUserShield,
  FaCheck,
  FaEnvelope,
  FaLock,
  FaArrowLeft,
  FaArrowRight,
  FaShieldHalved,
  FaTriangleExclamation,
  FaCircleCheck,
  FaCircleXmark,
  FaHeartPulse,
} from "react-icons/fa6";
import { useNavigate } from "react-router-dom";

const STEPS = ["Identity", "Role", "Security", "Confirm"];

const ROLES = [
  {
    value: "donor",
    label: "Donor",
    tag: "Donor Portal",
    accent: "#1769AA",
    icon: <FaHandHoldingMedical />,
    description: "Donate blood, book camps & track impact",
  },
  {
    value: "patient",
    label: "Patient",
    tag: "Care Access",
    accent: "#2563EB",
    icon: <FaUser />,
    description: "Request blood units & manage appointments",
  },
  {
    value: "hospital_staff",
    label: "Hospital Staff",
    tag: "Clinical Ops",
    accent: "#0D9488",
    icon: <FaUserNurse />,
    description: "Coordinate ward requisitions & stock",
  },
  {
    value: "blood_bank_staff",
    label: "Blood Bank Staff",
    tag: "Inventory Hub",
    accent: "#7C3AED",
    icon: <FaUserDoctor />,
    description: "Manage blood bags, screening & dispatch",
  },
  {
    value: "administrator",
    label: "Administrator",
    tag: "System Root",
    accent: "#D97706",
    icon: <FaUserShield />,
    description: "Oversee network analytics, users & compliance",
  },
];

function getPasswordStrength(password) {
  if (!password) return { label: "", score: 0, tips: [] };

  const tips = [];
  let score = 0;

  if (password.length < 8) {
    tips.push("Add more characters (minimum 8)");
  } else if (password.length >= 12) {
    score += 2;
  } else {
    score += 1;
  }

  if (!/[A-Z]/.test(password)) {
    tips.push("Add uppercase letters");
  } else {
    score += 1;
  }

  if (!/[a-z]/.test(password)) {
    tips.push("Add lowercase letters");
  } else {
    score += 1;
  }

  if (!/[0-9]/.test(password)) {
    tips.push("Add numbers");
  } else {
    score += 1;
  }

  if (!/[^A-Za-z0-9]/.test(password)) {
    tips.push("Add special characters (!@#$%)");
  } else {
    score += 1;
  }

  // Check for common patterns
  if (/^[a-zA-Z]+$/.test(password)) {
    tips.push("Avoid letters only");
  }
  if (/^[0-9]+$/.test(password)) {
    tips.push("Avoid numbers only");
  }
  if (/123|abc|qwerty|password|admin/i.test(password)) {
    tips.push("Avoid common patterns");
    score = Math.max(1, score - 2);
  }

  if (score >= 5) return { label: "Very Strong", score: 4, tips: [] };
  if (score >= 4) return { label: "Strong", score: 3, tips: [] };
  if (score >= 2) return { label: "Medium", score: 2, tips };
  return { label: "Weak", score: 1, tips };
}

function Register() {
  const { isLoaded, signUp } = useSignUp();
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    role: "",
    password: "",
    confirmPassword: "",
    terms: false,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showBreachWarning, setShowBreachWarning] = useState(false);

  const strength = getPasswordStrength(formData.password);

  const handleChange = (e) => {
    const { name, value, checked, type } = e.target;
    setFormData({
      ...formData,
      [name]: type === "checkbox" ? checked : value,
    });
  };

  const selectRole = (value) => {
    setFormData({ ...formData, role: value });
  };

  const validateStep = () => {
    setError("");
    if (step === 0) {
      if (!formData.fullName.trim() || !formData.email.trim()) {
        setError("Please fill in your name and email.");
        return false;
      }
    }
    if (step === 1) {
      if (!formData.role) {
        setError("Please select a role to continue.");
        return false;
      }
    }
    if (step === 2) {
      if (!formData.password || formData.password.length < 6) {
        setError("Password must be at least 6 characters.");
        return false;
      }
      if (formData.password !== formData.confirmPassword) {
        setError("Passwords do not match.");
        return false;
      }
    }
    return true;
  };

  const goNext = () => {
    if (!validateStep()) return;
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const goBack = () => {
    setError("");
    setStep((s) => Math.max(s - 1, 0));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!isLoaded || !signUp) {
      setError("Auth is still initializing. Please wait.");
      return;
    }

    if (!formData.terms) {
      setError("Please accept Terms & Conditions.");
      return;
    }

    setError("");
    setSuccess("");

    try {
      setLoading(true);

      await signUp.create({
        emailAddress: formData.email,
        password: formData.password,
        unsafeMetadata: {
          role: formData.role,
          fullName: formData.fullName,
        },
      });

      await signUp.prepareEmailAddressVerification({ strategy: "email_code" });

      localStorage.setItem("pendingEmail", formData.email);
      localStorage.setItem("pendingFullName", formData.fullName);
      localStorage.setItem("pendingRole", formData.role);
      localStorage.setItem("userRole", formData.role);

      setSuccess("Account created. Verification code sent.");

      setTimeout(() => {
        navigate("/verify-otp");
      }, 1100);
    } catch (err) {
      console.error("Registration error:", err);
      const errorMessage = err?.errors?.[0]?.message;

      // Handle password breach detection
      if (errorMessage?.includes("data breach") || errorMessage?.includes("found in an online data breach")) {
        setShowBreachWarning(true);
        setError("");
      } else if (errorMessage?.includes("email_address")) {
        if (errorMessage?.includes("already exists") || errorMessage?.includes("taken")) {
          setError("This email is already registered. Please login instead.");
        } else if (errorMessage?.includes("invalid")) {
          setError("Please enter a valid email address.");
        } else {
          setError(errorMessage || "Email registration failed.");
        }
      } else if (errorMessage?.includes("password")) {
        if (errorMessage?.includes("too short") || errorMessage?.includes("length")) {
          setError("Password must be at least 8 characters.");
        } else {
          setError(errorMessage || "Password is invalid.");
        }
      } else {
        setError(errorMessage || err?.message || "Registration failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const initials = (formData.fullName || "HR")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  const selectedRoleObj = ROLES.find((r) => r.value === formData.role);
  const progressPct = ((step + 1) / STEPS.length) * 100;

  return (
    <div className="auth-shell">
      {/* LEFT RAIL */}
      <div className="auth-rail">
        <div className="auth-rail-top">
          <button type="button" className="brand-mark" onClick={() => navigate("/")}>
            <span className="brand-icon">
              <FaDroplet />
            </span>
            <div className="brand-text-group">
              <span className="brand-name">HRBMS</span>
              <span className="brand-tag">HemoCare Grid</span>
            </div>
          </button>
          <span className="rail-status">
            <span className="pulse-dot" /> 5 Roles Supported
          </span>
        </div>

        <div className="auth-rail-mid">
          <div className="rail-eyebrow">
            <FaHeartPulse /> Rapid Onboarding
          </div>
          <h1 className="rail-heading">
            Built for the
            <br />
            <span className="rail-heading-accent">speed of an emergency.</span>
          </h1>
          <p className="rail-sub">
            Every account links into one live inventory — so a request at 3am
            finds the nearest compatible unit, instantly.
          </p>

          <ul className="rail-checklist">
            <li>
              <span className="rail-checklist-icon"><FaCheck /></span>
              Role-based access for every medical team
            </li>
            <li>
              <span className="rail-checklist-icon"><FaCheck /></span>
              Real-time blood stock across connected sites
            </li>
            <li>
              <span className="rail-checklist-icon"><FaCheck /></span>
              Appointment &amp; blood request tracking
            </li>
            <li>
              <span className="rail-checklist-icon"><FaCheck /></span>
              Audit-ready activity & transfusion history
            </li>
          </ul>

          <div className="rail-step-preview">
            <div className="rail-preview-head">
              <span>Registration Progress</span>
              <strong>Step {step + 1} of {STEPS.length} · {STEPS[step]}</strong>
            </div>
            <div className="rail-preview-bar">
              <div
                className="rail-preview-bar-fill"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="rail-preview-meta">
              <span>{formData.fullName.trim() || "New HRBMS Member"}</span>
              <span className="rail-preview-role-pill">
                {selectedRoleObj ? selectedRoleObj.label : "Role Pending"}
              </span>
            </div>
          </div>
        </div>

        <div className="register-rail-bottom">
          <span className="rail-bottom-note">1 unified clinical record</span>
          <span className="rail-bottom-note">OTP email verified</span>
        </div>
      </div>

      {/* RIGHT STAGE */}
      <div className="auth-stage">
        <div className="auth-stage-topbar register-stage-topbar">
          <button type="button" className="back-home-btn" onClick={() => navigate("/")}>
            <FaArrowLeft /> Back to Home
          </button>
          <span className="stage-secure-badge">
            <FaShieldHalved /> 4-Step Verification
          </span>
        </div>

        <motion.div
          className="auth-card register-card"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="auth-card-head">
            <div className="auth-card-pill">Account Setup</div>
            <h2>Create your account</h2>
            <p>Start managing healthcare resources across the HRBMS network.</p>
          </div>

          {/* Step progress */}
          <div className="step-track" role="list">
            {STEPS.map((label, i) => (
              <div
                key={label}
                role="listitem"
                className={`step-node ${i < step ? "done" : ""} ${i === step ? "active" : ""}`}
              >
                <span className="step-dot">{i < step ? <FaCheck /> : i + 1}</span>
                <span className="step-label">{label}</span>
              </div>
            ))}
          </div>

          <AnimatePresence>
            {error && (
              <motion.div
                className="auth-alert"
                role="alert"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
              >
                <FaTriangleExclamation className="auth-alert-icon" />
                <span>{error}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {success && (
            <div className="auth-alert success">
              <FaCircleCheck className="auth-alert-icon" />
              <span>{success}</span>
            </div>
          )}

          {showBreachWarning && (
            <div className="breach-alert" role="alert">
              <div className="breach-alert-inner">
                <FaTriangleExclamation className="breach-alert-icon" />
                <div>
                  <h4>Password Security Alert</h4>
                  <p>
                    This password has been found in online data breaches. For your account safety, please choose a different, more secure password.
                  </p>
                  <ul>
                    <li>Use at least 12 characters</li>
                    <li>Mix letters, numbers, and symbols</li>
                    <li>Avoid common words or patterns</li>
                    <li>Use a unique password for each account</li>
                  </ul>
                  <button
                    type="button"
                    className="breach-dismiss-btn"
                    onClick={() => setShowBreachWarning(false)}
                  >
                    I'll use a different password
                  </button>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <AnimatePresence mode="wait">
              {step === 0 && (
                <motion.div
                  key="step-0"
                  className="step-panel"
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.22 }}
                >
                  <div className="field">
                    <label htmlFor="fullName">Full name</label>
                    <div className="input-icon-wrap">
                      <FaUser className="input-leading-icon" />
                      <input
                        id="fullName"
                        type="text"
                        name="fullName"
                        className="has-leading-icon"
                        placeholder="e.g. Aanya Mehta"
                        value={formData.fullName}
                        onChange={handleChange}
                      />
                    </div>
                  </div>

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
                      />
                    </div>
                    <p className="field-helper">
                      A 6-digit verification code will be sent to this address.
                    </p>
                  </div>
                </motion.div>
              )}

              {step === 1 && (
                <motion.div
                  key="step-1"
                  className="step-panel"
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.22 }}
                >
                  <div className="step-panel-label">
                    <span>Select your workspace role</span>
                    <span className="step-panel-sub">Determines console permissions</span>
                  </div>
                  <div className="role-grid">
                    {ROLES.map((r) => (
                      <button
                        type="button"
                        key={r.value}
                        style={{ "--role-accent": r.accent }}
                        className={`role-card ${formData.role === r.value ? "selected" : ""}`}
                        onClick={() => selectRole(r.value)}
                      >
                        <div className="role-card-content">
                          <div className="role-icon-wrapper">
                            <span className="role-icon">{r.icon}</span>
                            {formData.role === r.value && (
                              <span className="role-checkmark">
                                <FaCheck />
                              </span>
                            )}
                          </div>
                          <div className="role-info">
                            <div className="role-header-row">
                              <span className="role-label">{r.label}</span>
                              <span className="role-badge-tag">{r.tag}</span>
                            </div>
                            <span className="role-description">{r.description}</span>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}

              {step === 2 && (
                <motion.div
                  key="step-2"
                  className="step-panel"
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.22 }}
                >
                  <div className="field">
                    <label htmlFor="password">Password</label>
                    <div className="field-with-action input-icon-wrap">
                      <FaLock className="input-leading-icon" />
                      <input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        name="password"
                        className="has-leading-icon has-trailing-action"
                        placeholder="Create a strong password"
                        value={formData.password}
                        onChange={handleChange}
                      />
                      <button
                        type="button"
                        className="field-action"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <FaEyeSlash /> : <FaEye />}
                      </button>
                    </div>
                    {formData.password && (
                      <div className="strength-meter-wrap">
                        <div className="strength-segments">
                          {[1, 2, 3, 4].map((seg) => (
                            <span
                              key={seg}
                              className={`strength-seg ${
                                strength.score >= seg ? `active s${strength.score}` : ""
                              }`}
                            />
                          ))}
                        </div>
                        <div className="strength-meta-row">
                          <span className="strength-caption">Password strength</span>
                          <span className={`strength-text s${strength.score}`}>
                            {strength.label}
                          </span>
                        </div>
                        {strength.tips.length > 0 && (
                          <div className="password-tips-box">
                            <strong>To strengthen your password:</strong>
                            <ul>
                              {strength.tips.map((tip, i) => (
                                <li key={i}>{tip}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="field">
                    <label htmlFor="confirmPassword">Confirm password</label>
                    <div className="field-with-action input-icon-wrap">
                      <FaShieldHalved className="input-leading-icon" />
                      <input
                        id="confirmPassword"
                        type={showConfirm ? "text" : "password"}
                        name="confirmPassword"
                        className="has-leading-icon has-trailing-action"
                        placeholder="Re-enter password"
                        value={formData.confirmPassword}
                        onChange={handleChange}
                      />
                      <button
                        type="button"
                        className="field-action"
                        onClick={() => setShowConfirm(!showConfirm)}
                        aria-label={showConfirm ? "Hide password" : "Show password"}
                      >
                        {showConfirm ? <FaEyeSlash /> : <FaEye />}
                      </button>
                    </div>
                    {formData.confirmPassword && (
                      <div
                        className={`match-indicator ${
                          formData.password === formData.confirmPassword
                            ? "is-match"
                            : "is-mismatch"
                        }`}
                      >
                        {formData.password === formData.confirmPassword ? (
                          <>
                            <FaCircleCheck /> Passwords match
                          </>
                        ) : (
                          <>
                            <FaCircleXmark /> Passwords do not match
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </motion.div>
              )}

              {step === 3 && (
                <motion.div
                  key="step-3"
                  className="step-panel"
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.22 }}
                >
                  <div className="review-credential-card">
                    <div className="credential-card-top">
                      <div className="credential-avatar">{initials || "HR"}</div>
                      <div className="credential-identity">
                        <strong>{formData.fullName || "HRBMS User"}</strong>
                        <span>HRBMS Access Credential</span>
                      </div>
                      <span className="credential-role-chip">
                        {formData.role.replace(/_/g, " ") || "—"}
                      </span>
                    </div>

                    <div className="review-row">
                      <span>Email address</span>
                      <strong>{formData.email || "—"}</strong>
                    </div>
                    <div className="review-row">
                      <span>Workspace Role</span>
                      <strong style={{ textTransform: "capitalize" }}>
                        {formData.role.replace(/_/g, " ") || "—"}
                      </strong>
                    </div>
                    <div className="review-row">
                      <span>Verification</span>
                      <strong>6-Digit Email OTP</strong>
                    </div>
                  </div>

                  <label className="terms-card">
                    <input
                      type="checkbox"
                      name="terms"
                      checked={formData.terms}
                      onChange={handleChange}
                    />
                    <span>
                      I accept the <strong>Terms & Conditions</strong> and <strong>Privacy Policy</strong> for handling clinical network data.
                    </span>
                  </label>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="step-actions">
              {step > 0 && (
                <button type="button" className="btn-ghost" onClick={goBack}>
                  <FaArrowLeft /> Back
                </button>
              )}

              {step < STEPS.length - 1 ? (
                <button type="button" className="btn-primary" onClick={goNext}>
                  <span>Continue</span>
                  <FaArrowRight />
                </button>
              ) : (
                <button className="btn-primary" disabled={loading}>
                  {loading ? (
                    <span className="btn-spinner" />
                  ) : (
                    <>
                      <span>Create account</span>
                      <FaCheck />
                    </>
                  )}
                </button>
              )}
            </div>
          </form>

          <div className="auth-card-foot">
            Already have an account?
            <button type="button" className="link-accent" onClick={() => navigate("/login")}>
              Sign in
            </button>
          </div>
        </motion.div>

        <div className="auth-trust-note">
          <FaShieldHalved /> Encrypted Onboarding · Clerk Verification
        </div>
      </div>
    </div>
  );
}

export default Register;
