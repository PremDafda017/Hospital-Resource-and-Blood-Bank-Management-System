import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useUser } from "@clerk/clerk-react";
import {
  FaBedPulse,
  FaHeartPulse,
  FaPlus,
  FaRightLeft,
  FaTruckMedical,
  FaUserPlus,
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

const BED_TYPES = ["General", "ICU", "Emergency", "Private", "Isolation"];
const EQUIPMENT_CATEGORIES = [
  "Ventilator",
  "Oxygen Cylinder",
  "Wheelchair",
  "Patient Monitor",
  "Diagnostic",
  "OT Equipment",
  "Other",
];

export default function HospitalResources() {
  const { user } = useUser();
  const { subscribeDataRefresh } = useNotifications();
  const userRole = String(
    user?.unsafeMetadata?.role || user?.publicMetadata?.role || localStorage.getItem("userRole") || ""
  )
    .toLowerCase()
    .trim();
  const canAdminister = ["super_admin", "admin", "hospital_admin", "hospital_staff", "hospital"].includes(userRole);

  const [activeTab, setActiveTab] = useState("beds");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [submitting, setSubmitting] = useState(false);

  const [beds, setBeds] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [ambulances, setAmbulances] = useState([]);

  const [bedTypeFilter, setBedTypeFilter] = useState("");

  // Modals
  const [showAddBed, setShowAddBed] = useState(false);
  const [admitBed, setAdmitBed] = useState(null);
  const [transferBed, setTransferBed] = useState(null);
  const [showAddEquip, setShowAddEquip] = useState(false);
  const [allocateEquip, setAllocateEquip] = useState(null);
  const [showAddAmb, setShowAddAmb] = useState(false);
  const [dispatchAmb, setDispatchAmb] = useState(null);

  const [bedForm, setBedForm] = useState({ bedNumber: "", ward: "", floor: "Ground", bedType: "General" });
  const [admitForm, setAdmitForm] = useState({ patientId: "", patientName: "", doctorName: "", notes: "" });
  const [transferTargetId, setTransferTargetId] = useState("");
  const [equipForm, setEquipForm] = useState({ assetCode: "", name: "", category: "Ventilator", department: "ICU", location: "", nextMaintenanceDate: "" });
  const [allocForm, setAllocForm] = useState({ ward: "ICU", patientId: "" });
  const [ambForm, setAmbForm] = useState({ vehicleNumber: "", vehicleType: "Basic Life Support", driverName: "", driverPhone: "" });
  const [dispatchForm, setDispatchForm] = useState({ destination: "", requestId: "", contactNumber: "", notes: "" });

  const showToast = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback({ type: "", text: "" }), 5000);
  };

  const fetchAll = useCallback(async () => {
    setError("");
    try {
      const [bRes, eRes, aRes] = await Promise.all([
        apiFetch("/api/resources/beds"),
        apiFetch("/api/resources/equipment"),
        apiFetch("/api/resources/ambulances"),
      ]);
      const [bData, eData, aData] = await Promise.all([
        bRes.json().catch(() => ({})),
        eRes.json().catch(() => ({})),
        aRes.json().catch(() => ({})),
      ]);
      if (!bRes.ok && bRes.status === 403) {
        setError("Your account role does not permit viewing hospital resource inventories.");
        setLoading(false);
        return;
      }
      setBeds(bData.beds || []);
      setEquipment(eData.equipment || []);
      setAmbulances(aData.ambulances || []);
    } catch {
      setError("Unable to fetch hospital resource data.");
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
      if (["beds", "equipment", "ambulances"].includes(evt?.entity)) {
        fetchAll();
      }
    });
  }, [subscribeDataRefresh, fetchAll]);

  const availableBeds = useMemo(() => beds.filter((b) => b.status === "Available"), [beds]);
  const occupiedIcuBeds = useMemo(() => beds.filter((b) => b.bedType === "ICU" && b.status === "Occupied").length, [beds]);
  const availableEquip = useMemo(() => equipment.filter((e) => e.status === "Available").length, [equipment]);
  const readyAmbulances = useMemo(() => ambulances.filter((a) => a.status === "Available").length, [ambulances]);

  const visibleBeds = useMemo(
    () => (bedTypeFilter ? beds.filter((b) => b.bedType === bedTypeFilter) : beds),
    [beds, bedTypeFilter]
  );

  // Actions
  const handleAddBed = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/resources/beds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bedForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to add bed");
      showToast("success", `Bed ${data.bed?.bedNumber} added to ${bedForm.ward}.`);
      setShowAddBed(false);
      setBedForm({ bedNumber: "", ward: "", floor: "Ground", bedType: "General" });
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdmit = async (e) => {
    e.preventDefault();
    if (!admitBed) return;
    setSubmitting(true);
    try {
      const res = await apiFetch(`/api/resources/beds/${admitBed._id}/admit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(admitForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Atomic admission failed (bed may already be occupied).");
      showToast("success", `${admitForm.patientName} admitted to Bed ${admitBed.bedNumber}.`);
      setAdmitBed(null);
      setAdmitForm({ patientId: "", patientName: "", doctorName: "", notes: "" });
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDischarge = async (bed) => {
    try {
      const res = await apiFetch(`/api/resources/beds/${bed._id}/discharge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: "Clinical discharge via Hospital Resource Portal" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Discharge failed");
      showToast("success", `Bed ${bed.bedNumber} discharged and returned to available pool.`);
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    }
  };

  const handleTransferBed = async (e) => {
    e.preventDefault();
    if (!transferBed || !transferTargetId) return;
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/resources/beds/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fromBedId: transferBed._id, toBedId: transferTargetId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Bed transfer failed");
      showToast("success", "Patient transferred atomically to destination bed.");
      setTransferBed(null);
      setTransferTargetId("");
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddEquip = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/resources/equipment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(equipForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to register equipment");
      showToast("success", `Asset ${data.equipment?.assetCode} registered.`);
      setShowAddEquip(false);
      setEquipForm({ assetCode: "", name: "", category: "Ventilator", department: "ICU", location: "", nextMaintenanceDate: "" });
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAllocateEquip = async (e) => {
    e.preventDefault();
    if (!allocateEquip) return;
    setSubmitting(true);
    try {
      const res = await apiFetch(`/api/resources/equipment/${allocateEquip._id}/allocate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(allocForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Equipment allocation conflict");
      showToast("success", `${allocateEquip.name} allocated to ${allocForm.ward}.`);
      setAllocateEquip(null);
      setAllocForm({ ward: "ICU", patientId: "" });
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReturnEquip = async (eq) => {
    try {
      const res = await apiFetch(`/api/resources/equipment/${eq._id}/return`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Return failed");
      showToast("success", `${eq.name} returned to Available pool.`);
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    }
  };

  const handleToggleMaintenance = async (eq) => {
    const nextStatus = eq.status === "Maintenance" ? "Available" : "Maintenance";
    try {
      const res = await apiFetch(`/api/resources/equipment/${eq._id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus, notes: `Updated via Resources UI` }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Update failed");
      showToast("success", `${eq.name} marked ${nextStatus}.`);
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    }
  };

  const handleAddAmb = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/resources/ambulances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(ambForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to add ambulance");
      showToast("success", `Ambulance ${data.ambulance?.vehicleNumber} added.`);
      setShowAddAmb(false);
      setAmbForm({ vehicleNumber: "", vehicleType: "Basic Life Support", driverName: "", driverPhone: "" });
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDispatchAmb = async (e) => {
    e.preventDefault();
    if (!dispatchAmb) return;
    setSubmitting(true);
    try {
      const res = await apiFetch(`/api/resources/ambulances/${dispatchAmb._id}/dispatch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dispatchForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Dispatch conflict");
      showToast("success", `${dispatchAmb.vehicleNumber} dispatched to ${dispatchForm.destination}.`);
      setDispatchAmb(null);
      setDispatchForm({ destination: "", requestId: "", contactNumber: "", notes: "" });
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteTrip = async (amb) => {
    try {
      const res = await apiFetch(`/api/resources/ambulances/${amb._id}/complete`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not complete trip");
      showToast("success", `${amb.vehicleNumber} is back in Ready standby.`);
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    }
  };

  return (
    <RolePortalLayout
      activeKey="hospital-resources"
      title="Hospital Resources & Dispatch"
      subtitle="Atomic bed management, life-support equipment allocation, and emergency ambulance dispatch"
    >
      <div className="cm-page">
        {feedback.text && (
          <div
            role="status"
            className={`cm-banner ${feedback.type === "error" ? "cm-banner-error" : "cm-banner-success"}`}
          >
            <span>{feedback.text}</span>
            <button type="button" className="cm-close-btn" onClick={() => setFeedback({ type: "", text: "" })} aria-label="Dismiss">
              <FaXmark size={12} />
            </button>
          </div>
        )}

        <div className="cl-stat-grid">
          <StatCard
            icon={<FaBedPulse />}
            label="Available Beds"
            value={`${availableBeds.length} / ${beds.length}`}
            hint="Concurrency-safe occupancy"
          />
          <StatCard
            icon={<FaHeartPulse />}
            label="ICU Beds Occupied"
            value={occupiedIcuBeds}
            hint="Critical care capacity"
            accentColor="#DC3545"
            accentBg="#FFF1F2"
          />
          <StatCard
            icon={<FaHeartPulse />}
            label="Equipment Available"
            value={`${availableEquip} / ${equipment.length}`}
            hint="Ventilators, monitors & OT assets"
            accentColor="#16A6A1"
            accentBg="#E6F7F6"
          />
          <StatCard
            icon={<FaTruckMedical />}
            label="Ambulances Ready"
            value={`${readyAmbulances} / ${ambulances.length}`}
            hint="Fleet dispatch status"
            accentColor="#16803D"
            accentBg="#ECFDF3"
          />
        </div>

        <div className="cm-tabs" role="tablist" aria-label="Hospital Resources Tabs">
          {[
            { id: "beds", label: "Beds & Admissions", count: beds.length },
            { id: "equipment", label: "Medical Equipment", count: equipment.length },
            { id: "ambulances", label: "Ambulance Fleet", count: ambulances.length },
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
          <LoadingSkeleton rows={5} height={54} />
        ) : error ? (
          <ErrorState title="Unable to load hospital resources" message={error} onRetry={fetchAll} />
        ) : (
          <>
            {activeTab === "beds" && (
              <div className="cl-card">
                <div className="cl-card-head">
                  <h2 className="cl-card-title">
                    <FaBedPulse color="#1769AA" aria-hidden="true" />
                    <span>Bed Inventory & Patient Allocation</span>
                  </h2>
                  <div className="cm-filters">
                    <select
                      className="cm-select"
                      aria-label="Filter by bed type"
                      value={bedTypeFilter}
                      onChange={(e) => setBedTypeFilter(e.target.value)}
                    >
                      <option value="">All Bed Types</option>
                      {BED_TYPES.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                    {canAdminister && (
                      <button type="button" className="cl-btn cl-btn-primary cm-btn-sm" onClick={() => setShowAddBed(true)}>
                        <FaPlus aria-hidden="true" />
                        <span>Add Bed</span>
                      </button>
                    )}
                  </div>
                </div>
                {visibleBeds.length === 0 ? (
                  <div className="cl-card-body">
                    <EmptyState
                      title="No beds configured"
                      description="Register General, ICU, Emergency, Private, or Isolation beds to track real-time inpatient occupancy."
                      actionLabel={canAdminister ? "Register First Bed" : undefined}
                      onAction={canAdminister ? () => setShowAddBed(true) : undefined}
                    />
                  </div>
                ) : (
                  <div className="cl-table-wrap">
                    <table className="cl-table">
                      <thead>
                        <tr>
                          <th>Bed #</th>
                          <th>Ward / Floor</th>
                          <th>Type</th>
                          <th>Occupant Patient</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleBeds.map((bed) => (
                          <tr key={bed._id}>
                            <td><span className="cm-chip">{bed.bedNumber}</span></td>
                            <td>
                              <div style={{ fontWeight: 600 }}>{bed.ward}</div>
                              <div style={{ fontSize: "0.75rem", color: "#64748B" }}>Floor: {bed.floor || "Ground"}</div>
                            </td>
                            <td>{bed.bedType}</td>
                            <td>
                              {bed.currentPatientName ? (
                                <div>
                                  <div style={{ fontWeight: 600, color: "#102A43" }}>{bed.currentPatientName}</div>
                                  <div style={{ fontSize: "0.75rem", color: "#64748B" }}>
                                    ID: {bed.currentPatientId} {bed.assignedDoctorName ? `• Dr. ${bed.assignedDoctorName}` : ""}
                                  </div>
                                </div>
                              ) : (
                                <span style={{ color: "#94A3B8" }}>Unoccupied</span>
                              )}
                            </td>
                            <td><StatusBadge status={bed.status} /></td>
                            <td>
                              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                {bed.status === "Available" && (
                                  <button type="button" className="cl-btn cl-btn-primary cm-btn-sm" onClick={() => setAdmitBed(bed)}>
                                    <FaUserPlus aria-hidden="true" />
                                    <span>Admit</span>
                                  </button>
                                )}
                                {bed.status === "Occupied" && (
                                  <>
                                    <button
                                      type="button"
                                      className="cl-btn cl-btn-secondary cm-btn-sm"
                                      onClick={() => {
                                        setTransferBed(bed);
                                        setTransferTargetId(availableBeds[0]?._id || "");
                                      }}
                                    >
                                      <FaRightLeft aria-hidden="true" />
                                      <span>Transfer</span>
                                    </button>
                                    <button
                                      type="button"
                                      className="cl-btn cl-btn-teal cm-btn-sm"
                                      onClick={() => handleDischarge(bed)}
                                    >
                                      Discharge
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeTab === "equipment" && (
              <div className="cl-card">
                <div className="cl-card-head">
                  <h2 className="cl-card-title">
                    <FaHeartPulse color="#1769AA" aria-hidden="true" />
                    <span>Medical Equipment & Asset Tracking</span>
                  </h2>
                  {canAdminister && (
                    <button type="button" className="cl-btn cl-btn-primary cm-btn-sm" onClick={() => setShowAddEquip(true)}>
                      <FaPlus aria-hidden="true" />
                      <span>Add Equipment</span>
                    </button>
                  )}
                </div>
                {equipment.length === 0 ? (
                  <div className="cl-card-body">
                    <EmptyState
                      title="No medical equipment registered"
                      description="Register ventilators, oxygen cylinders, monitors, and OT units to prevent allocation conflicts."
                      actionLabel={canAdminister ? "Add Equipment" : undefined}
                      onAction={canAdminister ? () => setShowAddEquip(true) : undefined}
                    />
                  </div>
                ) : (
                  <div className="cl-table-wrap">
                    <table className="cl-table">
                      <thead>
                        <tr>
                          <th>Asset Code</th>
                          <th>Equipment</th>
                          <th>Category</th>
                          <th>Department / Allocation</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {equipment.map((eq) => (
                          <tr key={eq._id}>
                            <td><span className="cm-chip">{eq.assetCode}</span></td>
                            <td style={{ fontWeight: 600 }}>{eq.name}</td>
                            <td>{eq.category}</td>
                            <td>
                              <div>{eq.allocatedToWard || eq.department}</div>
                              {eq.allocatedToPatientId && (
                                <div style={{ fontSize: "0.75rem", color: "#64748B" }}>
                                  Patient ID: {eq.allocatedToPatientId}
                                </div>
                              )}
                            </td>
                            <td><StatusBadge status={eq.status} /></td>
                            <td>
                              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                {eq.status === "Available" && (
                                  <button type="button" className="cl-btn cl-btn-primary cm-btn-sm" onClick={() => setAllocateEquip(eq)}>
                                    Allocate
                                  </button>
                                )}
                                {eq.status === "Allocated" && (
                                  <button type="button" className="cl-btn cl-btn-teal cm-btn-sm" onClick={() => handleReturnEquip(eq)}>
                                    Return
                                  </button>
                                )}
                                <button type="button" className="cl-btn cl-btn-secondary cm-btn-sm" onClick={() => handleToggleMaintenance(eq)}>
                                  {eq.status === "Maintenance" ? "Mark Ready" : "Maintenance"}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeTab === "ambulances" && (
              <div className="cl-card">
                <div className="cl-card-head">
                  <h2 className="cl-card-title">
                    <FaTruckMedical color="#1769AA" aria-hidden="true" />
                    <span>Ambulance Fleet & Dispatch Control</span>
                  </h2>
                  {canAdminister && (
                    <button type="button" className="cl-btn cl-btn-primary cm-btn-sm" onClick={() => setShowAddAmb(true)}>
                      <FaPlus aria-hidden="true" />
                      <span>Register Ambulance</span>
                    </button>
                  )}
                </div>
                {ambulances.length === 0 ? (
                  <div className="cl-card-body">
                    <EmptyState
                      title="No ambulances registered"
                      description="Register BLS, ALS, and neonatal transport vehicles with driver contacts for rapid dispatch."
                      actionLabel={canAdminister ? "Register Ambulance" : undefined}
                      onAction={canAdminister ? () => setShowAddAmb(true) : undefined}
                    />
                  </div>
                ) : (
                  <div className="cl-table-wrap">
                    <table className="cl-table">
                      <thead>
                        <tr>
                          <th>Vehicle #</th>
                          <th>Support Level</th>
                          <th>Driver & Phone</th>
                          <th>Active Destination</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ambulances.map((a) => (
                          <tr key={a._id}>
                            <td><span className="cm-chip">{a.vehicleNumber}</span></td>
                            <td>{a.vehicleType}</td>
                            <td>
                              <div style={{ fontWeight: 600 }}>{a.driverName}</div>
                              <div style={{ fontSize: "0.78rem", color: "#64748B" }}>{a.driverPhone}</div>
                            </td>
                            <td>
                              {a.activeDispatch?.destination ? (
                                <div>
                                  <div style={{ fontWeight: 600 }}>{a.activeDispatch.destination}</div>
                                  {a.activeDispatch.requestId && (
                                    <div style={{ fontSize: "0.74rem", color: "#64748B" }}>
                                      Ref: {a.activeDispatch.requestId}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <span style={{ color: "#94A3B8" }}>Stationed</span>
                              )}
                            </td>
                            <td><StatusBadge status={a.status} /></td>
                            <td>
                              {a.status === "Available" ? (
                                <button type="button" className="cl-btn cl-btn-emergency cm-btn-sm" onClick={() => setDispatchAmb(a)}>
                                  Dispatch
                                </button>
                              ) : (
                                <button type="button" className="cl-btn cl-btn-teal cm-btn-sm" onClick={() => handleCompleteTrip(a)}>
                                  Complete Trip
                                </button>
                              )}
                            </td>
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

      {/* Add Bed Modal */}
      {showAddBed && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="add-bed-title">
          <div className="cm-modal">
            <div className="cm-modal-head">
              <h3 id="add-bed-title" className="cm-modal-title">Add Hospital Bed</h3>
              <button type="button" className="cm-close-btn" onClick={() => setShowAddBed(false)} aria-label="Close"><FaXmark /></button>
            </div>
            <form onSubmit={handleAddBed}>
              <div className="cm-modal-body">
                <div className="cm-form-grid">
                  <div className="cm-field">
                    <label className="cm-label">Bed Number<span className="cm-label-req">*</span></label>
                    <input className="cm-input" required placeholder="e.g. ICU-104" value={bedForm.bedNumber} onChange={(e) => setBedForm({ ...bedForm, bedNumber: e.target.value })} />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Ward<span className="cm-label-req">*</span></label>
                    <input className="cm-input" required placeholder="e.g. Critical Care Wing" value={bedForm.ward} onChange={(e) => setBedForm({ ...bedForm, ward: e.target.value })} />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Bed Type</label>
                    <select className="cm-select" value={bedForm.bedType} onChange={(e) => setBedForm({ ...bedForm, bedType: e.target.value })}>
                      {BED_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Floor</label>
                    <input className="cm-input" value={bedForm.floor} onChange={(e) => setBedForm({ ...bedForm, floor: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="cm-modal-foot">
                <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setShowAddBed(false)}>Cancel</button>
                <button type="submit" className="cl-btn cl-btn-primary" disabled={submitting}>{submitting ? "Saving..." : "Save Bed"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admit Patient Modal */}
      {admitBed && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="admit-title">
          <div className="cm-modal">
            <div className="cm-modal-head">
              <h3 id="admit-title" className="cm-modal-title">Admit Patient to {admitBed.bedNumber}</h3>
              <button type="button" className="cm-close-btn" onClick={() => setAdmitBed(null)} aria-label="Close"><FaXmark /></button>
            </div>
            <form onSubmit={handleAdmit}>
              <div className="cm-modal-body">
                <div className="cm-form-grid">
                  <div className="cm-field">
                    <label className="cm-label">Patient ID<span className="cm-label-req">*</span></label>
                    <input className="cm-input" required value={admitForm.patientId} onChange={(e) => setAdmitForm({ ...admitForm, patientId: e.target.value })} />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Patient Name<span className="cm-label-req">*</span></label>
                    <input className="cm-input" required value={admitForm.patientName} onChange={(e) => setAdmitForm({ ...admitForm, patientName: e.target.value })} />
                  </div>
                  <div className="cm-field cm-field-full">
                    <label className="cm-label">Attending Doctor</label>
                    <input className="cm-input" value={admitForm.doctorName} onChange={(e) => setAdmitForm({ ...admitForm, doctorName: e.target.value })} />
                  </div>
                  <div className="cm-field cm-field-full">
                    <label className="cm-label">Admission Notes</label>
                    <textarea className="cm-textarea" value={admitForm.notes} onChange={(e) => setAdmitForm({ ...admitForm, notes: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="cm-modal-foot">
                <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setAdmitBed(null)}>Cancel</button>
                <button type="submit" className="cl-btn cl-btn-primary" disabled={submitting}>{submitting ? "Admitting..." : "Confirm Admission"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Transfer Bed Modal */}
      {transferBed && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="transfer-title">
          <div className="cm-modal">
            <div className="cm-modal-head">
              <h3 id="transfer-title" className="cm-modal-title">Transfer {transferBed.currentPatientName}</h3>
              <button type="button" className="cm-close-btn" onClick={() => setTransferBed(null)} aria-label="Close"><FaXmark /></button>
            </div>
            <form onSubmit={handleTransferBed}>
              <div className="cm-modal-body">
                <div className="cm-field">
                  <label className="cm-label">Destination Available Bed<span className="cm-label-req">*</span></label>
                  <select className="cm-select" required value={transferTargetId} onChange={(e) => setTransferTargetId(e.target.value)}>
                    <option value="">Select target bed...</option>
                    {availableBeds.map((b) => (
                      <option key={b._id} value={b._id}>{b.bedNumber} — {b.ward} ({b.bedType})</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="cm-modal-foot">
                <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setTransferBed(null)}>Cancel</button>
                <button type="submit" className="cl-btn cl-btn-primary" disabled={submitting || !transferTargetId}>
                  {submitting ? "Transferring..." : "Confirm Atomic Transfer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Equipment Modal */}
      {showAddEquip && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="equip-title">
          <div className="cm-modal">
            <div className="cm-modal-head">
              <h3 id="equip-title" className="cm-modal-title">Register Medical Equipment</h3>
              <button type="button" className="cm-close-btn" onClick={() => setShowAddEquip(false)} aria-label="Close"><FaXmark /></button>
            </div>
            <form onSubmit={handleAddEquip}>
              <div className="cm-modal-body">
                <div className="cm-form-grid">
                  <div className="cm-field">
                    <label className="cm-label">Equipment Name<span className="cm-label-req">*</span></label>
                    <input className="cm-input" required placeholder="e.g. Puritan Bennett Ventilator" value={equipForm.name} onChange={(e) => setEquipForm({ ...equipForm, name: e.target.value })} />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Asset Code</label>
                    <input className="cm-input" placeholder="Auto-generated if blank" value={equipForm.assetCode} onChange={(e) => setEquipForm({ ...equipForm, assetCode: e.target.value })} />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Category</label>
                    <select className="cm-select" value={equipForm.category} onChange={(e) => setEquipForm({ ...equipForm, category: e.target.value })}>
                      {EQUIPMENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Department</label>
                    <input className="cm-input" value={equipForm.department} onChange={(e) => setEquipForm({ ...equipForm, department: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="cm-modal-foot">
                <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setShowAddEquip(false)}>Cancel</button>
                <button type="submit" className="cl-btn cl-btn-primary" disabled={submitting}>Register Asset</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Allocate Equipment Modal */}
      {allocateEquip && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="alloc-title">
          <div className="cm-modal">
            <div className="cm-modal-head">
              <h3 id="alloc-title" className="cm-modal-title">Allocate {allocateEquip.name}</h3>
              <button type="button" className="cm-close-btn" onClick={() => setAllocateEquip(null)} aria-label="Close"><FaXmark /></button>
            </div>
            <form onSubmit={handleAllocateEquip}>
              <div className="cm-modal-body">
                <div className="cm-form-grid">
                  <div className="cm-field">
                    <label className="cm-label">Target Ward<span className="cm-label-req">*</span></label>
                    <input className="cm-input" required value={allocForm.ward} onChange={(e) => setAllocForm({ ...allocForm, ward: e.target.value })} />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Patient Reference ID</label>
                    <input className="cm-input" value={allocForm.patientId} onChange={(e) => setAllocForm({ ...allocForm, patientId: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="cm-modal-foot">
                <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setAllocateEquip(null)}>Cancel</button>
                <button type="submit" className="cl-btn cl-btn-primary" disabled={submitting}>Allocate Unit</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Register Ambulance Modal */}
      {showAddAmb && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="amb-title">
          <div className="cm-modal">
            <div className="cm-modal-head">
              <h3 id="amb-title" className="cm-modal-title">Register Ambulance Vehicle</h3>
              <button type="button" className="cm-close-btn" onClick={() => setShowAddAmb(false)} aria-label="Close"><FaXmark /></button>
            </div>
            <form onSubmit={handleAddAmb}>
              <div className="cm-modal-body">
                <div className="cm-form-grid">
                  <div className="cm-field">
                    <label className="cm-label">Vehicle Number<span className="cm-label-req">*</span></label>
                    <input className="cm-input" required placeholder="GJ-01-XX-1080" value={ambForm.vehicleNumber} onChange={(e) => setAmbForm({ ...ambForm, vehicleNumber: e.target.value })} />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Support Type</label>
                    <select className="cm-select" value={ambForm.vehicleType} onChange={(e) => setAmbForm({ ...ambForm, vehicleType: e.target.value })}>
                      <option value="Basic Life Support">Basic Life Support</option>
                      <option value="Advanced Life Support">Advanced Life Support</option>
                      <option value="Patient Transport">Patient Transport</option>
                      <option value="Blood Courier">Blood Courier</option>
                    </select>
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Driver Name<span className="cm-label-req">*</span></label>
                    <input className="cm-input" required value={ambForm.driverName} onChange={(e) => setAmbForm({ ...ambForm, driverName: e.target.value })} />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Driver Phone<span className="cm-label-req">*</span></label>
                    <input className="cm-input" required value={ambForm.driverPhone} onChange={(e) => setAmbForm({ ...ambForm, driverPhone: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="cm-modal-foot">
                <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setShowAddAmb(false)}>Cancel</button>
                <button type="submit" className="cl-btn cl-btn-primary" disabled={submitting}>Register Vehicle</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Dispatch Ambulance Modal */}
      {dispatchAmb && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="disp-title">
          <div className="cm-modal">
            <div className="cm-modal-head">
              <h3 id="disp-title" className="cm-modal-title">Dispatch {dispatchAmb.vehicleNumber}</h3>
              <button type="button" className="cm-close-btn" onClick={() => setDispatchAmb(null)} aria-label="Close"><FaXmark /></button>
            </div>
            <form onSubmit={handleDispatchAmb}>
              <div className="cm-modal-body">
                <div className="cm-form-grid">
                  <div className="cm-field cm-field-full">
                    <label className="cm-label">Destination Address / Hospital<span className="cm-label-req">*</span></label>
                    <input className="cm-input" required value={dispatchForm.destination} onChange={(e) => setDispatchForm({ ...dispatchForm, destination: e.target.value })} />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Related Request ID</label>
                    <input className="cm-input" value={dispatchForm.requestId} onChange={(e) => setDispatchForm({ ...dispatchForm, requestId: e.target.value })} />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Contact Number</label>
                    <input className="cm-input" value={dispatchForm.contactNumber} onChange={(e) => setDispatchForm({ ...dispatchForm, contactNumber: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="cm-modal-foot">
                <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setDispatchAmb(null)}>Cancel</button>
                <button type="submit" className="cl-btn cl-btn-emergency" disabled={submitting}>Confirm Dispatch</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </RolePortalLayout>
  );
}
