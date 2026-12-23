import React, { useState } from "react";
import { SignOutButton } from "@clerk/clerk-react";
import { useNavigate } from "react-router-dom";
import {
  FaBars,
  FaRightFromBracket,
  FaChartLine,
  FaCommentDots,
  FaHeartPulse,
  FaFileMedical,
  FaCalendarDays,
  FaLifeRing,
  FaMapLocationDot,
  FaBell,
  FaUser,
  FaDroplet,
  FaXmark,
} from "react-icons/fa6";
import NotificationBell from "../../components/NotificationBell";
import "./PatientPortal.css";

const NAV_ITEMS = [
  { key: "patient-dashboard", icon: <FaChartLine />, label: "Dashboard", path: "/patient-dashboard" },
  { key: "appointments", icon: <FaCalendarDays />, label: "Appointments", path: "/appointments" },
  { key: "blood-requests", icon: <FaHeartPulse />, label: "My Blood Requests", path: "/blood-requests" },
  { key: "my-appointments", icon: <FaCalendarDays />, label: "My Appointments", path: "/my-appointments" },
  { key: "blood-banks", icon: <FaMapLocationDot />, label: "Nearby Blood Banks", path: "/nearby-blood-banks" },
  { key: "messages", icon: <FaCommentDots />, label: "Secure Messaging", path: "/messages" },
  { key: "notifications", icon: <FaBell />, label: "Notifications", path: "/notifications" },
  { key: "my-reports", icon: <FaFileMedical />, label: "My Reports", path: "/my-reports" },
  { key: "support", icon: <FaLifeRing />, label: "Help & Support", path: "/support" },
  { key: "profile", icon: <FaUser />, label: "My Profile", path: "/profile" },
];

export function PatientLoader({ message = "Loading patient portal..." }) {
  return (
    <div className="pt-loader-screen">
      <div className="pt-spinner" />
      <p style={{ color: "#64748B", fontSize: "0.92rem", fontWeight: 500, margin: 0 }}>
        {message}
      </p>
    </div>
  );
}

export default function PatientLayout({
  active,
  title,
  subtitle,
  headerActions = null,
  showBell = true,
  children,
}) {
  const navigate = useNavigate();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="pt-shell">
      {mobileMenuOpen && (
        <div
          className="pt-mobile-overlay"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`pt-sidebar ${sidebarCollapsed ? "is-collapsed" : ""} ${
          mobileMenuOpen ? "is-mobile-open" : ""
        }`}
      >
        <div className="pt-sidebar-head">
          <button
            type="button"
            className="pt-brand"
            onClick={() => {
              navigate("/patient-dashboard");
              setMobileMenuOpen(false);
            }}
          >
            <span className="pt-brand-icon">
              <FaDroplet />
            </span>
            {!sidebarCollapsed && (
              <div className="pt-brand-text">
                <span className="pt-brand-title">HemoCare</span>
                <span className="pt-brand-sub">Patient Portal</span>
              </div>
            )}
          </button>

          <button
            type="button"
            className="pt-collapse-btn"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <FaBars />
          </button>

          {mobileMenuOpen && (
            <button
              type="button"
              className="pt-collapse-btn"
              style={{ display: "grid" }}
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
            >
              <FaXmark />
            </button>
          )}
        </div>

        {!sidebarCollapsed && <div className="pt-nav-section-label">Care Navigation</div>}

        <nav className="pt-nav">
          {NAV_ITEMS.map((item) => {
            const isActive = active === item.key;
            return (
              <button
                key={item.key}
                type="button"
                title={sidebarCollapsed ? item.label : undefined}
                className={`pt-nav-item ${isActive ? "is-active" : ""}`}
                onClick={() => {
                  navigate(item.path);
                  setMobileMenuOpen(false);
                }}
              >
                <span className="pt-nav-icon">{item.icon}</span>
                {!sidebarCollapsed && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="pt-sidebar-foot">
          <SignOutButton>
            <button type="button" className="pt-logout-btn" title="Sign Out">
              <span className="pt-nav-icon">
                <FaRightFromBracket />
              </span>
              {!sidebarCollapsed && <span>Sign Out</span>}
            </button>
          </SignOutButton>
        </div>
      </aside>

      {/* Main Content */}
      <main className={`pt-main ${sidebarCollapsed ? "is-collapsed" : ""}`}>
        <header className="pt-topbar">
          <div className="pt-topbar-left">
            <button
              type="button"
              className="pt-mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              <FaBars />
            </button>
            <div style={{ minWidth: 0 }}>
              <h1 className="pt-page-title">{title}</h1>
              {subtitle && <p className="pt-page-subtitle">{subtitle}</p>}
            </div>
          </div>

          <div className="pt-topbar-right">
            {showBell && <NotificationBell />}
            {headerActions}
          </div>
        </header>

        <div className="pt-content">{children}</div>
      </main>
    </div>
  );
}

