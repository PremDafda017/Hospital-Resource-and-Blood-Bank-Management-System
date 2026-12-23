import React, { useState, useEffect } from "react";
import { SignOutButton, useUser } from "@clerk/clerk-react";
import { useNavigate } from "react-router-dom";
import {
  FaBars,
  FaDroplet,
  FaRightFromBracket,
  FaXmark,
  FaChevronRight,
  FaMagnifyingGlass,
  FaGlobe,
  FaCircleCheck,
  FaTriangleExclamation,
} from "react-icons/fa6";
import NotificationBell from "../NotificationBell";
import GlobalSearchModal from "./GlobalSearchModal";
import { useNotification } from "../../contexts/NotificationContext";
import { useI18n } from "../../contexts/I18nContext";
import { clearAuthSession } from "../../utils/authUtils";
import "./ClinicalLayout.css";

export function ClinicalLoader({ message = "Loading healthcare workspace..." }) {
  return (
    <div className="cl-loader-screen" role="status" aria-live="polite">
      <div className="cl-spinner" aria-hidden="true" />
      <p style={{ color: "#64748B", fontSize: "0.92rem", fontWeight: 500, margin: 0 }}>
        {message}
      </p>
    </div>
  );
}

/**
 * Shared light clinical AppShell used across Donor, Hospital Staff,
 * and Blood Bank Staff portals. Preserves Clerk session and navigation.
 */
export default function ClinicalLayout({
  portalLabel = "Clinical Portal",
  navSectionLabel = "Operations",
  navItems = [],
  activeKey,
  onSelectNav,
  homePath = "/",
  title,
  subtitle,
  breadcrumbs = [],
  headerActions = null,
  showBell = true,
  showSearchButton = true,
  children,
}) {
  const navigate = useNavigate();
  const { user } = useUser();
  const { connectionStatus } = useNotification();
  const { lang, setLanguage, languages, t } = useI18n();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === "Escape") setSearchOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const displayName =
    user?.fullName ||
    localStorage.getItem("userFullName") ||
    user?.firstName ||
    "Clinical User";
  const displayRole = (localStorage.getItem("userRole") || portalLabel).replace(/_/g, " ");
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("") || "HC";

  const handleNavClick = (item) => {
    setMobileMenuOpen(false);
    if (onSelectNav) {
      onSelectNav(item);
      return;
    }
    if (item.path) {
      navigate(item.path);
    }
  };

  return (
    <div className="cl-shell">
      <a href="#main-content" className="skip-to-content">
        Skip to main content
      </a>

      {mobileMenuOpen && (
        <div
          className="cl-mobile-overlay"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar */}
      <aside
        aria-label={`${portalLabel} navigation`}
        className={`cl-sidebar ${sidebarCollapsed ? "is-collapsed" : ""} ${
          mobileMenuOpen ? "is-mobile-open" : ""
        }`}
      >
        <div className="cl-sidebar-head">
          <button
            type="button"
            className="cl-brand"
            onClick={() => {
              navigate(homePath);
              setMobileMenuOpen(false);
            }}
            aria-label={`HemoCare ${portalLabel} home`}
          >
            <span className="cl-brand-icon" aria-hidden="true">
              <FaDroplet />
            </span>
            {!sidebarCollapsed && (
              <div className="cl-brand-text">
                <span className="cl-brand-title">HemoCare</span>
                <span className="cl-brand-sub">{portalLabel}</span>
              </div>
            )}
          </button>

          <button
            type="button"
            className="cl-collapse-btn"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <FaBars />
          </button>

          {mobileMenuOpen && (
            <button
              type="button"
              className="cl-collapse-btn"
              style={{ display: "grid" }}
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
            >
              <FaXmark />
            </button>
          )}
        </div>

        {!sidebarCollapsed && <div className="cl-nav-section-label">{navSectionLabel}</div>}

        <nav className="cl-nav">
          {navItems.map((item) => {
            const isActive = activeKey === item.key;
            return (
              <button
                key={item.key}
                type="button"
                title={sidebarCollapsed ? item.label : undefined}
                aria-current={isActive ? "page" : undefined}
                className={`cl-nav-item ${isActive ? "is-active" : ""}`}
                onClick={() => handleNavClick(item)}
              >
                <span className="cl-nav-icon" aria-hidden="true">
                  {item.icon}
                </span>
                {!sidebarCollapsed && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="cl-sidebar-foot">
          {!sidebarCollapsed && (
            <div className="cl-user-chip">
              <div className="cl-user-avatar" aria-hidden="true">
                {initials}
              </div>
              <div className="cl-user-meta">
                <div className="cl-user-name">{displayName}</div>
                <div className="cl-user-role">{displayRole}</div>
              </div>
            </div>
          )}
          <SignOutButton>
            <button
              type="button"
              className="cl-logout-btn"
              title="Sign Out"
              onClick={() => clearAuthSession()}
            >
              <span className="cl-nav-icon" aria-hidden="true">
                <FaRightFromBracket />
              </span>
              {!sidebarCollapsed && <span>Sign Out</span>}
            </button>
          </SignOutButton>
        </div>
      </aside>

      {/* Main Content */}
      <div className={`cl-main ${sidebarCollapsed ? "is-collapsed" : ""}`}>
        <header className="cl-topbar">
          <div className="cl-topbar-left">
            <button
              type="button"
              className="cl-mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              <FaBars />
            </button>
            <div style={{ minWidth: 0 }}>
              {breadcrumbs.length > 0 && (
                <nav className="cl-breadcrumb" aria-label="Breadcrumb">
                  {breadcrumbs.map((crumb, idx) => (
                    <React.Fragment key={crumb.label}>
                      {idx > 0 && <FaChevronRight size={9} aria-hidden="true" />}
                      {crumb.path ? (
                        <button
                          type="button"
                          onClick={() => navigate(crumb.path)}
                          style={{
                            background: "none",
                            border: "none",
                            padding: 0,
                            color: "#1769AA",
                            fontSize: "inherit",
                            fontWeight: 500,
                            cursor: "pointer",
                          }}
                        >
                          {crumb.label}
                        </button>
                      ) : (
                        <span>{crumb.label}</span>
                      )}
                    </React.Fragment>
                  ))}
                </nav>
              )}
              <h1 className="cl-page-title">{title}</h1>
              {subtitle && <p className="cl-page-subtitle">{subtitle}</p>}
            </div>
          </div>

          <div className="cl-topbar-right" style={{ gap: 10 }}>
            <span
              title={
                connectionStatus === "connected"
                  ? t("status.connected", "Live Sync Active")
                  : connectionStatus === "offline"
                  ? t("status.offline", "Offline Mode")
                  : t("status.reconnecting", "Reconnecting...")
              }
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "4px 10px",
                borderRadius: 20,
                fontSize: "0.73rem",
                fontWeight: 600,
                background:
                  connectionStatus === "connected"
                    ? "#ECFDF3"
                    : connectionStatus === "offline"
                    ? "#FFF1F2"
                    : "#FFFBEB",
                color:
                  connectionStatus === "connected"
                    ? "#16803D"
                    : connectionStatus === "offline"
                    ? "#DC3545"
                    : "#B45309",
                border: "1px solid #E5EAF0",
              }}
            >
              {connectionStatus === "connected" ? <FaCircleCheck size={11} /> : <FaTriangleExclamation size={11} />}
              <span className="cl-hide-sm">
                {connectionStatus === "connected"
                  ? t("status.connected", "Live")
                  : connectionStatus === "offline"
                  ? t("status.offline", "Offline")
                  : t("status.reconnecting", "Syncing")}
              </span>
            </span>

            {showSearchButton && (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Global clinical search"
                title="Search (Ctrl+K)"
                style={{
                  height: 36,
                  padding: "0 11px",
                  borderRadius: 8,
                  border: "1px solid #E5EAF0",
                  background: "#F5F9FD",
                  color: "#243447",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  cursor: "pointer",
                }}
              >
                <FaMagnifyingGlass size={12} color="#1769AA" />
                <span className="cl-hide-sm">Search</span>
              </button>
            )}

            <label
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                height: 36,
                padding: "0 8px",
                borderRadius: 8,
                border: "1px solid #E5EAF0",
                background: "#FFFFFF",
                color: "#243447",
              }}
              aria-label="Select interface language"
            >
              <FaGlobe size={12} color="#64748B" />
              <select
                value={lang}
                onChange={(e) => setLanguage(e.target.value)}
                aria-label="Interface language"
                style={{
                  border: "none",
                  background: "transparent",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  color: "#102A43",
                  outline: "none",
                  cursor: "pointer",
                }}
              >
                {languages.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.code.toUpperCase()}
                  </option>
                ))}
              </select>
            </label>

            {showBell && <NotificationBell />}
            {headerActions}
          </div>
        </header>

        <main id="main-content" className="cl-content">
          {children}
        </main>
      </div>

      <GlobalSearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
