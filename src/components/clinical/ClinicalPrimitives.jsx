import React from "react";
import {
  FaCircleCheck,
  FaTriangleExclamation,
  FaCircleExclamation,
  FaCircleInfo,
  FaDroplet,
  FaInbox,
  FaRotateRight,
} from "react-icons/fa6";

export const BLOOD_GROUP_TOKENS = {
  "A+": { color: "#1769AA", bg: "#EFF6FF", border: "#BFDBFE" },
  "A-": { color: "#124A78", bg: "#E0EEF9", border: "#93C5FD" },
  "B+": { color: "#16A6A1", bg: "#E6F7F6", border: "#99F6E4" },
  "B-": { color: "#0F766E", bg: "#CCFBF1", border: "#5EEAD4" },
  "AB+": { color: "#6D28D9", bg: "#F5F3FF", border: "#DDD6FE" },
  "AB-": { color: "#5B21B6", bg: "#EDE9FE", border: "#C4B5FD" },
  "O+": { color: "#B45309", bg: "#FFFBEB", border: "#FDE68A" },
  "O-": { color: "#DC3545", bg: "#FFF1F2", border: "#FECDD3" },
};

const STATUS_STYLE_MAP = {
  available: { fg: "#16803D", bg: "#ECFDF3", border: "#BBF7D0", icon: FaCircleCheck },
  "in stock": { fg: "#16803D", bg: "#ECFDF3", border: "#BBF7D0", icon: FaCircleCheck },
  good: { fg: "#16803D", bg: "#ECFDF3", border: "#BBF7D0", icon: FaCircleCheck },
  active: { fg: "#16803D", bg: "#ECFDF3", border: "#BBF7D0", icon: FaCircleCheck },
  verified: { fg: "#16803D", bg: "#ECFDF3", border: "#BBF7D0", icon: FaCircleCheck },
  eligible: { fg: "#16803D", bg: "#ECFDF3", border: "#BBF7D0", icon: FaCircleCheck },
  completed: { fg: "#16803D", bg: "#ECFDF3", border: "#BBF7D0", icon: FaCircleCheck },
  fulfilled: { fg: "#16803D", bg: "#ECFDF3", border: "#BBF7D0", icon: FaCircleCheck },
  "blood ready": { fg: "#16803D", bg: "#ECFDF3", border: "#BBF7D0", icon: FaCircleCheck },

  approved: { fg: "#1769AA", bg: "#EFF6FF", border: "#BFDBFE", icon: FaCircleInfo },
  scheduled: { fg: "#1769AA", bg: "#EFF6FF", border: "#BFDBFE", icon: FaCircleInfo },
  forwarded: { fg: "#1769AA", bg: "#EFF6FF", border: "#BFDBFE", icon: FaCircleInfo },
  dispatched: { fg: "#1769AA", bg: "#EFF6FF", border: "#BFDBFE", icon: FaCircleInfo },
  "under verification": { fg: "#1769AA", bg: "#EFF6FF", border: "#BFDBFE", icon: FaCircleInfo },
  "under review": { fg: "#1769AA", bg: "#EFF6FF", border: "#BFDBFE", icon: FaCircleInfo },
  processing: { fg: "#1769AA", bg: "#EFF6FF", border: "#BFDBFE", icon: FaCircleInfo },
  reserved: { fg: "#1769AA", bg: "#EFF6FF", border: "#BFDBFE", icon: FaCircleInfo },

  pending: { fg: "#B45309", bg: "#FFFBEB", border: "#FDE68A", icon: FaTriangleExclamation },
  "low stock": { fg: "#B45309", bg: "#FFFBEB", border: "#FDE68A", icon: FaTriangleExclamation },
  low: { fg: "#B45309", bg: "#FFFBEB", border: "#FDE68A", icon: FaTriangleExclamation },
  "expiring soon": { fg: "#B45309", bg: "#FFFBEB", border: "#FDE68A", icon: FaTriangleExclamation },
  urgent: { fg: "#B45309", bg: "#FFFBEB", border: "#FDE68A", icon: FaTriangleExclamation },

  critical: { fg: "#DC3545", bg: "#FFF1F2", border: "#FECDD3", icon: FaCircleExclamation },
  emergency: { fg: "#DC3545", bg: "#FFF1F2", border: "#FECDD3", icon: FaCircleExclamation },
  expired: { fg: "#DC3545", bg: "#FFF1F2", border: "#FECDD3", icon: FaCircleExclamation },
  rejected: { fg: "#DC3545", bg: "#FFF1F2", border: "#FECDD3", icon: FaCircleExclamation },
  suspended: { fg: "#DC3545", bg: "#FFF1F2", border: "#FECDD3", icon: FaCircleExclamation },
  unavailable: { fg: "#64748B", bg: "#F1F5F9", border: "#E2E8F0", icon: FaCircleInfo },
  cancelled: { fg: "#64748B", bg: "#F1F5F9", border: "#E2E8F0", icon: FaCircleInfo },
  inactive: { fg: "#64748B", bg: "#F1F5F9", border: "#E2E8F0", icon: FaCircleInfo },
};

export function StatusBadge({ status = "Pending", showIcon = true }) {
  const key = String(status).toLowerCase().trim();
  const cfg = STATUS_STYLE_MAP[key] || {
    fg: "#475569",
    bg: "#F1F5F9",
    border: "#E2E8F0",
    icon: FaCircleInfo,
  };
  const Icon = cfg.icon;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "4px 10px",
        borderRadius: 9999,
        fontSize: "0.75rem",
        fontWeight: 600,
        color: cfg.fg,
        backgroundColor: cfg.bg,
        border: `1px solid ${cfg.border}`,
        whiteSpace: "nowrap",
      }}
    >
      {showIcon && <Icon size={11} aria-hidden="true" />}
      <span>{status}</span>
    </span>
  );
}

export function BloodGroupBadge({ group }) {
  const token = BLOOD_GROUP_TOKENS[group] || {
    color: "#1769AA",
    bg: "#EFF6FF",
    border: "#BFDBFE",
  };
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 5,
        minWidth: 48,
        padding: "4px 10px",
        borderRadius: 8,
        backgroundColor: token.bg,
        border: `1px solid ${token.border}`,
        color: token.color,
        fontSize: "0.8rem",
        fontWeight: 700,
        whiteSpace: "nowrap",
      }}
    >
      <FaDroplet size={10} aria-hidden="true" />
      <span>{group || "—"}</span>
    </span>
  );
}

export function StatCard({
  icon,
  label,
  value,
  hint,
  accentColor = "#1769AA",
  accentBg = "#EFF6FF",
  onClick,
}) {
  return (
    <div
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => (e.key === "Enter" || e.key === " ") && onClick() : undefined}
      style={{
        background: "#FFFFFF",
        border: "1px solid #E5EAF0",
        borderRadius: 14,
        padding: "18px 20px",
        display: "flex",
        alignItems: "center",
        gap: 14,
        boxShadow: "0 2px 8px rgba(16, 42, 67, 0.04)",
        cursor: onClick ? "pointer" : "default",
        transition: "transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease",
      }}
    >
      <div
        aria-hidden="true"
        style={{
          width: 46,
          height: 46,
          borderRadius: 12,
          backgroundColor: accentBg,
          color: accentColor,
          display: "grid",
          placeItems: "center",
          fontSize: "1.2rem",
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <div style={{ minWidth: 0 }}>
        <div
          style={{
            fontFamily: "var(--font-display, 'Plus Jakarta Sans', sans-serif)",
            fontSize: "1.6rem",
            fontWeight: 800,
            color: "#102A43",
            lineHeight: 1.1,
            marginBottom: 4,
          }}
        >
          {value}
        </div>
        <div style={{ fontSize: "0.82rem", fontWeight: 600, color: "#64748B" }}>{label}</div>
        {hint && (
          <div style={{ fontSize: "0.74rem", color: "#718096", marginTop: 2 }}>{hint}</div>
        )}
      </div>
    </div>
  );
}

export function BloodGroupCard({
  group,
  units = 0,
  reservedUnits,
  statusLabel,
  lastUpdated,
  maxReference = 100,
  actionLabel,
  onAction,
}) {
  const token = BLOOD_GROUP_TOKENS[group] || BLOOD_GROUP_TOKENS["A+"];
  const numericUnits = Number(units) || 0;
  const computedStatus =
    statusLabel ||
    (numericUnits <= 0
      ? "Unavailable"
      : numericUnits <= 5
      ? "Critical"
      : numericUnits <= 20
      ? "Low Stock"
      : "Available");
  const isCritical = computedStatus.toLowerCase() === "critical" || computedStatus.toLowerCase() === "unavailable";
  const isLow = computedStatus.toLowerCase() === "low stock" || computedStatus.toLowerCase() === "low";
  const barColor = isCritical ? "#DC3545" : isLow ? "#B45309" : "#16803D";
  const pct = Math.min(100, Math.max(numericUnits > 0 ? 8 : 0, Math.round((numericUnits / maxReference) * 100)));

  return (
    <div
      style={{
        background: "#FFFFFF",
        border: `1px solid ${isCritical ? "#FECDD3" : "#E5EAF0"}`,
        borderRadius: 14,
        padding: 18,
        display: "flex",
        flexDirection: "column",
        gap: 12,
        boxShadow: "0 2px 8px rgba(16, 42, 67, 0.04)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            aria-hidden="true"
            style={{
              width: 42,
              height: 42,
              borderRadius: 10,
              background: token.bg,
              border: `1px solid ${token.border}`,
              color: token.color,
              display: "grid",
              placeItems: "center",
              fontWeight: 800,
              fontSize: "1rem",
            }}
          >
            {group}
          </div>
          <div>
            <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "#64748B" }}>Blood Group</div>
            <div style={{ fontSize: "1.35rem", fontWeight: 800, color: "#102A43", lineHeight: 1.1 }}>
              {numericUnits} <span style={{ fontSize: "0.78rem", fontWeight: 600, color: "#64748B" }}>units</span>
            </div>
          </div>
        </div>
        <StatusBadge status={computedStatus} />
      </div>

      <div
        role="progressbar"
        aria-valuenow={numericUnits}
        aria-valuemin={0}
        aria-valuemax={maxReference}
        aria-label={`${group} stock level: ${numericUnits} units`}
        style={{ height: 6, borderRadius: 9999, background: "#EEF4F9", overflow: "hidden" }}
      >
        <div
          style={{
            width: `${pct}%`,
            height: "100%",
            backgroundColor: barColor,
            borderRadius: 9999,
            transition: "width 300ms ease",
          }}
        />
      </div>

      {(reservedUnits !== undefined || lastUpdated || onAction) && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            fontSize: "0.75rem",
            color: "#64748B",
            paddingTop: 4,
            borderTop: "1px solid #EEF4F9",
          }}
        >
          <span>
            {reservedUnits !== undefined ? `Reserved: ${reservedUnits}` : lastUpdated ? `Updated ${lastUpdated}` : "Active inventory"}
          </span>
          {onAction && actionLabel && (
            <button
              type="button"
              onClick={onAction}
              style={{
                background: "none",
                border: "none",
                color: "#1769AA",
                fontWeight: 600,
                fontSize: "0.78rem",
                cursor: "pointer",
                padding: 0,
              }}
            >
              {actionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function EmptyState({ icon, title, description, actionLabel, onAction }) {
  return (
    <div
      style={{
        textAlign: "center",
        padding: "44px 24px",
        background: "#FFFFFF",
        border: "1px dashed #CBD5E1",
        borderRadius: 14,
      }}
    >
      <div
        aria-hidden="true"
        style={{
          width: 52,
          height: 52,
          borderRadius: 14,
          background: "#EFF6FF",
          color: "#1769AA",
          display: "grid",
          placeItems: "center",
          fontSize: "1.35rem",
          margin: "0 auto 14px",
        }}
      >
        {icon || <FaInbox />}
      </div>
      <h3 style={{ fontSize: "1.02rem", fontWeight: 700, color: "#102A43", margin: "0 0 6px" }}>
        {title}
      </h3>
      {description && (
        <p style={{ fontSize: "0.875rem", color: "#64748B", maxWidth: 440, margin: "0 auto 16px" }}>
          {description}
        </p>
      )}
      {onAction && actionLabel && (
        <button type="button" className="cl-btn cl-btn-primary" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorState({ title = "Unable to load data", message, onRetry }) {
  return (
    <div
      role="alert"
      style={{
        padding: "24px",
        background: "#FFF1F2",
        border: "1px solid #FECDD3",
        borderRadius: 14,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 16,
        flexWrap: "wrap",
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
        <FaCircleExclamation size={20} color="#DC3545" style={{ marginTop: 2, flexShrink: 0 }} aria-hidden="true" />
        <div>
          <div style={{ fontWeight: 700, color: "#102A43", fontSize: "0.95rem" }}>{title}</div>
          {message && (
            <div style={{ fontSize: "0.85rem", color: "#64748B", marginTop: 3 }}>{message}</div>
          )}
        </div>
      </div>
      {onRetry && (
        <button type="button" className="cl-btn cl-btn-secondary" onClick={onRetry}>
          <FaRotateRight size={13} aria-hidden="true" />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
}

export function LoadingSkeleton({ rows = 4, height = 56 }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }} aria-busy="true" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="clinical-skeleton" style={{ height, width: "100%" }} />
      ))}
    </div>
  );
}
