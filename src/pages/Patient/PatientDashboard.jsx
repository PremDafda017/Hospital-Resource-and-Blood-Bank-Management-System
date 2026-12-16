import React, { useState, useEffect } from "react";
import { useUser } from "@clerk/clerk-react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useNotification } from "../../contexts/NotificationContext";
import PatientLayout, { PatientLoader } from "./PatientLayout";
import {
  FaHeartPulse,
  FaFileMedical,
  FaCalendarDays,
  FaMapLocationDot,
  FaDroplet,
  FaPlus,
  FaArrowRight,
  FaTriangleExclamation,
  FaBell,
  FaUserShield,
} from "react-icons/fa6";

const RED = "#1769AA";
const RED_DK = "#DC3545";

const BG_COLOR = {
  "A+": "#16A34A",
  "A-": "#15803D",
  "B+": "#2563EB",
  "B-": "#1D4ED8",
  "AB+": "#7C3AED",
  "AB-": "#6D28D9",
  "O+": RED,
  "O-": RED_DK,
};

function PatientDashboard() {
  const { user } = useUser();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Patient data loaded from backend API
  const { notifications, refreshTrigger } = useNotification();
  const [myRequests, setMyRequests] = useState([]);
  const [myAppointments, setMyAppointments] = useState([]);
  const [myReports, setMyReports] = useState([]);
  const [profileIncomplete, setProfileIncomplete] = useState(false);
  const [missingCount, setMissingCount] = useState(0);

  useEffect(() => {
    if (user?.id) {
      loadPatientData();
    }
  }, [user, refreshTrigger]);

  // Real-time automatic status update & auto-refresh
  useEffect(() => {
    const handleRefresh = () => {
      if (user?.id) {
        loadPatientData();
      }
    };

    window.addEventListener("hemocare:refresh-data", handleRefresh);
    window.addEventListener("hemocare:status-updated", handleRefresh);

    // Safeguard background polling every 15s
    const pollInterval = setInterval(() => {
      if (user?.id) loadPatientData();
    }, 15000);

    return () => {
      window.removeEventListener("hemocare:refresh-data", handleRefresh);
      window.removeEventListener("hemocare:status-updated", handleRefresh);
      clearInterval(pollInterval);
    };
  }, [user]);

  const loadPatientData = async () => {
    try {
      // Load blood requests from backend (same endpoint as PatientBloodRequests)
      const email = user?.emailAddresses?.[0]?.emailAddress;
      const bloodRequestsResponse = await fetch(
        `https://hospital-resource-and-blood-bank.onrender.com/api/patient/${user.id}?email=${email}`
      );
      if (bloodRequestsResponse.ok) {
        const data = await bloodRequestsResponse.json();
        setMyRequests(data.bloodRequests || []);

        // Check if mandatory profile data is complete
        let prof = data.profile;
        if (!prof) {
          try {
            prof = JSON.parse(localStorage.getItem(`patient_profile_${user.id}`));
          } catch (e) {}
        }
        const requiredKeys = [
          "fullName",
          "phone",
          "dateOfBirth",
          "gender",
          "bloodGroup",
          "address",
          "city",
          "state",
          "pincode",
          "emergencyContact",
          "emergencyPhone",
        ];
        const missing = requiredKeys.filter(
          (k) => !prof || !prof[k] || !String(prof[k]).trim()
        );
        setProfileIncomplete(missing.length > 0);
        setMissingCount(missing.length);

        // Generate reports from completed blood requests
        const completedRequests = (data.bloodRequests || []).filter(
          (req) => req.status === "Completed" || req.status === "Blood Ready"
        );

        const bloodRequestReports = completedRequests.map((req) => ({
          id: `br-${req._id || req.id}`,
          name: `Blood Request Receipt - ${req.bloodGroup}`,
          date: req.completedAt || req.updatedAt || req.createdAt,
          type: "Blood Request",
          status: "Available",
          requestId: req._id || req.id,
          bloodGroup: req.bloodGroup,
          units: req.units,
          hospital: req.hospitalName || req.hospital,
          amount: req.amount || 0,
        }));

        setMyReports(bloodRequestReports);
      }

      // Load appointments from backend
      const appointmentsResponse = await fetch(
        `https://hospital-resource-and-blood-bank.onrender.com/api/appointments/patient/${user.id}`
      );
      if (appointmentsResponse.ok) {
        const appointmentsData = await appointmentsResponse.json();
        setMyAppointments(appointmentsData);
      }
    } catch (error) {
      console.error("Error loading patient data:", error);
    } finally {
      setLoading(false);
    }
  };

  const BloodBadge = ({ group }) => (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        minWidth: 38,
        padding: "5px 10px",
        borderRadius: 8,
        background: `${BG_COLOR[group] || RED}16`,
        border: `1px solid ${BG_COLOR[group] || RED}30`,
        color: BG_COLOR[group] || RED,
        fontSize: "0.78rem",
        fontWeight: 800,
      }}
    >
      {group}
    </span>
  );

  const StatusPill = ({ status }) => {
    const colors = {
      Pending: "#D97706",
      Completed: "#16A34A",
      Scheduled: "#2563EB",
      Approved: "#2563EB",
      "Blood Ready": "#059669",
      Available: "#16A34A",
      Cancelled: "#DC2626",
      Rejected: "#DC2626",
    };
    const c = colors[status] || "#64748B";
    return (
      <span
        style={{
          padding: "5px 11px",
          borderRadius: 999,
          background: `${c}15`,
          border: `1px solid ${c}28`,
          color: c,
          fontSize: "0.74rem",
          fontWeight: 700,
          whiteSpace: "nowrap",
        }}
      >
        {status}
      </span>
    );
  };

  if (loading) {
    return <PatientLoader message="Loading your dashboard..." />;
  }

  return (
    <PatientLayout
      active="patient-dashboard"
      title="Patient Dashboard"
      subtitle={`Welcome back, ${user?.firstName || "Patient"} — real-time blood requisitions & care overview`}
      headerActions={
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="pt-btn-primary"
          onClick={() => navigate("/book-appointment-wizard")}
        >
          <FaPlus />
          <span>Book New Appointment</span>
        </motion.button>
      }
    >
      {/* Mandatory Profile Incomplete Alert Banner */}
      {profileIncomplete && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          style={{
            background:
              "linear-gradient(135deg, rgba(254, 242, 242, 0.98) 0%, rgba(255, 251, 235, 0.98) 100%)",
            border: `1.5px solid ${RED}`,
            borderRadius: 18,
            padding: isMobile ? "16px" : "20px 24px",
            marginBottom: 24,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 16,
            boxShadow: "0 8px 24px rgba(196, 18, 48, 0.1)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14, flex: 1, minWidth: 240 }}>
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: 13,
                background: `${RED}18`,
                color: RED,
                display: "grid",
                placeItems: "center",
                fontSize: "1.25rem",
                flexShrink: 0,
              }}
            >
              <FaTriangleExclamation />
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <strong style={{ fontSize: "0.96rem", color: RED }}>
                  ACTION REQUIRED: Fulfill Mandatory Profile Data
                </strong>
                <span
                  style={{
                    background: RED,
                    color: "#FFFFFF",
                    fontSize: "0.7rem",
                    fontWeight: 800,
                    padding: "3px 9px",
                    borderRadius: 999,
                  }}
                >
                  {missingCount} Details Missing
                </span>
              </div>
              <div style={{ fontSize: "0.83rem", color: "#334155", marginTop: 4, lineHeight: 1.45 }}>
                Hospital safety regulations require verified patient identification, blood group, address, and emergency contact details before processing clinical blood allocations.
              </div>
            </div>
          </div>
          <button className="pt-btn-primary" onClick={() => navigate("/profile")}>
            <span>Complete Profile Now</span>
            <FaArrowRight />
          </button>
        </motion.div>
      )}

      {/* KPI Stat Cards */}
      <div className="pt-stat-grid">
        <motion.div
          className="pt-stat-card"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05 }}
        >
          <div className="pt-stat-icon" style={{ background: "#EFF6FF", color: "#1769AA" }}>
            <FaHeartPulse />
          </div>
          <div>
            <div className="pt-stat-value">{myRequests.length}</div>
            <div className="pt-stat-label">Blood Requests</div>
          </div>
        </motion.div>

        <motion.div
          className="pt-stat-card"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
        >
          <div className="pt-stat-icon" style={{ background: "rgba(37,99,235,0.1)", color: "#2563EB" }}>
            <FaFileMedical />
          </div>
          <div>
            <div className="pt-stat-value">{myReports.length}</div>
            <div className="pt-stat-label">Medical Reports</div>
          </div>
        </motion.div>

        <motion.div
          className="pt-stat-card"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.15 }}
        >
          <div className="pt-stat-icon" style={{ background: "rgba(124,58,237,0.1)", color: "#7C3AED" }}>
            <FaCalendarDays />
          </div>
          <div>
            <div className="pt-stat-value">{myAppointments.length}</div>
            <div className="pt-stat-label">Appointments</div>
          </div>
        </motion.div>

        <motion.div
          className="pt-stat-card"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.2 }}
        >
          <div className="pt-stat-icon" style={{ background: "rgba(22,163,74,0.1)", color: "#16A34A" }}>
            <FaDroplet />
          </div>
          <div>
            <div className="pt-stat-value">
              {myRequests.filter((r) => r.status === "Completed").length}
            </div>
            <div className="pt-stat-label">Completed Requests</div>
          </div>
        </motion.div>
      </div>

      {/* Main Content Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: isMobile ? "1fr" : "minmax(0, 1.85fr) minmax(0, 1fr)",
          gap: 22,
          alignItems: "start",
        }}
      >
        {/* Left Column */}
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          {/* My Blood Requests */}
          <div className="pt-card">
            <div className="pt-card-head">
              <h2 className="pt-card-title">
                <FaHeartPulse style={{ color: RED }} /> My Blood Requests
              </h2>
              <button className="pt-btn-link" onClick={() => navigate("/blood-requests")}>
                View All <FaArrowRight />
              </button>
            </div>

            <div className="pt-card-pad">
              {myRequests.length === 0 ? (
                <div style={{ textAlign: "center", padding: "36px 16px", color: "#64748B" }}>
                  <div
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: 16,
                      background: "rgba(196,18,48,0.08)",
                      color: RED,
                      display: "grid",
                      placeItems: "center",
                      fontSize: "1.5rem",
                      margin: "0 auto 14px",
                    }}
                  >
                    <FaHeartPulse />
                  </div>
                  <p style={{ margin: "0 0 16px", fontWeight: 600, color: "#1E293B" }}>
                    No blood requests submitted yet
                  </p>
                  <button
                    className="pt-btn-primary"
                    onClick={() => navigate("/blood-requests")}
                  >
                    <FaPlus /> Create Request
                  </button>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {myRequests.slice(0, 5).map((request) => (
                    <div
                      key={request._id || request.id}
                      onClick={() => navigate("/blood-requests")}
                      style={{
                        padding: "14px 16px",
                        background: "#F8FAFC",
                        borderRadius: 12,
                        border: "1px solid #E2E8F0",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 12,
                        cursor: "pointer",
                        transition: "all 0.16s ease",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = "#FFFFFF";
                        e.currentTarget.style.borderColor = "#CBD5E1";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = "#F8FAFC";
                        e.currentTarget.style.borderColor = "#E2E8F0";
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
                        <BloodBadge group={request.bloodGroup} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, color: "#0F172A", fontSize: "0.92rem" }}>
                            {request.units} unit{request.units > 1 ? "s" : ""} requested
                          </div>
                          <div
                            style={{
                              fontSize: "0.79rem",
                              color: "#64748B",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {request.hospitalName || request.hospital} •{" "}
                            {request.createdAt
                              ? new Date(request.createdAt).toLocaleDateString()
                              : request.date}
                          </div>
                        </div>
                      </div>
                      <StatusPill status={request.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* My Appointments */}
          <div className="pt-card">
            <div className="pt-card-head">
              <h2 className="pt-card-title">
                <FaCalendarDays style={{ color: "#2563EB" }} /> My Appointments
              </h2>
              <button className="pt-btn-link" onClick={() => navigate("/my-appointments")}>
                View All <FaArrowRight />
              </button>
            </div>

            <div className="pt-card-pad">
              {myAppointments.length === 0 ? (
                <div style={{ textAlign: "center", padding: "36px 16px", color: "#64748B" }}>
                  <div
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: 16,
                      background: "rgba(37,99,235,0.08)",
                      color: "#2563EB",
                      display: "grid",
                      placeItems: "center",
                      fontSize: "1.4rem",
                      margin: "0 auto 14px",
                    }}
                  >
                    <FaCalendarDays />
                  </div>
                  <p style={{ margin: "0 0 16px", fontWeight: 600, color: "#1E293B" }}>
                    No upcoming appointments
                  </p>
                  <button
                    className="pt-btn-secondary"
                    onClick={() => navigate("/appointments")}
                  >
                    Find a Specialist
                  </button>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {myAppointments.slice(0, 5).map((appointment) => (
                    <div
                      key={appointment._id || appointment.id}
                      onClick={() => navigate("/my-appointments")}
                      style={{
                        padding: "14px 16px",
                        background: "#F8FAFC",
                        borderRadius: 12,
                        border: "1px solid #E2E8F0",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 12,
                        cursor: "pointer",
                        transition: "all 0.16s ease",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = "#FFFFFF";
                        e.currentTarget.style.borderColor = "#CBD5E1";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = "#F8FAFC";
                        e.currentTarget.style.borderColor = "#E2E8F0";
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
                        <div
                          style={{
                            width: 42,
                            height: 42,
                            borderRadius: 11,
                            background: "rgba(37,99,235,0.1)",
                            display: "grid",
                            placeItems: "center",
                            color: "#2563EB",
                            flexShrink: 0,
                          }}
                        >
                          <FaCalendarDays />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, color: "#0F172A", fontSize: "0.92rem" }}>
                            {appointment.department || appointment.type}
                          </div>
                          <div style={{ fontSize: "0.79rem", color: "#64748B" }}>
                            {appointment.appointmentDate
                              ? new Date(appointment.appointmentDate).toLocaleDateString()
                              : appointment.date}{" "}
                            at {appointment.appointmentTime || appointment.time}
                          </div>
                          <div style={{ fontSize: "0.75rem", color: "#94A3B8" }}>
                            {appointment.hospitalName || appointment.hospital}
                          </div>
                        </div>
                      </div>
                      <StatusPill status={appointment.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          {/* Quick Care Shortcuts */}
          <div className="pt-card pt-card-pad">
            <h2 className="pt-card-title" style={{ marginBottom: 14 }}>
              Quick Care Actions
            </h2>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {[
                {
                  label: "Request Blood",
                  icon: <FaHeartPulse />,
                  color: RED,
                  path: "/blood-requests",
                },
                {
                  label: "Blood Banks",
                  icon: <FaMapLocationDot />,
                  color: "#2563EB",
                  path: "/nearby-blood-banks",
                },
                {
                  label: "My Reports",
                  icon: <FaFileMedical />,
                  color: "#059669",
                  path: "/my-reports",
                },
                {
                  label: "Medical Profile",
                  icon: <FaUserShield />,
                  color: "#7C3AED",
                  path: "/profile",
                },
              ].map((qa) => (
                <button
                  key={qa.label}
                  onClick={() => navigate(qa.path)}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-start",
                    gap: 8,
                    padding: "13px 14px",
                    borderRadius: 12,
                    border: "1px solid #E2E8F0",
                    background: "#F8FAFC",
                    cursor: "pointer",
                    textAlign: "left",
                    transition: "all 0.16s ease",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "#FFFFFF";
                    e.currentTarget.style.borderColor = qa.color;
                    e.currentTarget.style.transform = "translateY(-2px)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "#F8FAFC";
                    e.currentTarget.style.borderColor = "#E2E8F0";
                    e.currentTarget.style.transform = "translateY(0)";
                  }}
                >
                  <span
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 9,
                      background: `${qa.color}15`,
                      color: qa.color,
                      display: "grid",
                      placeItems: "center",
                      fontSize: "0.92rem",
                    }}
                  >
                    {qa.icon}
                  </span>
                  <span style={{ fontSize: "0.82rem", fontWeight: 700, color: "#0F172A" }}>
                    {qa.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Notifications */}
          <div className="pt-card">
            <div className="pt-card-head">
              <h2 className="pt-card-title">
                <FaBell style={{ color: RED }} /> Notifications
              </h2>
              <button className="pt-btn-link" onClick={() => navigate("/notifications")}>
                View All
              </button>
            </div>

            <div className="pt-card-pad">
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {notifications && notifications.length > 0 ? (
                  notifications.slice(0, 5).map((notification) => {
                    const isUnread = !notification.isRead && !notification.read;
                    return (
                      <div
                        key={notification._id || notification.id}
                        onClick={() => navigate("/notifications")}
                        style={{
                          padding: "13px 14px",
                          background: isUnread ? "rgba(196,18,48,0.045)" : "#F8FAFC",
                          borderRadius: 12,
                          border: isUnread ? `1px solid rgba(196,18,48,0.28)` : "1px solid #E2E8F0",
                          display: "flex",
                          gap: 11,
                          alignItems: "flex-start",
                          cursor: "pointer",
                          transition: "background 0.15s ease",
                        }}
                      >
                        <div
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: "50%",
                            background: isUnread ? RED : "#94A3B8",
                            flexShrink: 0,
                            marginTop: 6,
                          }}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p
                            style={{
                              fontSize: "0.85rem",
                              color: "#0F172A",
                              fontWeight: 700,
                              margin: "0 0 3px 0",
                            }}
                          >
                            {notification.title}
                          </p>
                          <p
                            style={{
                              fontSize: "0.8rem",
                              color: "#475569",
                              margin: "0 0 5px 0",
                              lineHeight: 1.4,
                            }}
                          >
                            {notification.message}
                          </p>
                          <span style={{ fontSize: "0.72rem", color: "#94A3B8", fontWeight: 500 }}>
                            {notification.createdAt
                              ? new Date(notification.createdAt).toLocaleDateString([], {
                                  month: "short",
                                  day: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : notification.time || "Recently"}
                          </span>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div
                    style={{
                      padding: "28px 12px",
                      textAlign: "center",
                      color: "#64748B",
                      fontSize: "0.86rem",
                    }}
                  >
                    No notifications right now
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </PatientLayout>
  );
}

export default PatientDashboard;

