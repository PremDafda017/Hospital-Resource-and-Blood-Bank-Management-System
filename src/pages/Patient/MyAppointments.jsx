import React, { useState, useEffect } from "react";
import { useUser } from "@clerk/clerk-react";
import { useNavigate } from "react-router-dom";
import {
  FaCalendarDays,
  FaEye,
  FaXmark,
  FaDownload,
  FaCircleCheck,
  FaClock,
  FaCircleXmark,
  FaTriangleExclamation,
  FaPlus,
} from "react-icons/fa6";
import { useNotification } from "../../contexts/NotificationContext";
import PatientLayout from "./PatientLayout";

const RED = "#1769AA";

function MyAppointments() {
  const { user } = useUser();
  const navigate = useNavigate();
  const { showNotification, refreshTrigger } = useNotification();
  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState([]);
  const [filterStatus, setFilterStatus] = useState("All");
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [cancellationReason, setCancellationReason] = useState("");
  const [showViewModal, setShowViewModal] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);

  useEffect(() => {
    if (user?.id) {
      const loadAppointments = async () => {
        try {
          const response = await fetch(
            `https://hospital-resource-and-blood-bank.onrender.com/api/appointments/patient/${user.id}`
          );
          if (response.ok) {
            const data = await response.json();
            setAppointments(data);
          }
        } catch (error) {
          console.error("Error loading appointments:", error);
        }
        setLoading(false);
      };
      loadAppointments();

      // Real-time auto-refresh event listener
      const handleAutoRefresh = () => {
        loadAppointments();
      };
      window.addEventListener("hemocare:refresh-data", handleAutoRefresh);
      window.addEventListener("hemocare:status-updated", handleAutoRefresh);

      // 15s background polling safeguard
      const poll = setInterval(loadAppointments, 15000);

      return () => {
        clearInterval(poll);
        window.removeEventListener("hemocare:refresh-data", handleAutoRefresh);
        window.removeEventListener("hemocare:status-updated", handleAutoRefresh);
      };
    } else {
      setLoading(false);
    }
  }, [user, refreshTrigger]);

  const handleCancelClick = (appointment) => {
    setSelectedAppointment(appointment);
    setShowCancelModal(true);
  };

  const handleCancelConfirm = async () => {
    setModalLoading(true);
    try {
      const response = await fetch(
        `https://hospital-resource-and-blood-bank.onrender.com/api/appointments/${selectedAppointment._id}/cancel`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            cancelledBy: user.id,
            cancellationReason: cancellationReason || "Cancelled by patient",
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to cancel appointment");
      }

      // Show success notification
      showNotification({
        type: "warning",
        title: "Appointment Cancelled",
        message: "Your appointment has been cancelled successfully",
        duration: 4000,
        playSound: true,
      });

      // Reload appointments
      const reloadResponse = await fetch(
        `https://hospital-resource-and-blood-bank.onrender.com/api/appointments/patient/${user.id}`
      );
      if (reloadResponse.ok) {
        const reloadData = await reloadResponse.json();
        setAppointments(reloadData);
      }

      setShowCancelModal(false);
      setCancellationReason("");
      setSelectedAppointment(null);
    } catch (error) {
      showNotification({
        type: "error",
        title: "Cancellation Failed",
        message: error.message || "Failed to cancel appointment",
        duration: 4000,
        playSound: true,
      });
    } finally {
      setModalLoading(false);
    }
  };

  const handleViewClick = (appointment) => {
    setSelectedAppointment(appointment);
    setShowViewModal(true);
  };

  const handleDownloadPrescription = (appointment) => {
    if (appointment.prescription && appointment.prescription.diagnosis) {
      alert(
        `Prescription for ${appointment.appointmentNumber}:\n\nDiagnosis: ${
          appointment.prescription.diagnosis
        }\nNotes: ${
          appointment.prescription.notes
        }\n\nMedicines: ${appointment.prescription.medicines
          .map((m) => `${m.name} - ${m.dosage}`)
          .join("\n")}`
      );
    } else {
      alert("No prescription available for this appointment yet.");
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "Pending":
        return { bg: "#FEF3C7", color: "#D97706" };
      case "Approved":
        return { bg: "#DBEAFE", color: "#2563EB" };
      case "Completed":
        return { bg: "#DCFCE7", color: "#16A34A" };
      case "Rejected":
        return { bg: "#FEE2E2", color: "#DC2626" };
      case "Cancelled":
        return { bg: "#FEE2E2", color: "#DC2626" };
      default:
        return { bg: "#F3F4F6", color: "#6B7280" };
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case "Pending":
        return <FaClock />;
      case "Approved":
      case "Completed":
        return <FaCircleCheck />;
      case "Rejected":
      case "Cancelled":
        return <FaCircleXmark />;
      default:
        return <FaTriangleExclamation />;
    }
  };

  const filteredAppointments = appointments.filter((appointment) => {
    if (filterStatus === "All") return true;
    return appointment.status === filterStatus;
  });

  const statusOptions = ["All", "Pending", "Approved", "Completed", "Rejected", "Cancelled"];

  return (
    <PatientLayout
      active="my-appointments"
      title="My Appointments"
      subtitle="View, inspect, and manage your medical appointment history"
      headerActions={
        <button className="pt-btn-primary" onClick={() => navigate("/appointments")}>
          <FaPlus /> <span>Book New Appointment</span>
        </button>
      }
    >
      {/* Status Pill Filter Bar */}
      <div
        className="pt-card"
        style={{
          padding: "14px 20px",
          marginBottom: 22,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontSize: "0.84rem", fontWeight: 700, color: "#0F172A", marginRight: 4 }}>
            Status:
          </span>
          {statusOptions.map((st) => {
            const isActive = filterStatus === st;
            return (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                style={{
                  padding: "7px 14px",
                  borderRadius: 999,
                  border: isActive ? "none" : "1px solid #E2E8F0",
                  background: isActive
                    ? "#1769AA"
                    : "#F5F9FD",
                  color: isActive ? "#FFFFFF" : "#334155",
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  transition: "all 0.15s",
                }}
              >
                {st}
              </button>
            );
          })}
        </div>

        <span style={{ fontSize: "0.82rem", fontWeight: 600, color: "#64748B" }}>
          {filteredAppointments.length} appointment{filteredAppointments.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Appointments Table / Empty / Loader */}
      {loading ? (
        <div className="pt-card" style={{ textAlign: "center", padding: "64px 24px", color: "#64748B" }}>
          <div className="pt-spinner" style={{ margin: "0 auto 14px" }} />
          Loading appointments...
        </div>
      ) : filteredAppointments.length === 0 ? (
        <div className="pt-card" style={{ padding: "64px 24px", textAlign: "center" }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 18,
              background: "rgba(37,99,235,0.08)",
              color: "#2563EB",
              display: "grid",
              placeItems: "center",
              fontSize: "1.6rem",
              margin: "0 auto 16px",
            }}
          >
            <FaCalendarDays />
          </div>
          <h3 style={{ fontSize: "1.2rem", fontWeight: 800, color: "#0F172A", margin: "0 0 8px" }}>
            No Appointments Found
          </h3>
          <p style={{ color: "#64748B", margin: "0 0 22px", fontSize: "0.92rem" }}>
            {filterStatus === "All"
              ? "You haven't booked any appointments yet."
              : `No appointments with status "${filterStatus}".`}
          </p>
          <button className="pt-btn-primary" onClick={() => navigate("/appointments")}>
            <FaCalendarDays /> Book Your First Appointment
          </button>
        </div>
      ) : (
        <div className="pt-card" style={{ overflow: "hidden" }}>
          <div className="pt-table-wrap">
            <table className="pt-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Doctor</th>
                  <th>Hospital</th>
                  <th>Department</th>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAppointments.map((appointment) => {
                  const statusColor = getStatusColor(appointment.status);
                  const statusIcon = getStatusIcon(appointment.status);

                  return (
                    <tr key={appointment._id}>
                      <td
                        style={{
                          fontWeight: 700,
                          color: "#0F172A",
                          fontFamily: "'JetBrains Mono', monospace",
                        }}
                      >
                        #{appointment.appointmentNumber}
                      </td>
                      <td style={{ fontWeight: 600 }}>
                        {appointment.doctorName || "Not Assigned"}
                      </td>
                      <td>{appointment.hospitalName}</td>
                      <td>{appointment.department}</td>
                      <td>{new Date(appointment.appointmentDate).toLocaleDateString()}</td>
                      <td>{appointment.appointmentTime}</td>
                      <td>
                        <span
                          style={{
                            padding: "5px 11px",
                            borderRadius: 999,
                            background: statusColor.bg,
                            color: statusColor.color,
                            fontSize: "0.74rem",
                            fontWeight: 700,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {statusIcon} {appointment.status}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 8 }}>
                          <button
                            className="pt-btn-secondary"
                            style={{ padding: "6px 12px", fontSize: "0.8rem" }}
                            onClick={() => handleViewClick(appointment)}
                            title="View Details"
                          >
                            <FaEye /> View
                          </button>
                          {appointment.status === "Pending" && (
                            <button
                              className="pt-btn-secondary"
                              style={{
                                padding: "6px 12px",
                                fontSize: "0.8rem",
                                color: RED,
                                borderColor: "#FECACA",
                                background: "#FEF2F2",
                              }}
                              onClick={() => handleCancelClick(appointment)}
                              title="Cancel Appointment"
                            >
                              <FaXmark /> Cancel
                            </button>
                          )}
                          {appointment.status === "Completed" && appointment.prescription && (
                            <button
                              className="pt-btn-secondary"
                              style={{ padding: "6px 12px", fontSize: "0.8rem" }}
                              onClick={() => handleDownloadPrescription(appointment)}
                              title="Download Prescription"
                            >
                              <FaDownload /> Prescription
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Cancel Modal */}
      {showCancelModal && selectedAppointment && (
        <div className="pt-modal-backdrop" onClick={() => setShowCancelModal(false)}>
          <div className="pt-modal" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontSize: "1.25rem", fontWeight: 800, color: "#0F172A", margin: "0 0 10px" }}>
              Cancel Appointment
            </h2>
            <p style={{ fontSize: "0.94rem", color: "#475569", margin: "0 0 18px", lineHeight: 1.5 }}>
              Are you sure you want to cancel appointment{" "}
              <strong>#{selectedAppointment.appointmentNumber}</strong>?
            </p>
            <div style={{ marginBottom: 22 }}>
              <label
                style={{
                  display: "block",
                  fontSize: "0.85rem",
                  fontWeight: 700,
                  color: "#0F172A",
                  marginBottom: 8,
                }}
              >
                Reason for cancellation (optional)
              </label>
              <textarea
                className="pt-textarea"
                value={cancellationReason}
                onChange={(e) => setCancellationReason(e.target.value)}
                rows={3}
                placeholder="Why are you cancelling this appointment?"
              />
            </div>
            <div style={{ display: "flex", gap: 12 }}>
              <button
                className="pt-btn-primary"
                style={{ flex: 1 }}
                onClick={handleCancelConfirm}
                disabled={modalLoading}
              >
                {modalLoading ? "Cancelling..." : "Yes, Cancel"}
              </button>
              <button
                className="pt-btn-secondary"
                style={{ flex: 1 }}
                onClick={() => setShowCancelModal(false)}
                disabled={modalLoading}
              >
                No, Keep It
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Details Modal */}
      {showViewModal && selectedAppointment && (
        <div className="pt-modal-backdrop" onClick={() => setShowViewModal(false)}>
          <div className="pt-modal" style={{ maxWidth: 580 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <h2 style={{ fontSize: "1.3rem", fontWeight: 800, color: "#0F172A", margin: 0 }}>
                Appointment Details
              </h2>
              <button className="pt-icon-btn" onClick={() => setShowViewModal(false)}>
                <FaXmark />
              </button>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 12,
                marginBottom: 18,
              }}
            >
              {[
                { label: "Appointment ID", value: `#${selectedAppointment.appointmentNumber}` },
                { label: "Priority", value: selectedAppointment.priority },
                { label: "Hospital", value: selectedAppointment.hospitalName },
                { label: "Doctor", value: selectedAppointment.doctorName || "Not Assigned" },
                { label: "Department", value: selectedAppointment.department },
                { label: "Speciality", value: selectedAppointment.speciality },
              ].map((item) => (
                <div
                  key={item.label}
                  style={{
                    padding: "12px 14px",
                    background: "#F8FAFC",
                    borderRadius: 11,
                    border: "1px solid #E2E8F0",
                  }}
                >
                  <div style={{ fontSize: "0.75rem", color: "#64748B", marginBottom: 3 }}>
                    {item.label}
                  </div>
                  <div style={{ fontSize: "0.9rem", fontWeight: 700, color: "#0F172A" }}>
                    {item.value}
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{
                padding: "12px 14px",
                background: "#F8FAFC",
                borderRadius: 11,
                border: "1px solid #E2E8F0",
                marginBottom: 12,
              }}
            >
              <div style={{ fontSize: "0.75rem", color: "#64748B", marginBottom: 3 }}>Date & Time</div>
              <div style={{ fontSize: "0.92rem", fontWeight: 700, color: "#0F172A" }}>
                {new Date(selectedAppointment.appointmentDate).toLocaleDateString()} at{" "}
                {selectedAppointment.appointmentTime}
              </div>
            </div>

            <div
              style={{
                padding: "12px 14px",
                background: "#F8FAFC",
                borderRadius: 11,
                border: "1px solid #E2E8F0",
                marginBottom: 12,
              }}
            >
              <div style={{ fontSize: "0.75rem", color: "#64748B", marginBottom: 3 }}>Reason</div>
              <div style={{ fontSize: "0.9rem", color: "#0F172A" }}>
                {selectedAppointment.reason}
              </div>
            </div>

            <div
              style={{
                padding: "12px 14px",
                background: "#F8FAFC",
                borderRadius: 11,
                border: "1px solid #E2E8F0",
                marginBottom: 16,
              }}
            >
              <div style={{ fontSize: "0.75rem", color: "#64748B", marginBottom: 3 }}>Symptoms</div>
              <div style={{ fontSize: "0.9rem", color: "#0F172A" }}>
                {selectedAppointment.symptoms || "Not specified"}
              </div>
            </div>

            {selectedAppointment.prescription && selectedAppointment.prescription.diagnosis && (
              <div
                style={{
                  marginBottom: 16,
                  padding: "16px",
                  background: "#EFF6FF",
                  border: "1px solid #BFDBFE",
                  borderRadius: 12,
                }}
              >
                <p style={{ fontSize: "0.85rem", color: "#1E40AF", margin: "0 0 8px", fontWeight: 700 }}>
                  Prescription
                </p>
                <p style={{ fontSize: "0.88rem", color: "#0F172A", margin: "0 0 8px" }}>
                  <strong>Diagnosis:</strong> {selectedAppointment.prescription.diagnosis}
                </p>
                {selectedAppointment.prescription.medicines.length > 0 && (
                  <div>
                    <p style={{ fontSize: "0.85rem", color: "#0F172A", margin: "0 0 4px", fontWeight: 700 }}>
                      Medicines:
                    </p>
                    {selectedAppointment.prescription.medicines.map((med, index) => (
                      <p key={index} style={{ fontSize: "0.85rem", color: "#334155", margin: "0 0 4px" }}>
                        • {med.name} - {med.dosage} ({med.duration})
                      </p>
                    ))}
                  </div>
                )}
                {selectedAppointment.prescription.notes && (
                  <p style={{ fontSize: "0.85rem", color: "#334155", margin: "8px 0 0" }}>
                    <strong>Notes:</strong> {selectedAppointment.prescription.notes}
                  </p>
                )}
              </div>
            )}

            {selectedAppointment.followUpDate && (
              <div style={{ marginBottom: 16 }}>
                <p style={{ fontSize: "0.82rem", color: "#64748B", margin: "0 0 4px" }}>Follow-up Date</p>
                <p style={{ fontSize: "0.95rem", color: "#0F172A", fontWeight: 700, margin: 0 }}>
                  {new Date(selectedAppointment.followUpDate).toLocaleDateString()}
                </p>
              </div>
            )}

            <button
              className="pt-btn-secondary"
              style={{ width: "100%" }}
              onClick={() => setShowViewModal(false)}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </PatientLayout>
  );
}

export default MyAppointments;

