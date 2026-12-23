import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useUser } from "@clerk/clerk-react";
import { Link } from "react-router-dom";
import {
  FaArrowRightArrowLeft,
  FaCompass,
  FaDroplet,
  FaLock,
  FaPlus,
  FaQrcode,
  FaShieldHalved,
  FaTrashCan,
  FaTriangleExclamation,
  FaXmark,
} from "react-icons/fa6";
import RolePortalLayout from "../../components/clinical/RolePortalLayout";
import {
  BloodGroupBadge,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  StatCard,
  StatusBadge,
} from "../../components/clinical/ClinicalPrimitives";
import "../../components/clinical/ClinicalModules.css";
import { apiFetch } from "../../utils/apiConfig";
import { useNotifications } from "../../contexts/NotificationContext";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const BLOOD_COMPONENTS = [
  "Whole Blood",
  "Packed Red Blood Cells",
  "Plasma",
  "Platelets",
  "Cryoprecipitate",
];

export default function BloodUnitManager() {
  const { user } = useUser();
  const { subscribeDataRefresh } = useNotifications();
  const userRole = String(
    user?.unsafeMetadata?.role || user?.publicMetadata?.role || localStorage.getItem("userRole") || ""
  )
    .toLowerCase()
    .trim();
  const canMutateUnits = [
    "super_admin",
    "admin",
    "blood_bank_admin",
    "blood_bank_staff",
    "blood_bank",
    "bloodbank",
    "lab_technician",
  ].includes(userRole);

  const [activeTab, setActiveTab] = useState("units");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [submitting, setSubmitting] = useState(false);

  const [units, setUnits] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [groupFilter, setGroupFilter] = useState("All");
  const [componentFilter, setComponentFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  // Smart routing advisor state
  const [routeQuery, setRouteQuery] = useState({
    bloodGroup: "O+",
    component: "Packed Red Blood Cells",
    units: 2,
    state: "",
    city: "",
  });
  const [routingResult, setRoutingResult] = useState(null);
  const [loadingRoute, setLoadingRoute] = useState(false);

  // Modals
  const [showAddUnit, setShowAddUnit] = useState(false);
  const [showReserveModal, setShowReserveModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [qrUnit, setQrUnit] = useState(null);

  const [unitForm, setUnitForm] = useState({
    bloodGroup: "O+",
    component: "Whole Blood",
    volumeMl: 450,
    batchId: "",
    collectionDate: new Date().toISOString().split("T")[0],
    expiryDate: new Date(Date.now() + 35 * 86400000).toISOString().split("T")[0],
    collectionCenter: "Central Blood Bank Hub",
    storageLocation: "Cold Room A - Rack 1",
    markScreenedCleared: false,
  });

  const [reserveForm, setReserveForm] = useState({
    bloodGroup: "O+",
    component: "Whole Blood",
    unitsCount: 1,
    requestId: "",
  });

  const [transferForm, setTransferForm] = useState({
    fromBloodBankName: "Central Blood Bank Hub",
    toBloodBankName: "",
    bloodGroup: "O+",
    component: "Packed Red Blood Cells",
    unitsCount: 2,
    notes: "",
  });

  const showToast = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback({ type: "", text: "" }), 5500);
  };

  const fetchAll = useCallback(async () => {
    setError("");
    try {
      const qs = new URLSearchParams();
      if (groupFilter !== "All") qs.set("bloodGroup", groupFilter);
      if (componentFilter !== "All") qs.set("component", componentFilter);
      if (statusFilter !== "All") qs.set("status", statusFilter);

      const [uRes, tRes] = await Promise.all([
        apiFetch(`/api/bloodbank/units?${qs.toString()}`),
        apiFetch("/api/bloodbank/transfers"),
      ]);
      const [uData, tData] = await Promise.all([
        uRes.json().catch(() => ({})),
        tRes.json().catch(() => ({})),
      ]);

      if (!uRes.ok && uRes.status === 403) {
        setError("Your role does not have permission to inspect Blood Unit inventory.");
        setLoading(false);
        return;
      }
      setUnits(uData.units || []);
      setTransfers(tData.transfers || []);
    } catch {
      setError("Unable to load Blood Bank FEFO inventory.");
    } finally {
      setLoading(false);
    }
  }, [groupFilter, componentFilter, statusFilter]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    if (!subscribeDataRefresh) return undefined;
    return subscribeDataRefresh((evt) => {
      if (["blood-units", "blood-inventory", "blood-requests"].includes(evt?.entity)) {
        fetchAll();
      }
    });
  }, [subscribeDataRefresh, fetchAll]);

  const today = new Date().toISOString().split("T")[0];
  const soonDate = new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0];

  const availableUnitsCount = useMemo(() => units.filter((u) => u.status === "Available").length, [units]);
  const quarantinedCount = useMemo(() => units.filter((u) => u.status === "Quarantined").length, [units]);
  const expiringSoonCount = useMemo(
    () => units.filter((u) => u.status === "Available" && u.expiryDate >= today && u.expiryDate <= soonDate).length,
    [units, today, soonDate]
  );

  const handleRegisterUnit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/bloodbank/units", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(unitForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to register blood unit");
      showToast("success", `Blood unit ${data.unit?.unitCode} registered (${data.unit?.status}).`);
      setShowAddUnit(false);
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReserveFefo = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/bloodbank/units/reserve-fefo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reserveForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Insufficient cleared stock for FEFO reservation");
      showToast("success", `Reserved ${data.reservedUnits?.length || reserveForm.unitsCount} unit(s) using FEFO.`);
      setShowReserveModal(false);
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDisposeUnit = async (unit, nextStatus = "Disposed") => {
    try {
      const res = await apiFetch(`/api/bloodbank/units/${unit._id}/dispose`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nextStatus, reason: `Updated via Blood Unit FEFO Manager` }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Update failed");
      showToast("success", `Unit ${unit.unitCode} marked ${nextStatus}.`);
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    }
  };

  const handleFetchRouting = async (e) => {
    if (e) e.preventDefault();
    setLoadingRoute(true);
    try {
      const qs = new URLSearchParams({
        bloodGroup: routeQuery.bloodGroup,
        component: routeQuery.component,
        units: String(routeQuery.units || 1),
        state: routeQuery.state,
        city: routeQuery.city,
      });
      const res = await apiFetch(`/api/blood-requests/recommend-banks?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not evaluate routing");
      setRoutingResult(data);
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setLoadingRoute(false);
    }
  };

  useEffect(() => {
    if (activeTab === "routing" && !routingResult) {
      handleFetchRouting();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const handleCreateTransfer = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/bloodbank/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(transferForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to request transfer");
      showToast("success", `Transfer ${data.transfer?.transferNumber} created.`);
      setShowTransferModal(false);
      setTransferForm({
        fromBloodBankName: "Central Blood Bank Hub",
        toBloodBankName: "",
        bloodGroup: "O+",
        component: "Packed Red Blood Cells",
        unitsCount: 2,
        notes: "",
      });
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransferStatus = async (id, status) => {
    try {
      const res = await apiFetch(`/api/bloodbank/transfers/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Status update failed");
      showToast("success", `Transfer updated to ${status}.`);
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    }
  };

  return (
    <RolePortalLayout
      activeKey="bloodbank-units"
      title="Blood Unit FEFO & Inter-Bank Control"
      subtitle="Barcoded blood unit tracking, first-expiry-first-out (FEFO) reservation, screening compliance, and transfers"
      headerActions={
        canMutateUnits && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setShowReserveModal(true)}>
              <FaLock aria-hidden="true" />
              <span>Reserve FEFO</span>
            </button>
            <button type="button" className="cl-btn cl-btn-primary" onClick={() => setShowAddUnit(true)}>
              <FaPlus aria-hidden="true" />
              <span>Register Blood Unit</span>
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
            <button type="button" className="cm-close-btn" onClick={() => setFeedback({ type: "", text: "" })} aria-label="Dismiss">
              <FaXmark size={12} />
            </button>
          </div>
        )}

        <div className="cl-stat-grid">
          <StatCard icon={<FaDroplet />} label="Available Screened Units" value={availableUnitsCount} hint="Cleared & Ready for FEFO" accentColor="#16803D" accentBg="#ECFDF3" />
          <StatCard icon={<FaShieldHalved />} label="Quarantined Units" value={quarantinedCount} hint="Awaiting Lab Clearance" accentColor="#B45309" accentBg="#FFFBEB" />
          <StatCard icon={<FaTriangleExclamation />} label="Expiring Within 7 Days" value={expiringSoonCount} hint="Prioritized automatically in FEFO" accentColor="#DC3545" accentBg="#FFF1F2" />
          <StatCard icon={<FaArrowRightArrowLeft />} label="Inter-Bank Transfers" value={transfers.length} hint="Active & historical transfers" />
        </div>

        <div className="cm-tabs" role="tablist" aria-label="Blood Bank Modules">
          {[
            { id: "units", label: "FEFO Blood Units", count: units.length },
            { id: "routing", label: "Compatibility & Smart Bank Routing", count: routingResult?.recommendations?.length ?? "Go" },
            { id: "transfers", label: "Inter-Bank Transfers", count: transfers.length },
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
          <ErrorState title="Blood Unit Inventory Error" message={error} onRetry={fetchAll} />
        ) : (
          <>
            {activeTab === "units" && (
              <div className="cl-card">
                <div className="cl-card-head">
                  <h2 className="cl-card-title">
                    <FaDroplet color="#1769AA" aria-hidden="true" />
                    <span>Unit-Level Inventory (Sorted by Earliest Expiry First)</span>
                  </h2>
                  <div className="cm-filters">
                    <select className="cm-select" aria-label="Blood Group" value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)}>
                      <option value="All">All Groups</option>
                      {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                    </select>
                    <select className="cm-select" aria-label="Component" value={componentFilter} onChange={(e) => setComponentFilter(e.target.value)}>
                      <option value="All">All Components</option>
                      {BLOOD_COMPONENTS.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <select className="cm-select" aria-label="Unit Status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                      <option value="All">All Statuses</option>
                      {["Available", "Quarantined", "Reserved", "Issued", "Dispatched", "Expired", "Disposed"].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </div>
                {units.length === 0 ? (
                  <div className="cl-card-body">
                    <EmptyState
                      title="No blood units match the current filter"
                      description="Register collected blood bags with barcode/QR IDs and component types. Newly collected units enter quarantine until lab screening passes."
                      actionLabel={canMutateUnits ? "Register Blood Unit" : undefined}
                      onAction={canMutateUnits ? () => setShowAddUnit(true) : undefined}
                    />
                  </div>
                ) : (
                  <div className="cl-table-wrap">
                    <table className="cl-table">
                      <thead>
                        <tr>
                          <th>Unit Code</th>
                          <th>Group</th>
                          <th>Component</th>
                          <th>Collection → Expiry</th>
                          <th>Screening</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {units.map((u) => {
                          const isExpiring = u.status === "Available" && u.expiryDate <= soonDate && u.expiryDate > today;
                          return (
                            <tr key={u._id}>
                              <td>
                                <span className="cm-chip">{u.unitCode}</span>
                                <div style={{ fontSize: "0.72rem", color: "#64748B", marginTop: 2 }}>{u.storageLocation}</div>
                              </td>
                              <td><BloodGroupBadge group={u.bloodGroup} /></td>
                              <td>
                                <div style={{ fontWeight: 600 }}>{u.component}</div>
                                <div style={{ fontSize: "0.74rem", color: "#64748B" }}>{u.volumeMl} mL • {u.batchId}</div>
                              </td>
                              <td>
                                <div>{u.collectionDate} → <strong style={{ color: isExpiring ? "#B45309" : "#102A43" }}>{u.expiryDate}</strong></div>
                                {isExpiring && <div style={{ fontSize: "0.72rem", color: "#B45309", fontWeight: 600 }}>Expiring within 7 days</div>}
                              </td>
                              <td>
                                <StatusBadge status={u.screeningStatus === "Cleared" ? "Verified" : u.screeningStatus} />
                              </td>
                              <td><StatusBadge status={u.status} /></td>
                              <td>
                                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                  <button type="button" className="cl-btn cl-btn-secondary cm-btn-sm" onClick={() => setQrUnit(u)}>
                                    <FaQrcode aria-hidden="true" />
                                    <span>QR</span>
                                  </button>
                                  {canMutateUnits && ["Available", "Quarantined"].includes(u.status) && (
                                    <button type="button" className="cl-btn cl-btn-emergency cm-btn-sm" onClick={() => handleDisposeUnit(u, "Disposed")}>
                                      <FaTrashCan aria-hidden="true" />
                                      <span>Dispose</span>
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

            {activeTab === "routing" && (
              <div className="cl-card">
                <div className="cl-card-head">
                  <h2 className="cl-card-title">
                    <FaCompass color="#1769AA" aria-hidden="true" />
                    <span>Component Compatibility & Ranked Blood Bank Advisor</span>
                  </h2>
                </div>
                <div className="cl-card-body" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                  <div className="cm-banner cm-banner-info">
                    <span>
                      {routingResult?.compatibility?.disclaimer ||
                        "Component compatibility screening guidance requires mandatory laboratory crossmatching and qualified clinician sign-off prior to transfusion."}
                    </span>
                  </div>

                  <form onSubmit={handleFetchRouting} className="cm-filters">
                    <select className="cm-select" value={routeQuery.bloodGroup} onChange={(e) => setRouteQuery({ ...routeQuery, bloodGroup: e.target.value })}>
                      {BLOOD_GROUPS.map((g) => <option key={g} value={g}>Recipient: {g}</option>)}
                    </select>
                    <select className="cm-select" value={routeQuery.component} onChange={(e) => setRouteQuery({ ...routeQuery, component: e.target.value })}>
                      {BLOOD_COMPONENTS.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <input
                      type="number"
                      min="1"
                      max="50"
                      className="cm-input"
                      style={{ width: 90 }}
                      value={routeQuery.units}
                      onChange={(e) => setRouteQuery({ ...routeQuery, units: e.target.value })}
                      aria-label="Required units"
                    />
                    <input
                      className="cm-input"
                      placeholder="City (optional)"
                      value={routeQuery.city}
                      onChange={(e) => setRouteQuery({ ...routeQuery, city: e.target.value })}
                    />
                    <button type="submit" className="cl-btn cl-btn-primary" disabled={loadingRoute}>
                      {loadingRoute ? "Evaluating..." : "Recommend Banks"}
                    </button>
                  </form>

                  {routingResult?.compatibility && (
                    <div style={{ padding: 14, borderRadius: 12, background: "#F8FAFC", border: "1px solid #E5EAF0" }}>
                      <strong style={{ color: "#102A43", fontSize: "0.9rem" }}>
                        Compatible Donor Groups ({routingResult.compatibility.component} for {routeQuery.bloodGroup}):
                      </strong>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                        {(routingResult.compatibility.compatibleDonorGroups || []).map((g) => (
                          <BloodGroupBadge key={g} group={g} />
                        ))}
                      </div>
                    </div>
                  )}

                  {!routingResult?.recommendations?.length ? (
                    <EmptyState
                      title="No verified blood banks ranked yet"
                      description="Register verified blood bank organizations or add available blood units to compute real-time routing rankings."
                    />
                  ) : (
                    <div className="cl-table-wrap">
                      <table className="cl-table">
                        <thead>
                          <tr>
                            <th>Blood Bank</th>
                            <th>Location</th>
                            <th>Exact Match Stock</th>
                            <th>Compatible Stock</th>
                            <th>Verification</th>
                            <th>Score</th>
                          </tr>
                        </thead>
                        <tbody>
                          {routingResult.recommendations.map((rec) => (
                            <tr key={rec.bankId || rec.name}>
                              <td style={{ fontWeight: 700 }}>{rec.name}</td>
                              <td>{[rec.city, rec.state].filter(Boolean).join(", ") || "Regional Hub"}</td>
                              <td>{rec.exactUnitsAvailable} units</td>
                              <td>{rec.compatibleUnitsAvailable} units</td>
                              <td><StatusBadge status={rec.verificationStatus || "Pending"} /></td>
                              <td><strong>{rec.matchScore}</strong></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "transfers" && (
              <div className="cl-card">
                <div className="cl-card-head">
                  <h2 className="cl-card-title">
                    <FaArrowRightArrowLeft color="#1769AA" aria-hidden="true" />
                    <span>Inter-Bank Stock Transfer Coordination</span>
                  </h2>
                  {canMutateUnits && (
                    <button type="button" className="cl-btn cl-btn-primary cm-btn-sm" onClick={() => setShowTransferModal(true)}>
                      <FaPlus aria-hidden="true" />
                      <span>Initiate Transfer</span>
                    </button>
                  )}
                </div>
                {transfers.length === 0 ? (
                  <div className="cl-card-body">
                    <EmptyState
                      title="No inter-bank transfers logged"
                      description="Coordinate inter-facility blood bag transfers with full dispatch and receipt tracking."
                      actionLabel={canMutateUnits ? "Request Stock Transfer" : undefined}
                      onAction={canMutateUnits ? () => setShowTransferModal(true) : undefined}
                    />
                  </div>
                ) : (
                  <div className="cl-table-wrap">
                    <table className="cl-table">
                      <thead>
                        <tr>
                          <th>Transfer #</th>
                          <th>From → To Facility</th>
                          <th>Blood Group & Component</th>
                          <th>Units</th>
                          <th>Status</th>
                          {canMutateUnits && <th>Workflow Action</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {transfers.map((tr) => (
                          <tr key={tr._id}>
                            <td><span className="cm-chip">{tr.transferNumber}</span></td>
                            <td>{tr.fromBloodBankName} → <strong>{tr.toBloodBankName}</strong></td>
                            <td><BloodGroupBadge group={tr.bloodGroup} /> <span style={{ marginLeft: 6 }}>{tr.component}</span></td>
                            <td>{tr.unitsCount}</td>
                            <td><StatusBadge status={tr.status} /></td>
                            {canMutateUnits && (
                              <td>
                                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                  {tr.status === "Requested" && (
                                    <button type="button" className="cl-btn cl-btn-primary cm-btn-sm" onClick={() => handleTransferStatus(tr._id, "Approved")}>Approve</button>
                                  )}
                                  {tr.status === "Approved" && (
                                    <button type="button" className="cl-btn cl-btn-secondary cm-btn-sm" onClick={() => handleTransferStatus(tr._id, "Dispatched")}>Dispatch</button>
                                  )}
                                  {tr.status === "Dispatched" && (
                                    <button type="button" className="cl-btn cl-btn-teal cm-btn-sm" onClick={() => handleTransferStatus(tr._id, "Received")}>Confirm Receipt</button>
                                  )}
                                </div>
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

      {/* Add Unit Modal */}
      {showAddUnit && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="add-unit-title">
          <div className="cm-modal">
            <div className="cm-modal-head">
              <h3 id="add-unit-title" className="cm-modal-title">Register Collected Blood Unit</h3>
              <button type="button" className="cm-close-btn" onClick={() => setShowAddUnit(false)} aria-label="Close"><FaXmark /></button>
            </div>
            <form onSubmit={handleRegisterUnit}>
              <div className="cm-modal-body">
                <div className="cm-form-grid">
                  <div className="cm-field">
                    <label className="cm-label">Blood Group<span className="cm-label-req">*</span></label>
                    <select className="cm-select" value={unitForm.bloodGroup} onChange={(e) => setUnitForm({ ...unitForm, bloodGroup: e.target.value })}>
                      {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Component<span className="cm-label-req">*</span></label>
                    <select className="cm-select" value={unitForm.component} onChange={(e) => setUnitForm({ ...unitForm, component: e.target.value })}>
                      {BLOOD_COMPONENTS.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Collection Date<span className="cm-label-req">*</span></label>
                    <input type="date" className="cm-input" required value={unitForm.collectionDate} onChange={(e) => setUnitForm({ ...unitForm, collectionDate: e.target.value })} />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Expiry Date<span className="cm-label-req">*</span></label>
                    <input type="date" className="cm-input" required value={unitForm.expiryDate} onChange={(e) => setUnitForm({ ...unitForm, expiryDate: e.target.value })} />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Volume (mL)</label>
                    <input type="number" className="cm-input" min="50" max="600" value={unitForm.volumeMl} onChange={(e) => setUnitForm({ ...unitForm, volumeMl: Number(e.target.value) })} />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Storage Location</label>
                    <input className="cm-input" value={unitForm.storageLocation} onChange={(e) => setUnitForm({ ...unitForm, storageLocation: e.target.value })} />
                  </div>
                  <div className="cm-field cm-field-full">
                    <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.875rem", fontWeight: 600 }}>
                      <input type="checkbox" checked={unitForm.markScreenedCleared} onChange={(e) => setUnitForm({ ...unitForm, markScreenedCleared: e.target.checked })} />
                      Lab Screening Already Cleared (Unchecked places unit in Quarantine until Lab Verification)
                    </label>
                  </div>
                </div>
              </div>
              <div className="cm-modal-foot">
                <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setShowAddUnit(false)}>Cancel</button>
                <button type="submit" className="cl-btn cl-btn-primary" disabled={submitting}>Register & Generate QR</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reserve FEFO Modal */}
      {showReserveModal && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="fefo-modal-title">
          <div className="cm-modal">
            <div className="cm-modal-head">
              <h3 id="fefo-modal-title" className="cm-modal-title">Atomic FEFO Unit Reservation</h3>
              <button type="button" className="cm-close-btn" onClick={() => setShowReserveModal(false)} aria-label="Close"><FaXmark /></button>
            </div>
            <form onSubmit={handleReserveFefo}>
              <div className="cm-modal-body">
                <div className="cm-form-grid">
                  <div className="cm-field">
                    <label className="cm-label">Blood Group</label>
                    <select className="cm-select" value={reserveForm.bloodGroup} onChange={(e) => setReserveForm({ ...reserveForm, bloodGroup: e.target.value })}>
                      {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Component</label>
                    <select className="cm-select" value={reserveForm.component} onChange={(e) => setReserveForm({ ...reserveForm, component: e.target.value })}>
                      {BLOOD_COMPONENTS.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Units Count</label>
                    <input type="number" min="1" max="20" className="cm-input" value={reserveForm.unitsCount} onChange={(e) => setReserveForm({ ...reserveForm, unitsCount: Number(e.target.value) })} />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Blood Request ID<span className="cm-label-req">*</span></label>
                    <input className="cm-input" required placeholder="e.g. BR-17100023" value={reserveForm.requestId} onChange={(e) => setReserveForm({ ...reserveForm, requestId: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="cm-modal-foot">
                <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setShowReserveModal(false)}>Cancel</button>
                <button type="submit" className="cl-btn cl-btn-primary" disabled={submitting}>Reserve Earliest Expiring Units</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Initiate Transfer Modal */}
      {showTransferModal && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="trn-title">
          <div className="cm-modal">
            <div className="cm-modal-head">
              <h3 id="trn-title" className="cm-modal-title">Initiate Inter-Bank Stock Transfer</h3>
              <button type="button" className="cm-close-btn" onClick={() => setShowTransferModal(false)} aria-label="Close"><FaXmark /></button>
            </div>
            <form onSubmit={handleCreateTransfer}>
              <div className="cm-modal-body">
                <div className="cm-form-grid">
                  <div className="cm-field">
                    <label className="cm-label">Source Blood Bank<span className="cm-label-req">*</span></label>
                    <input className="cm-input" required value={transferForm.fromBloodBankName} onChange={(e) => setTransferForm({ ...transferForm, fromBloodBankName: e.target.value })} />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Destination Blood Bank<span className="cm-label-req">*</span></label>
                    <input className="cm-input" required value={transferForm.toBloodBankName} onChange={(e) => setTransferForm({ ...transferForm, toBloodBankName: e.target.value })} />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Blood Group</label>
                    <select className="cm-select" value={transferForm.bloodGroup} onChange={(e) => setTransferForm({ ...transferForm, bloodGroup: e.target.value })}>
                      {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Units</label>
                    <input type="number" min="1" max="100" className="cm-input" value={transferForm.unitsCount} onChange={(e) => setTransferForm({ ...transferForm, unitsCount: Number(e.target.value) })} />
                  </div>
                </div>
              </div>
              <div className="cm-modal-foot">
                <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setShowTransferModal(false)}>Cancel</button>
                <button type="submit" className="cl-btn cl-btn-primary" disabled={submitting}>Submit Transfer Request</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QR Code Preview Modal */}
      {qrUnit && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="qr-title">
          <div className="cm-modal" style={{ maxWidth: 420 }}>
            <div className="cm-modal-head">
              <h3 id="qr-title" className="cm-modal-title">Unit QR Verification Label</h3>
              <button type="button" className="cm-close-btn" onClick={() => setQrUnit(null)} aria-label="Close"><FaXmark /></button>
            </div>
            <div className="cm-modal-body" style={{ alignItems: "center", textAlign: "center" }}>
              {qrUnit.qrCodeDataUrl ? (
                <img src={qrUnit.qrCodeDataUrl} alt={`QR verification code for ${qrUnit.unitCode}`} style={{ width: 180, height: 180, borderRadius: 12, border: "1px solid #E5EAF0" }} />
              ) : (
                <div style={{ padding: 24, border: "1px dashed #CBD5E1", borderRadius: 12 }}>QR encoded as {qrUnit.unitCode}</div>
              )}
              <div className="cm-chip" style={{ fontSize: "0.95rem" }}>{qrUnit.unitCode}</div>
              <div style={{ fontSize: "0.85rem", color: "#475569" }}>
                {qrUnit.bloodGroup} • {qrUnit.component} • Expires {qrUnit.expiryDate}
              </div>
              <Link
                to={`/verify/blood-unit/${encodeURIComponent(qrUnit.unitCode)}`}
                className="cl-btn cl-btn-secondary"
              >
                Open Public Verification View
              </Link>
            </div>
          </div>
        </div>
      )}
    </RolePortalLayout>
  );
}
