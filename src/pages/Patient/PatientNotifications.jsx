import React, { useState, useEffect, useCallback } from "react";
import { useUser } from "@clerk/clerk-react";
import { useNavigate } from "react-router-dom";
import {
  FaBell,
  FaCheck,
  FaTrash,
  FaHeartPulse,
  FaCheckDouble,
  FaCommentDots,
  FaTriangleExclamation,
  FaGear,
  FaArrowUpRightFromSquare,
  FaMagnifyingGlass,
} from "react-icons/fa6";
import { apiFetch } from "../../utils/apiConfig";
import { useNotification } from "../../contexts/NotificationContext";
import NotificationPreferencesModal from "../../components/NotificationPreferencesModal";
import PatientLayout from "./PatientLayout";

const RED = "#1769AA";

export default function PatientNotifications() {
  const { user } = useUser();
  const navigate = useNavigate();
  const { openConversation } = useNotification();

  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeTab, setActiveTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showPrefsModal, setShowPrefsModal] = useState(false);

  const userId = user?.id || localStorage.getItem("clerkId") || "";

  const loadNotifications = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const endpoint = `/api/notifications/${encodeURIComponent(
        userId
      )}?tab=${activeTab}&search=${encodeURIComponent(searchQuery)}&limit=100`;
      const res = await apiFetch(endpoint);
      if (res && res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : data.notifications || [];
        setNotifications(list);
        setUnreadCount(
          typeof data.unreadCount === "number"
            ? data.unreadCount
            : list.filter((n) => !n.isRead && !n.read).length
        );
      }
    } catch (err) {
      console.error("Error loading patient notifications:", err);
    } finally {
      setLoading(false);
    }
  }, [userId, activeTab, searchQuery]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkAsRead = async (id) => {
    setNotifications((prev) =>
      prev.map((n) => (n._id === id || n.id === id ? { ...n, isRead: true, read: true } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
    try {
      await apiFetch(`/api/notifications/${encodeURIComponent(id)}/read`, { method: "PUT" });
    } catch (e) {}
  };

  const handleMarkAllAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true, read: true })));
    setUnreadCount(0);
    try {
      await apiFetch(`/api/notifications/mark-all-read/${encodeURIComponent(userId)}?role=patient`, {
        method: "PUT",
      });
    } catch (e) {}
  };

  const handleDelete = async (id) => {
    setNotifications((prev) => prev.filter((n) => n._id !== id && n.id !== id));
    try {
      await apiFetch(`/api/notifications/${encodeURIComponent(id)}`, { method: "DELETE" });
    } catch (e) {}
  };

  return (
    <PatientLayout
      active="notifications"
      title="My Notifications"
      subtitle="Real-time updates on blood requests, appointments & hospital messaging"
      headerActions={
        <>
          <button className="pt-btn-secondary" onClick={() => setShowPrefsModal(true)}>
            <FaGear />
            <span>Preferences</span>
          </button>
          {unreadCount > 0 && (
            <button className="pt-btn-primary" onClick={handleMarkAllAsRead}>
              <FaCheckDouble />
              <span>Mark All Read</span>
            </button>
          )}
        </>
      }
    >
      <div style={{ maxWidth: 1080, margin: "0 auto" }}>
        {/* Controls Bar */}
        <div
          className="pt-card"
          style={{
            padding: "14px 18px",
            marginBottom: 22,
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 14,
          }}
        >
          {/* Tabs */}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {[
              { id: "all", label: "All" },
              { id: "unread", label: `Unread (${unreadCount})` },
              { id: "requests", label: "Blood Requests" },
              { id: "appointments", label: "Appointments" },
              { id: "messages", label: "Messages" },
              { id: "system", label: "System Alerts" },
            ].map((tab) => {
              const isTabActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  style={{
                    padding: "8px 14px",
                    borderRadius: 999,
                    border: isTabActive ? "none" : "1px solid #E2E8F0",
                    background: isTabActive
                      ? "#1769AA"
                      : "#F5F9FD",
                    color: isTabActive ? "#FFFFFF" : "#243447",
                    fontSize: "0.82rem",
                    fontWeight: 600,
                    cursor: "pointer",
                    transition: "all 0.15s",
                    boxShadow: isTabActive ? "0 2px 8px rgba(23,105,170,0.22)" : "none",
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Search Input */}
          <div className="pt-search-wrap" style={{ minWidth: 250, maxWidth: 320 }}>
            <FaMagnifyingGlass className="pt-search-icon" />
            <input
              type="text"
              className="pt-input"
              placeholder="Search notifications, ID, keywords..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Notifications Feed */}
        {loading ? (
          <div className="pt-card" style={{ textAlign: "center", padding: "64px 20px", color: "#64748B" }}>
            <div className="pt-spinner" style={{ margin: "0 auto 14px" }} />
            Loading your notifications...
          </div>
        ) : notifications.length === 0 ? (
          <div
            className="pt-card"
            style={{
              padding: "64px 24px",
              textAlign: "center",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 12,
            }}
          >
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: 18,
                background: "rgba(196,18,48,0.08)",
                color: RED,
                display: "grid",
                placeItems: "center",
                fontSize: "1.7rem",
              }}
            >
              <FaBell />
            </div>
            <h3 style={{ margin: 0, color: "#0F172A", fontSize: "1.15rem", fontWeight: 800 }}>
              No Notifications Found
            </h3>
            <p style={{ margin: 0, color: "#64748B", fontSize: "0.88rem", maxWidth: 420 }}>
              {activeTab === "unread"
                ? "You're all caught up! There are no unread notifications right now."
                : "You will receive updates here whenever there is activity on your blood requests, appointments, or medical reports."}
            </p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {notifications.map((notif) => {
              const isUnread = !notif.isRead && !notif.read;
              const isCritical =
                notif.priority === "Critical" || notif.notificationType?.includes("Reject");
              const isSuccess =
                notif.priority === "High" ||
                notif.notificationType?.includes("Approve") ||
                notif.notificationType?.includes("Ready");

              return (
                <div
                  key={notif._id || notif.id}
                  className="pt-card"
                  style={{
                    borderColor: isUnread ? "rgba(196,18,48,0.38)" : "#E2E8F0",
                    background: isUnread
                      ? "linear-gradient(90deg, rgba(196,18,48,0.03) 0%, #FFFFFF 28%)"
                      : "#FFFFFF",
                    padding: "18px 22px",
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 16,
                  }}
                >
                  <div style={{ display: "flex", gap: 16, flex: 1, minWidth: 260 }}>
                    {/* Status Icon */}
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 13,
                        background: isCritical
                          ? "#FEE2E2"
                          : isSuccess
                          ? "#DCFCE7"
                          : "#EFF6FF",
                        color: isCritical ? "#DC2626" : isSuccess ? "#16A34A" : "#2563EB",
                        display: "grid",
                        placeItems: "center",
                        fontSize: "1.12rem",
                        flexShrink: 0,
                      }}
                    >
                      {isCritical ? (
                        <FaTriangleExclamation />
                      ) : notif.relatedEntityType === "Message" ? (
                        <FaCommentDots />
                      ) : (
                        <FaHeartPulse />
                      )}
                    </div>

                    {/* Content */}
                    <div style={{ flex: 1 }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          flexWrap: "wrap",
                          marginBottom: 4,
                        }}
                      >
                        <span style={{ fontWeight: 800, fontSize: "0.96rem", color: "#0F172A" }}>
                          {notif.title}
                        </span>
                        {isUnread && (
                          <span
                            style={{
                              background: RED,
                              color: "#FFFFFF",
                              fontSize: "0.65rem",
                              fontWeight: 800,
                              padding: "2px 8px",
                              borderRadius: 999,
                              textTransform: "uppercase",
                            }}
                          >
                            Unread
                          </span>
                        )}
                        {notif.priority && notif.priority !== "Normal" && (
                          <span
                            style={{
                              background: isCritical ? "#FEF2F2" : "#FEF3C7",
                              color: isCritical ? "#B91C1C" : "#B45309",
                              fontSize: "0.68rem",
                              fontWeight: 700,
                              padding: "2px 8px",
                              borderRadius: 999,
                            }}
                          >
                            {notif.priority} Priority
                          </span>
                        )}
                        {notif.requestId && (
                          <span
                            style={{
                              background: "#F8FAFC",
                              border: "1px solid #E2E8F0",
                              color: "#64748B",
                              fontSize: "0.7rem",
                              fontWeight: 600,
                              padding: "2px 8px",
                              borderRadius: 6,
                              fontFamily: "'JetBrains Mono', monospace",
                            }}
                          >
                            Ref: {notif.requestId}
                          </span>
                        )}
                      </div>

                      <p
                        style={{
                          margin: "4px 0 10px 0",
                          color: "#334155",
                          fontSize: "0.88rem",
                          lineHeight: 1.5,
                        }}
                      >
                        {notif.message}
                      </p>

                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          flexWrap: "wrap",
                          gap: 14,
                          fontSize: "0.76rem",
                          color: "#64748B",
                        }}
                      >
                        <span>
                          🕒{" "}
                          {notif.createdAt
                            ? new Date(notif.createdAt).toLocaleString([], {
                                dateStyle: "medium",
                                timeStyle: "short",
                              })
                            : notif.date || "Today"}
                        </span>
                        {notif.senderName && (
                          <span>
                            👤 From: <strong>{notif.senderName}</strong>{" "}
                            {notif.senderRole ? `(${notif.senderRole.replace("_", " ")})` : ""}
                          </span>
                        )}
                        {notif.emailStatus && (
                          <span>
                            ✉️ Email:{" "}
                            <strong
                              style={{
                                color: notif.emailStatus === "sent" ? "#16A34A" : "#D97706",
                              }}
                            >
                              {notif.emailStatus}
                            </strong>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                    {notif.requestId && (
                      <button
                        onClick={() =>
                          openConversation({
                            requestId: notif.requestId,
                            requestNumber: notif.requestId,
                            recipientRole: "hospital_staff",
                            recipientUserId: "hospital_staff_general",
                            recipientName: "Hospital Staff",
                          })
                        }
                        title="Open Message Discussion"
                        className="pt-btn-link"
                      >
                        <FaCommentDots />
                        <span>Chat</span>
                      </button>
                    )}

                    {notif.actionUrl && (
                      <button
                        onClick={() => navigate(notif.actionUrl)}
                        title="View Requisition Details"
                        className="pt-btn-secondary"
                        style={{ padding: "6px 12px", fontSize: "0.78rem" }}
                      >
                        <span>View</span>
                        <FaArrowUpRightFromSquare style={{ fontSize: "0.65rem" }} />
                      </button>
                    )}

                    {isUnread && (
                      <button
                        onClick={() => handleMarkAsRead(notif._id || notif.id)}
                        title="Mark as Read"
                        className="pt-icon-btn"
                        style={{ color: "#16A34A" }}
                      >
                        <FaCheck />
                      </button>
                    )}

                    <button
                      onClick={() => handleDelete(notif._id || notif.id)}
                      title="Archive Notification"
                      className="pt-icon-btn"
                      style={{ color: "#94A3B8" }}
                    >
                      <FaTrash style={{ fontSize: "0.78rem" }} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Preferences Modal */}
      <NotificationPreferencesModal
        isOpen={showPrefsModal}
        onClose={() => setShowPrefsModal(false)}
      />
    </PatientLayout>
  );
}

