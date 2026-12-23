import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useUser } from "@clerk/clerk-react";
import {
  FaBuilding,
  FaCalendarCheck,
  FaClock,
  FaPhoneVolume,
  FaPlus,
  FaUserCheck,
  FaUserDoctor,
  FaUserNurse,
  FaXmark,
} from "react-icons/fa6";
import RolePortalLayout from "../../components/clinical/RolePortalLayout";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  StatCard,
  StatusBadge,
} from "../../components/clinical/ClinicalPrimitives";
import "../../components/clinical/ClinicalModules.css";
import { apiFetch } from "../../utils/apiConfig";
import { useNotifications } from "../../contexts/NotificationContext";

const ROLE_OPTIONS = [
  { value: "doctor", label: "Doctor" },
  { value: "nurse", label: "Nurse" },
  { value: "hospital_staff", label: "Hospital Staff" },
  { value: "receptionist", label: "Receptionist" },
  { value: "hospital_admin", label: "Hospital Admin" },
];

export default function HospitalOperations() {
  const { user } = useUser();
  const { subscribeDataRefresh } = useNotifications();
  const userRole = String(
    user?.unsafeMetadata?.role || user?.publicMetadata?.role || localStorage.getItem("userRole") || ""
  )
    .toLowerCase()
    .trim();
  const canAdminister = ["super_admin", "admin", "hospital_admin", "hospital_staff", "hospital"].includes(userRole);

  const [activeTab, setActiveTab] = useState("staff");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const [departments, setDepartments] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [leaves, setLeaves] = useState([]);

  const [deptFilter, setDeptFilter] = useState("");
  const [onCallOnly, setOnCallOnly] = useState(false);

  // Modals
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [showDeptModal, setShowDeptModal] = useState(false);
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [staffForm, setStaffForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    department: "General Medicine",
    role: "doctor",
    designation: "",
    isAvailableForEmergencyCall: false,
  });

  const [deptForm, setDeptForm] = useState({
    name: "",
    code: "",
    headDoctorName: "",
    contactExtension: "",
    description: "",
  });

  const [shiftForm, setShiftForm] = useState({
    staffId: "",
    department: "Emergency",
    shiftDate: new Date().toISOString().split("T")[0],
    shiftType: "Morning",
    startTime: "08:00",
    endTime: "16:00",
    assignedWard: "Ward A",
  });

  const [leaveForm, setLeaveForm] = useState({
    leaveType: "Annual",
    department: "General Medicine",
    startDate: new Date().toISOString().split("T")[0],
    endDate: new Date().toISOString().split("T")[0],
    reason: "",
  });

  const fetchAll = useCallback(async () => {
    setError("");
    try {
      const [deptRes, staffRes, shiftRes, leaveRes] = await Promise.all([
        apiFetch("/api/hospital/departments"),
        apiFetch("/api/hospital/staff"),
        apiFetch("/api/hospital/shifts"),
        apiFetch("/api/hospital/leaves"),
      ]);

      const [dData, stData, shData, lvData] = await Promise.all([
        deptRes.json().catch(() => ({})),
        staffRes.json().catch(() => ({})),
        shiftRes.json().catch(() => ({})),
        leaveRes.json().catch(() => ({})),
      ]);

      if (!staffRes.ok && staffRes.status === 403) {
        setError("Your current role does not have permission to view hospital workforce records.");
        setLoading(false);
        return;
      }

      setDepartments(dData.departments || []);
      setStaffList(stData.staff || []);
      setShifts(shData.shifts || []);
      setLeaves(lvData.leaves || []);
    } catch (err) {
      setError("Failed to load hospital operations data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    if (!subscribeDataRefresh) return undefined;
    return subscribeDataRefresh((evt) => {
      if (["staff", "shifts", "leaves", "departments"].includes(evt?.entity)) {
        fetchAll();
      }
    });
  }, [subscribeDataRefresh, fetchAll]);

  const filteredStaff = useMemo(() => {
    return staffList.filter((s) => {
      if (deptFilter && s.department !== deptFilter) return false;
      if (onCallOnly && !s.isAvailableForEmergencyCall) return false;
      return true;
    });
  }, [staffList, deptFilter, onCallOnly]);

  const onCallCount = useMemo(
    () => staffList.filter((s) => s.isAvailableForEmergencyCall).length,
    [staffList]
  );

  const pendingLeavesCount = useMemo(
    () => leaves.filter((l) => l.status === "Pending").length,
    [leaves]
  );

  const showToast = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback({ type: "", text: "" }), 5000);
  };

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/hospital/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(staffForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to register staff member");
      showToast("success", `Staff registered with Employee ID ${data.staff?.employeeId || "assigned"}.`);
      setShowStaffModal(false);
      setStaffForm({
        fullName: "",
        email: "",
        phone: "",
        department: "General Medicine",
        role: "doctor",
        designation: "",
        isAvailableForEmergencyCall: false,
      });
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleOnCall = async (member) => {
    try {
      const res = await apiFetch(`/api/hospital/staff/${member._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAvailableForEmergencyCall: !member.isAvailableForEmergencyCall }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not update on-call status");
      showToast("success", `${member.fullName} updated (${!member.isAvailableForEmergencyCall ? "On-Call Active" : "Off-Call"}).`);
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    }
  };

  const handleMarkAttendance = async (member) => {
    try {
      const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const res = await apiFetch(`/api/hospital/staff/${member._id}/attendance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: new Date().toISOString().split("T")[0],
          status: "Present",
          checkInTime: nowTime,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not record attendance");
      showToast("success", `Checked in ${member.fullName} at ${nowTime}.`);
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    }
  };

  const handleCreateDept = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/hospital/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(deptForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to add department");
      showToast("success", `Department "${data.department?.name}" created.`);
      setShowDeptModal(false);
      setDeptForm({ name: "", code: "", headDoctorName: "", contactExtension: "", description: "" });
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateShift = async (e) => {
    e.preventDefault();
    const chosenStaff = staffList.find((s) => s._id === shiftForm.staffId);
    if (!chosenStaff) {
      showToast("error", "Please select a staff member for the shift.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/hospital/shifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...shiftForm,
          staffClerkId: chosenStaff.clerkId,
          staffName: chosenStaff.fullName,
          department: shiftForm.department || chosenStaff.department,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to schedule shift");
      showToast("success", `Shift assigned for ${chosenStaff.fullName} on ${shiftForm.shiftDate}.`);
      setShowShiftModal(false);
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitLeave = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/hospital/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          staffName: user?.fullName || "Clinical Staff",
          ...leaveForm,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to submit leave request");
      showToast("success", "Leave request submitted for review.");
      setShowLeaveModal(false);
      setLeaveForm({
        leaveType: "Annual",
        department: "General Medicine",
        startDate: new Date().toISOString().split("T")[0],
        endDate: new Date().toISOString().split("T")[0],
        reason: "",
      });
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewLeave = async (leaveId, status) => {
    try {
      const res = await apiFetch(`/api/hospital/leaves/${leaveId}/review`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Review failed");
      showToast("success", `Leave request marked ${status}.`);
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    }
  };

  return (
    <RolePortalLayout
      activeKey="hospital-operations"
      title="Hospital Operations & Workforce"
      subtitle="Manage clinical departments, employee directories, shift rosters, attendance, and leave requests"
      headerActions={
        canAdminister && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setShowShiftModal(true)}>
              <FaClock aria-hidden="true" />
              <span>Assign Shift</span>
            </button>
            <button type="button" className="cl-btn cl-btn-primary" onClick={() => setShowStaffModal(true)}>
              <FaPlus aria-hidden="true" />
              <span>Register Staff</span>
            </button>
          </div>
        )
      }
    >
      <div className="cm-page">
        {feedback.text && (
          <div
            role="status"
            className={`cm-banner ${feedback.type === "error" ? "cm-banner-error" : "cm-banner-success"}`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              className="cm-close-btn"
              aria-label="Dismiss message"
              onClick={() => setFeedback({ type: "", text: "" })}
            >
              <FaXmark size={12} />
            </button>
          </div>
        )}

        <div className="cl-stat-grid">
          <StatCard
            icon={<FaUserDoctor />}
            label="Workforce Profiles"
            value={staffList.length}
            hint="Verified staff directory"
          />
          <StatCard
            icon={<FaPhoneVolume />}
            label="Emergency On-Call"
            value={onCallCount}
            hint="Ready for rapid escalation"
            accentColor="#DC3545"
            accentBg="#FFF1F2"
          />
          <StatCard
            icon={<FaBuilding />}
            label="Clinical Departments"
            value={departments.length}
            hint="Active hospital units"
            accentColor="#16A6A1"
            accentBg="#E6F7F6"
          />
          <StatCard
            icon={<FaCalendarCheck />}
            label="Pending Leave Requests"
            value={pendingLeavesCount}
            hint={`${shifts.length} scheduled shifts`}
            accentColor="#B45309"
            accentBg="#FFFBEB"
          />
        </div>

        <div className="cm-tabs" role="tablist" aria-label="Hospital Operations Views">
          {[
            { id: "staff", label: "Staff Directory & Attendance", count: staffList.length },
            { id: "shifts", label: "Shift Roster", count: shifts.length },
            { id: "departments", label: "Departments", count: departments.length },
            { id: "leaves", label: "Leave Requests", count: leaves.length },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`cm-tab ${activeTab === tab.id ? "is-active" : ""}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <span>{tab.label}</span>
              <span className="cm-tab-count">{tab.count}</span>
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingSkeleton rows={5} height={52} />
        ) : error ? (
          <ErrorState title="Hospital operations access error" message={error} onRetry={fetchAll} />
        ) : (
          <>
            {activeTab === "staff" && (
              <div className="cl-card">
                <div className="cl-card-head">
                  <h2 className="cl-card-title">
                    <FaUserNurse color="#1769AA" aria-hidden="true" />
                    <span>Clinical Workforce & Attendance</span>
                  </h2>
                  <div className="cm-filters">
                    <select
                      className="cm-select"
                      aria-label="Filter by department"
                      value={deptFilter}
                      onChange={(e) => setDeptFilter(e.target.value)}
                    >
                      <option value="">All Departments</option>
                      {departments.map((d) => (
                        <option key={d._id || d.name} value={d.name}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.85rem", fontWeight: 600 }}>
                      <input
                        type="checkbox"
                        checked={onCallOnly}
                        onChange={(e) => setOnCallOnly(e.target.checked)}
                      />
                      On-Call Only
                    </label>
                  </div>
                </div>
                {filteredStaff.length === 0 ? (
                  <div className="cl-card-body">
                    <EmptyState
                      title="No staff profiles found"
                      description="Register doctors, nurses, and hospital staff to manage employee IDs, shifts, and emergency call rosters."
                      actionLabel={canAdminister ? "Register Staff" : undefined}
                      onAction={canAdminister ? () => setShowStaffModal(true) : undefined}
                    />
                  </div>
                ) : (
                  <div className="cl-table-wrap">
                    <table className="cl-table">
                      <thead>
                        <tr>
                          <th>Employee ID</th>
                          <th>Name & Contact</th>
                          <th>Department</th>
                          <th>Role / Designation</th>
                          <th>Status</th>
                          <th>Emergency On-Call</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredStaff.map((member) => {
                          const lastCheckIn = member.attendanceLog?.[member.attendanceLog.length - 1];
                          return (
                            <tr key={member._id}>
                              <td>
                                <span className="cm-chip">{member.employeeId}</span>
                              </td>
                              <td>
                                <div style={{ fontWeight: 700, color: "#102A43" }}>{member.fullName}</div>
                                <div style={{ fontSize: "0.78rem", color: "#64748B" }}>{member.email}</div>
                              </td>
                              <td>{member.department}</td>
                              <td>
                                <div style={{ fontWeight: 600, textTransform: "capitalize" }}>
                                  {String(member.role || "").replace(/_/g, " ")}
                                </div>
                                <div style={{ fontSize: "0.75rem", color: "#64748B" }}>
                                  {member.designation || "Clinical Staff"}
                                </div>
                              </td>
                              <td>
                                <StatusBadge status={member.employmentStatus || "Active"} />
                                {lastCheckIn && (
                                  <div style={{ fontSize: "0.72rem", color: "#64748B", marginTop: 4 }}>
                                    Last: {lastCheckIn.date} {lastCheckIn.checkInTime}
                                  </div>
                                )}
                              </td>
                              <td>
                                <StatusBadge
                                  status={member.isAvailableForEmergencyCall ? "Available" : "Inactive"}
                                />
                              </td>
                              <td>
                                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                  <button
                                    type="button"
                                    className="cl-btn cl-btn-secondary cm-btn-sm"
                                    onClick={() => handleMarkAttendance(member)}
                                  >
                                    <FaUserCheck aria-hidden="true" />
                                    <span>Check In</span>
                                  </button>
                                  {canAdminister && (
                                    <button
                                      type="button"
                                      className="cl-btn cl-btn-ghost cm-btn-sm"
                                      onClick={() => handleToggleOnCall(member)}
                                    >
                                      {member.isAvailableForEmergencyCall ? "Off-Call" : "Set On-Call"}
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
                )}
              </div>
            )}

            {activeTab === "shifts" && (
              <div className="cl-card">
                <div className="cl-card-head">
                  <h2 className="cl-card-title">
                    <FaClock color="#1769AA" aria-hidden="true" />
                    <span>Scheduled Clinical Shifts</span>
                  </h2>
                  {canAdminister && (
                    <button type="button" className="cl-btn cl-btn-primary cm-btn-sm" onClick={() => setShowShiftModal(true)}>
                      <FaPlus aria-hidden="true" />
                      <span>Schedule Shift</span>
                    </button>
                  )}
                </div>
                {shifts.length === 0 ? (
                  <div className="cl-card-body">
                    <EmptyState
                      title="No shifts scheduled"
                      description="Assign Morning, Evening, Night, or On-Call shifts with automatic double-booking conflict protection."
                      actionLabel={canAdminister ? "Assign First Shift" : undefined}
                      onAction={canAdminister ? () => setShowShiftModal(true) : undefined}
                    />
                  </div>
                ) : (
                  <div className="cl-table-wrap">
                    <table className="cl-table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Staff Member</th>
                          <th>Department</th>
                          <th>Shift Type</th>
                          <th>Window</th>
                          <th>Ward</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {shifts.map((s) => (
                          <tr key={s._id}>
                            <td style={{ fontWeight: 600 }}>{s.shiftDate}</td>
                            <td>{s.staffName}</td>
                            <td>{s.department}</td>
                            <td>{s.shiftType}</td>
                            <td>
                              {s.startTime} – {s.endTime}
                            </td>
                            <td>{s.assignedWard || "General"}</td>
                            <td>
                              <StatusBadge status={s.status || "Scheduled"} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeTab === "departments" && (
              <div className="cl-card">
                <div className="cl-card-head">
                  <h2 className="cl-card-title">
                    <FaBuilding color="#1769AA" aria-hidden="true" />
                    <span>Hospital Departments</span>
                  </h2>
                  {canAdminister && (
                    <button type="button" className="cl-btn cl-btn-primary cm-btn-sm" onClick={() => setShowDeptModal(true)}>
                      <FaPlus aria-hidden="true" />
                      <span>Add Department</span>
                    </button>
                  )}
                </div>
                <div className="cl-card-body">
                  {departments.length === 0 ? (
                    <EmptyState title="No departments configured" description="Create clinical departments to organize staff and beds." />
                  ) : (
                    <div className="cm-grid-3">
                      {departments.map((d) => (
                        <div
                          key={d._id || d.name}
                          style={{
                            border: "1px solid #E5EAF0",
                            borderRadius: 12,
                            padding: 16,
                            background: "#F8FAFC",
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                            <strong style={{ color: "#102A43", fontSize: "0.95rem" }}>{d.name}</strong>
                            {d.code && <span className="cm-chip">{d.code}</span>}
                          </div>
                          {d.headDoctorName && (
                            <div style={{ fontSize: "0.8rem", color: "#475569", marginTop: 6 }}>
                              Head: {d.headDoctorName}
                            </div>
                          )}
                          {d.contactExtension && (
                            <div style={{ fontSize: "0.78rem", color: "#64748B", marginTop: 2 }}>
                              Ext: {d.contactExtension}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "leaves" && (
              <div className="cl-card">
                <div className="cl-card-head">
                  <h2 className="cl-card-title">
                    <FaCalendarCheck color="#1769AA" aria-hidden="true" />
                    <span>Leave Requests & Approvals</span>
                  </h2>
                  <button type="button" className="cl-btn cl-btn-primary cm-btn-sm" onClick={() => setShowLeaveModal(true)}>
                    <FaPlus aria-hidden="true" />
                    <span>Request Leave</span>
                  </button>
                </div>
                {leaves.length === 0 ? (
                  <div className="cl-card-body">
                    <EmptyState
                      title="No leave requests"
                      description="Staff leave applications appear here for administrative review."
                      actionLabel="Submit Leave Request"
                      onAction={() => setShowLeaveModal(true)}
                    />
                  </div>
                ) : (
                  <div className="cl-table-wrap">
                    <table className="cl-table">
                      <thead>
                        <tr>
                          <th>Staff Name</th>
                          <th>Department</th>
                          <th>Type</th>
                          <th>Period</th>
                          <th>Reason</th>
                          <th>Status</th>
                          {canAdminister && <th>Decision</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {leaves.map((l) => (
                          <tr key={l._id}>
                            <td style={{ fontWeight: 600 }}>{l.staffName}</td>
                            <td>{l.department || "General"}</td>
                            <td>{l.leaveType}</td>
                            <td>
                              {l.startDate} → {l.endDate}
                            </td>
                            <td style={{ maxWidth: 240 }}>{l.reason}</td>
                            <td>
                              <StatusBadge status={l.status || "Pending"} />
                            </td>
                            {canAdminister && (
                              <td>
                                {l.status === "Pending" ? (
                                  <div style={{ display: "flex", gap: 6 }}>
                                    <button
                                      type="button"
                                      className="cl-btn cl-btn-teal cm-btn-sm"
                                      onClick={() => handleReviewLeave(l._id, "Approved")}
                                    >
                                      Approve
                                    </button>
                                    <button
                                      type="button"
                                      className="cl-btn cl-btn-emergency cm-btn-sm"
                                      onClick={() => handleReviewLeave(l._id, "Rejected")}
                                    >
                                      Reject
                                    </button>
                                  </div>
                                ) : (
                                  <span style={{ fontSize: "0.78rem", color: "#64748B" }}>
                                    {l.reviewedByName || "Reviewed"}
                                  </span>
                                )}
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal: Register Staff */}
      {showStaffModal && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="staff-modal-title">
          <div className="cm-modal">
            <div className="cm-modal-head">
              <h3 id="staff-modal-title" className="cm-modal-title">Register Clinical Staff Member</h3>
              <button type="button" className="cm-close-btn" onClick={() => setShowStaffModal(false)} aria-label="Close">
                <FaXmark />
              </button>
            </div>
            <form onSubmit={handleCreateStaff}>
              <div className="cm-modal-body">
                <div className="cm-form-grid">
                  <div className="cm-field">
                    <label className="cm-label" htmlFor="st-name">Full Name<span className="cm-label-req">*</span></label>
                    <input
                      id="st-name"
                      className="cm-input"
                      required
                      value={staffForm.fullName}
                      onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
                    />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label" htmlFor="st-email">Work Email<span className="cm-label-req">*</span></label>
                    <input
                      id="st-email"
                      type="email"
                      className="cm-input"
                      required
                      value={staffForm.email}
                      onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                    />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label" htmlFor="st-phone">Phone</label>
                    <input
                      id="st-phone"
                      className="cm-input"
                      value={staffForm.phone}
                      onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                    />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label" htmlFor="st-role">Role</label>
                    <select
                      id="st-role"
                      className="cm-select"
                      value={staffForm.role}
                      onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
                    >
                      {ROLE_OPTIONS.map((r) => (
                        <option key={r.value} value={r.value}>{r.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="cm-field">
                    <label className="cm-label" htmlFor="st-dept">Department</label>
                    <select
                      id="st-dept"
                      className="cm-select"
                      value={staffForm.department}
                      onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })}
                    >
                      {(departments.length ? departments : [{ name: "Emergency" }, { name: "General Medicine" }, { name: "ICU" }]).map((d) => (
                        <option key={d.name} value={d.name}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="cm-field">
                    <label className="cm-label" htmlFor="st-desig">Designation</label>
                    <input
                      id="st-desig"
                      className="cm-input"
                      placeholder="e.g. Senior Resident"
                      value={staffForm.designation}
                      onChange={(e) => setStaffForm({ ...staffForm, designation: e.target.value })}
                    />
                  </div>
                  <div className="cm-field cm-field-full">
                    <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.875rem", fontWeight: 600 }}>
                      <input
                        type="checkbox"
                        checked={staffForm.isAvailableForEmergencyCall}
                        onChange={(e) => setStaffForm({ ...staffForm, isAvailableForEmergencyCall: e.target.checked })}
                      />
                      Available for emergency on-call escalations
                    </label>
                  </div>
                </div>
              </div>
              <div className="cm-modal-foot">
                <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setShowStaffModal(false)}>Cancel</button>
                <button type="submit" className="cl-btn cl-btn-primary" disabled={submitting}>
                  {submitting ? "Saving..." : "Register Staff"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Department */}
      {showDeptModal && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="dept-modal-title">
          <div className="cm-modal">
            <div className="cm-modal-head">
              <h3 id="dept-modal-title" className="cm-modal-title">Add Clinical Department</h3>
              <button type="button" className="cm-close-btn" onClick={() => setShowDeptModal(false)} aria-label="Close">
                <FaXmark />
              </button>
            </div>
            <form onSubmit={handleCreateDept}>
              <div className="cm-modal-body">
                <div className="cm-form-grid">
                  <div className="cm-field">
                    <label className="cm-label" htmlFor="dp-name">Department Name<span className="cm-label-req">*</span></label>
                    <input id="dp-name" className="cm-input" required value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label" htmlFor="dp-code">Code</label>
                    <input id="dp-code" className="cm-input" placeholder="e.g. CARD" value={deptForm.code} onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })} />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label" htmlFor="dp-head">Head Doctor</label>
                    <input id="dp-head" className="cm-input" value={deptForm.headDoctorName} onChange={(e) => setDeptForm({ ...deptForm, headDoctorName: e.target.value })} />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label" htmlFor="dp-ext">Extension</label>
                    <input id="dp-ext" className="cm-input" value={deptForm.contactExtension} onChange={(e) => setDeptForm({ ...deptForm, contactExtension: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="cm-modal-foot">
                <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setShowDeptModal(false)}>Cancel</button>
                <button type="submit" className="cl-btn cl-btn-primary" disabled={submitting}>
                  {submitting ? "Creating..." : "Create Department"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Assign Shift */}
      {showShiftModal && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="shift-modal-title">
          <div className="cm-modal">
            <div className="cm-modal-head">
              <h3 id="shift-modal-title" className="cm-modal-title">Schedule Staff Shift</h3>
              <button type="button" className="cm-close-btn" onClick={() => setShowShiftModal(false)} aria-label="Close">
                <FaXmark />
              </button>
            </div>
            <form onSubmit={handleCreateShift}>
              <div className="cm-modal-body">
                <div className="cm-form-grid">
                  <div className="cm-field cm-field-full">
                    <label className="cm-label" htmlFor="sh-staff">Staff Member<span className="cm-label-req">*</span></label>
                    <select
                      id="sh-staff"
                      className="cm-select"
                      required
                      value={shiftForm.staffId}
                      onChange={(e) => setShiftForm({ ...shiftForm, staffId: e.target.value })}
                    >
                      <option value="">Select registered staff member...</option>
                      {staffList.map((s) => (
                        <option key={s._id} value={s._id}>
                          {s.fullName} ({s.employeeId} — {s.department})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="cm-field">
                    <label className="cm-label" htmlFor="sh-date">Date<span className="cm-label-req">*</span></label>
                    <input
                      id="sh-date"
                      type="date"
                      className="cm-input"
                      required
                      value={shiftForm.shiftDate}
                      onChange={(e) => setShiftForm({ ...shiftForm, shiftDate: e.target.value })}
                    />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label" htmlFor="sh-type">Shift Type</label>
                    <select
                      id="sh-type"
                      className="cm-select"
                      value={shiftForm.shiftType}
                      onChange={(e) => setShiftForm({ ...shiftForm, shiftType: e.target.value })}
                    >
                      <option value="Morning">Morning</option>
                      <option value="Evening">Evening</option>
                      <option value="Night">Night</option>
                      <option value="On-Call Emergency">On-Call Emergency</option>
                    </select>
                  </div>
                  <div className="cm-field">
                    <label className="cm-label" htmlFor="sh-start">Start Time<span className="cm-label-req">*</span></label>
                    <input
                      id="sh-start"
                      type="time"
                      className="cm-input"
                      required
                      value={shiftForm.startTime}
                      onChange={(e) => setShiftForm({ ...shiftForm, startTime: e.target.value })}
                    />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label" htmlFor="sh-end">End Time<span className="cm-label-req">*</span></label>
                    <input
                      id="sh-end"
                      type="time"
                      className="cm-input"
                      required
                      value={shiftForm.endTime}
                      onChange={(e) => setShiftForm({ ...shiftForm, endTime: e.target.value })}
                    />
                  </div>
                  <div className="cm-field cm-field-full">
                    <label className="cm-label" htmlFor="sh-ward">Assigned Ward</label>
                    <input
                      id="sh-ward"
                      className="cm-input"
                      value={shiftForm.assignedWard}
                      onChange={(e) => setShiftForm({ ...shiftForm, assignedWard: e.target.value })}
                    />
                  </div>
                </div>
              </div>
              <div className="cm-modal-foot">
                <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setShowShiftModal(false)}>Cancel</button>
                <button type="submit" className="cl-btn cl-btn-primary" disabled={submitting}>
                  {submitting ? "Scheduling..." : "Assign Shift"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Leave Request */}
      {showLeaveModal && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="leave-modal-title">
          <div className="cm-modal">
            <div className="cm-modal-head">
              <h3 id="leave-modal-title" className="cm-modal-title">Submit Leave Request</h3>
              <button type="button" className="cm-close-btn" onClick={() => setShowLeaveModal(false)} aria-label="Close">
                <FaXmark />
              </button>
            </div>
            <form onSubmit={handleSubmitLeave}>
              <div className="cm-modal-body">
                <div className="cm-form-grid">
                  <div className="cm-field">
                    <label className="cm-label" htmlFor="lv-type">Leave Type</label>
                    <select
                      id="lv-type"
                      className="cm-select"
                      value={leaveForm.leaveType}
                      onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}
                    >
                      <option value="Annual">Annual</option>
                      <option value="Sick">Sick</option>
                      <option value="Emergency">Emergency</option>
                      <option value="Compensatory">Compensatory</option>
                    </select>
                  </div>
                  <div className="cm-field">
                    <label className="cm-label" htmlFor="lv-dept">Department</label>
                    <input
                      id="lv-dept"
                      className="cm-input"
                      value={leaveForm.department}
                      onChange={(e) => setLeaveForm({ ...leaveForm, department: e.target.value })}
                    />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label" htmlFor="lv-start">Start Date<span className="cm-label-req">*</span></label>
                    <input
                      id="lv-start"
                      type="date"
                      className="cm-input"
                      required
                      value={leaveForm.startDate}
                      onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })}
                    />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label" htmlFor="lv-end">End Date<span className="cm-label-req">*</span></label>
                    <input
                      id="lv-end"
                      type="date"
                      className="cm-input"
                      required
                      value={leaveForm.endDate}
                      onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })}
                    />
                  </div>
                  <div className="cm-field cm-field-full">
                    <label className="cm-label" htmlFor="lv-reason">Reason<span className="cm-label-req">*</span></label>
                    <textarea
                      id="lv-reason"
                      className="cm-textarea"
                      required
                      value={leaveForm.reason}
                      onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                    />
                  </div>
                </div>
              </div>
              <div className="cm-modal-foot">
                <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setShowLeaveModal(false)}>Cancel</button>
                <button type="submit" className="cl-btn cl-btn-primary" disabled={submitting}>
                  {submitting ? "Submitting..." : "Submit Leave"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </RolePortalLayout>
  );
}
