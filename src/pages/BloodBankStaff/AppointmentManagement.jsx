import React, { useState, useEffect } from "react";
import { useUser } from "@clerk/clerk-react";
import { motion } from "framer-motion";
import { useResponsive } from "../../utils/responsiveDesign";
import {
  FaCalendarCheck,
  FaMagnifyingGlass,
  FaCheck,
  FaXmark,
  FaClock,
  FaCircleInfo,
  FaLocationDot,
  FaStethoscope,
  FaCircleCheck,
  FaFloppyDisk,
} from "react-icons/fa6";
import BloodBankLayout, { BloodBankLoader } from "./BloodBankLayout";

const RED = "#1769AA";
const DANGER = "#DC3545";
const GREEN = "#16803D";
const BLUE = "#1769AA";
const YELLOW = "#B45309";
const NAVY2 = "#102A43";
const SLATE = "#243447";
const SLATE_L = "#64748B";
const BORDER = "#E5EAF0";
const SMOKE = "#F5F9FD";
const WHITE = "#FFFFFF";

const BG_COLOR = {
  "A+": "#16803D",
  "A-": "#15803D",
  "B+": "#1769AA",
  "B-": "#124A78",
  "AB+": "#0D9488",
  "AB-": "#0F766E",
  "O+": "#B45309",
  "O-": "#DC3545"
};

function AppointmentManagement() {
  const { user } = useUser();
  const screenSize = useResponsive();
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [completionNotes, setCompletionNotes] = useState("");
  const [unitsCollected, setUnitsCollected] = useState("1");

  const isMobile = screenSize === 'xs' || screenSize === 'sm';
  const isTablet = screenSize === 'md';

  useEffect(() => {
    loadAppointments();

    const handleRefresh = () => {
      loadAppointments();
    };

    window.addEventListener("hemocare:refresh-data", handleRefresh);
    window.addEventListener("hemocare:status-updated", handleRefresh);

    const poll = setInterval(loadAppointments, 15000);

    return () => {
      clearInterval(poll);
      window.removeEventListener("hemocare:refresh-data", handleRefresh);
      window.removeEventListener("hemocare:status-updated", handleRefresh);
    };
  }, []);

  const loadAppointments = async () => {
    try {
      const response = await fetch(`https://hospital-resource-and-blood-bank.onrender.com/api/bloodbank/appointments`);
      if (response.ok) {
        const data = await response.json();
        setAppointments(data);
      }
      setLoading(false);
    } catch (error) {
      console.error("Error loading appointments:", error);
      setLoading(false);
    }
  };

  const handleCompleteDonation = async () => {
    try {
      const response = await fetch(`https://hospital-resource-and-blood-bank.onrender.com/api/bloodbank/appointments/${selectedAppointment._id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          completedBy: user?.id,
          completedDate: new Date().toISOString(),
          notes: completionNotes,
          unitsCollected: parseInt(unitsCollected),
        }),
      });
      if (response.ok) {
        setAppointments(appointments.map(apt => 
          apt._id === selectedAppointment._id ? { ...apt, status: "Completed" } : apt
        ));
        setShowCompleteModal(false);
        setSelectedAppointment(null);
        setCompletionNotes("");
        setUnitsCollected("1");
      }
    } catch (error) {
      console.error("Error completing donation:", error);
    }
  };

  const handleCancelAppointment = async (appointmentId) => {
    if (!window.confirm("Are you sure you want to cancel this appointment?")) return;
    
    try {
      const response = await fetch(`https://hospital-resource-and-blood-bank.onrender.com/api/bloodbank/appointments/${appointmentId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (response.ok) {
        setAppointments(appointments.map(apt => 
          apt._id === appointmentId ? { ...apt, status: "Cancelled" } : apt
        ));
      }
    } catch (error) {
      console.error("Error cancelling appointment:", error);
    }
  };

  const StatusBadge = ({ status }) => {
    const styles = {
      Approved: { bg: `${GREEN}15`, color: GREEN, icon: <FaCheck /> },
      Completed: { bg: `${BLUE}15`, color: BLUE, icon: <FaCircleCheck /> },
      Cancelled: { bg: `${DANGER}15`, color: DANGER, icon: <FaXmark /> },
      Pending: { bg: `${YELLOW}15`, color: YELLOW, icon: <FaClock /> },
    };
    const style = styles[status] || styles.Pending;

    return (
      <div style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        padding: "6px 12px",
        borderRadius: 20,
        background: style.bg,
        color: style.color,
        fontSize: "0.85rem",
        fontWeight: 600,
      }}>
        {style.icon}
        {status}
      </div>
    );
  };

  const filteredAppointments = appointments.filter(apt => {
    const matchesSearch = 
      apt.donorName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      apt.bloodGroup?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      apt.bloodBankName?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = filterStatus === "all" || apt.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  if (loading) {
    return (
      <BloodBankLayout
        active="appointment-management"
        title="Appointment Management"
        subtitle="Manage approved blood donation appointments"
        breadcrumbs={[{ label: "Blood Bank", path: "/bloodbank-dashboard" }, { label: "Appointments" }]}
      >
        <BloodBankLoader message="Loading appointments..." />
      </BloodBankLayout>
    );
  }

  return (
    <BloodBankLayout
      active="appointment-management"
      title="Appointment Management"
      subtitle="Manage approved blood donation appointments"
      breadcrumbs={[{ label: "Blood Bank", path: "/bloodbank-dashboard" }, { label: "Appointments" }]}
    >
        <div style={{ padding: 0 }}>
          {/* Stats */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              display: "grid",
              gridTemplateColumns: isMobile ? "1fr" : isTablet ? "repeat(2, 1fr)" : "repeat(auto-fit, minmax(200px, 1fr))",
              gap: 20,
              marginBottom: 32,
            }}
          >
            <div style={{
              background: WHITE,
              borderRadius: 12,
              border: `1px solid ${BORDER}`,
              padding: "24px",
              textAlign: "center",
            }}>
              <div style={{ fontSize: "2.5rem", fontWeight: 800, color: GREEN, marginBottom: 8 }}>
                {appointments.filter(a => a.status === "Approved").length}
              </div>
              <div style={{ fontSize: "0.9rem", color: SLATE_L, fontWeight: 500 }}>
                Approved Appointments
              </div>
            </div>
            <div style={{
              background: WHITE,
              borderRadius: 12,
              border: `1px solid ${BORDER}`,
              padding: "24px",
              textAlign: "center",
            }}>
              <div style={{ fontSize: "2.5rem", fontWeight: 800, color: BLUE, marginBottom: 8 }}>
                {appointments.filter(a => a.status === "Completed").length}
              </div>
              <div style={{ fontSize: "0.9rem", color: SLATE_L, fontWeight: 500 }}>
                Completed Donations
              </div>
            </div>
            <div style={{
              background: WHITE,
              borderRadius: 12,
              border: `1px solid ${BORDER}`,
              padding: "24px",
              textAlign: "center",
            }}>
              <div style={{ fontSize: "2.5rem", fontWeight: 800, color: YELLOW, marginBottom: 8 }}>
                {appointments.filter(a => a.status === "Approved").length}
              </div>
              <div style={{ fontSize: "0.9rem", color: SLATE_L, fontWeight: 500 }}>
                Pending Completion
              </div>
            </div>
            <div style={{
              background: WHITE,
              borderRadius: 12,
              border: `1px solid ${BORDER}`,
              padding: "24px",
              textAlign: "center",
            }}>
              <div style={{ fontSize: "2.5rem", fontWeight: 800, color: RED, marginBottom: 8 }}>
                {appointments.filter(a => a.status === "Cancelled").length}
              </div>
              <div style={{ fontSize: "0.9rem", color: SLATE_L, fontWeight: 500 }}>
                Cancelled
              </div>
            </div>
          </motion.div>

          {/* Search and Filters */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              background: WHITE,
              borderRadius: 12,
              border: `1px solid ${BORDER}`,
              padding: "20px",
              marginBottom: 24,
              display: "flex",
              gap: 16,
              flexWrap: "wrap",
              alignItems: "center",
            }}
          >
            <div style={{ flex: 1, minWidth: 250, position: "relative" }}>
              <FaMagnifyingGlass style={{
                position: "absolute",
                left: 12,
                top: "50%",
                transform: "translateY(-50%)",
                color: SLATE_L,
              }} />
              <input
                type="text"
                placeholder="Search by donor name, blood group, or location..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: "100%",
                  padding: "12px 12px 12px 40px",
                  borderRadius: 8,
                  border: `1px solid ${BORDER}`,
                  fontSize: "0.95rem",
                  outline: "none",
                }}
              />
            </div>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              style={{
                padding: "12px 16px",
                borderRadius: 8,
                border: `1px solid ${BORDER}`,
                fontSize: "0.95rem",
                background: WHITE,
                color: NAVY2,
                cursor: "pointer",
              }}
            >
              <option value="all">All Status</option>
              <option value="Approved">Approved</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </motion.div>

          {/* Appointment List */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {filteredAppointments.length === 0 ? (
              <div style={{
                background: WHITE,
                borderRadius: 12,
                border: `1px solid ${BORDER}`,
                padding: "60px 20px",
                textAlign: "center",
                color: SLATE_L,
              }}>
                <FaCalendarCheck style={{ fontSize: "3rem", marginBottom: 16, opacity: 0.3 }} />
                <p style={{ fontSize: "1rem" }}>No appointments found</p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {filteredAppointments.map((appointment, index) => (
                  <motion.div
                    key={appointment._id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                    style={{
                      background: WHITE,
                      borderRadius: 12,
                      border: `1px solid ${BORDER}`,
                      padding: "24px",
                      display: "flex",
                      alignItems: "center",
                      gap: 24,
                    }}
                  >
                    <div style={{
                      width: 60,
                      height: 60,
                      borderRadius: "50%",
                      background: `${BG_COLOR[appointment.bloodGroup] || RED}15`,
                      color: BG_COLOR[appointment.bloodGroup] || RED,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "1.2rem",
                      fontWeight: 700,
                    }}>
                      {appointment.bloodGroup}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
                        <h3 style={{ fontSize: "1.1rem", fontWeight: 700, color: NAVY2, margin: 0 }}>
                          {appointment.donorName}
                        </h3>
                        <StatusBadge status={appointment.status} />
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 20, color: SLATE_L, fontSize: "0.9rem", marginBottom: 4 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <FaCalendarCheck />
                          {new Date(appointment.preferredDate).toLocaleDateString()} at {appointment.preferredTime}
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <FaLocationDot />
                          {appointment.location}
                        </div>
                      </div>
                      {appointment.doctor && (
                        <div style={{ display: "flex", alignItems: "center", gap: 6, color: SLATE_L, fontSize: "0.9rem" }}>
                          <FaStethoscope />
                          Dr. {appointment.doctor}
                        </div>
                      )}
                    </div>
                    {appointment.status === "Approved" && (
                      <div style={{ display: "flex", gap: 12 }}>
                        <button
                          onClick={() => {
                            setSelectedAppointment(appointment);
                            setShowCompleteModal(true);
                          }}
                          style={{
                            padding: "10px 20px",
                            background: GREEN,
                            color: WHITE,
                            border: "none",
                            borderRadius: 8,
                            fontSize: "0.9rem",
                            fontWeight: 600,
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                          }}
                        >
                          <FaFloppyDisk /> Complete
                        </button>
                        <button
                          onClick={() => handleCancelAppointment(appointment._id)}
                          style={{
                            padding: "10px 20px",
                            background: RED,
                            color: WHITE,
                            border: "none",
                            borderRadius: 8,
                            fontSize: "0.9rem",
                            fontWeight: 600,
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                          }}
                        >
                          <FaXmark /> Cancel
                        </button>
                      </div>
                    )}
                  </motion.div>
                ))}
              </div>
            )}
          </motion.div>
        </div>

      {/* Complete Donation Modal */}
      {showCompleteModal && selectedAppointment && (
        <div style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: "rgba(0,0,0,0.5)",
          zIndex: 2000,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 20,
        }}>
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            style={{
              background: WHITE,
              borderRadius: 16,
              maxWidth: 500,
              width: "100%",
              padding: "32px",
            }}
          >
            <h2 style={{ fontSize: "1.5rem", fontWeight: 700, color: NAVY2, marginBottom: 24 }}>
              Complete Donation
            </h2>

            <div style={{
              padding: "16px",
              background: `${GREEN}10`,
              borderRadius: 8,
              border: `1px solid ${GREEN}30`,
              marginBottom: 24,
            }}>
              <div style={{ fontSize: "0.9rem", color: SLATE, marginBottom: 8 }}>
                <strong>Donor:</strong> {selectedAppointment.donorName}
              </div>
              <div style={{ fontSize: "0.9rem", color: SLATE, marginBottom: 8 }}>
                <strong>Blood Group:</strong> {selectedAppointment.bloodGroup}
              </div>
              <div style={{ fontSize: "0.9rem", color: SLATE }}>
                <strong>Appointment:</strong> {new Date(selectedAppointment.preferredDate).toLocaleDateString()} at {selectedAppointment.preferredTime}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div>
                <label style={{ display: "block", fontWeight: 600, fontSize: "0.9rem", color: SLATE, marginBottom: 8 }}>
                  Units Collected *
                </label>
                <input
                  type="number"
                  value={unitsCollected}
                  onChange={(e) => setUnitsCollected(e.target.value)}
                  min="1"
                  max="2"
                  style={{
                    width: "100%",
                    padding: "12px",
                    borderRadius: 8,
                    border: `1px solid ${BORDER}`,
                    fontSize: "0.95rem",
                  }}
                  required
                />
              </div>

              <div>
                <label style={{ display: "block", fontWeight: 600, fontSize: "0.9rem", color: SLATE, marginBottom: 8 }}>
                  Notes (Optional)
                </label>
                <textarea
                  value={completionNotes}
                  onChange={(e) => setCompletionNotes(e.target.value)}
                  placeholder="Any additional notes about the donation..."
                  style={{
                    width: "100%",
                    padding: "12px",
                    borderRadius: 8,
                    border: `1px solid ${BORDER}`,
                    fontSize: "0.95rem",
                    minHeight: 80,
                    resize: "vertical",
                  }}
                />
              </div>

              <div style={{
                padding: "12px",
                background: `${BLUE}10`,
                borderRadius: 8,
                border: `1px solid ${BLUE}30`,
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.9rem", color: NAVY2 }}>
                  <FaCircleInfo style={{ color: BLUE }} />
                  <span>A certificate will be automatically generated for the donor upon completion.</span>
                </div>
              </div>

              <div style={{ display: "flex", gap: 12, marginTop: 8 }}>
                <button
                  onClick={() => {
                    setShowCompleteModal(false);
                    setSelectedAppointment(null);
                    setCompletionNotes("");
                    setUnitsCollected("1");
                  }}
                  style={{
                    flex: 1,
                    padding: "12px",
                    background: SMOKE,
                    color: NAVY2,
                    border: `1px solid ${BORDER}`,
                    borderRadius: 8,
                    fontSize: "0.95rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleCompleteDonation}
                  style={{
                    flex: 1,
                    padding: "12px",
                    background: GREEN,
                    color: WHITE,
                    border: "none",
                    borderRadius: 8,
                    fontSize: "0.95rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Complete Donation
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </BloodBankLayout>
  );
}

export default AppointmentManagement;
