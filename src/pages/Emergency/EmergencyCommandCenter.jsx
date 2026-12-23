import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useUser } from "@clerk/clerk-react";
import {
  FaBell,
  FaBellSlash,
  FaCheckDouble,
  FaCircleExclamation,
  FaCompass,
  FaPlus,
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

export default function EmergencyCommandCenter() {
  const { user } = useUser();
  const { subscribeDataRefresh } = useNotifications();
  const userRole = String(
    user?.unsafeMetadata?.role || user?.publicMetadata?.role || localStorage.getItem("userRole") || ""
  )
    .toLowerCase()
    .trim();
  const canOperate = [
    "super_admin",
    "admin",
    "hospital_admin",
    "hospital_staff",
    "doctor",
    "nurse",
    "blood_bank_admin",
    "blood_bank_staff",
  ].includes(userRole);

  const [bloodRequests, setBloodRequests] = useState([]);
  const [donorEmergencies, setDonorEmergencies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const [soundEnabled, setSoundEnabled] = useState(false);
  const [acknowledgedIds, setAcknowledgedIds] = useState({});
  const [matchedBanksModal, setMatchedBanksModal] = useState(null);
  const [showEmergencyForm, setShowEmergencyForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [reqForm, setReqForm] = useState({
    bloodGroup: "O-",
    units: 2,
    urgency: "Critical",
    hospital: "",
    state: "",
    city: "",
    reason: "Acute Trauma / Emergency Surgery",
  });

  const showToast = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback({ type: "", text: "" }), 5500);
  };

  const playChime = useCallback(() => {
    if (!soundEnabled) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 660;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      setTimeout(() => {
        osc.stop();
        ctx.close().catch(() => {});
      }, 220);
    } catch {
      // Ignore autoplay restrictions
    }
  }, [soundEnabled]);

  const fetchAll = useCallback(async () => {
    setError("");
    try {
      const [brRes, emRes] = await Promise.all([
        apiFetch("/api/blood-requests"),
        apiFetch("/api/emergency-requests"),
      ]);
      const [brData, emData] = await Promise.all([
        brRes.json().catch(() => []),
        emRes.json().catch(() => []),
      ]);
      setBloodRequests(Array.isArray(brData) ? brData : []);
      setDonorEmergencies(Array.isArray(emData) ? emData : []);
    } catch {
      setError("Failed to load emergency blood requests.");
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
      if (evt?.entity === "blood-requests" || evt?.entity === "emergency") {
        fetchAll();
        playChime();
      }
    });
  }, [subscribeDataRefresh, fetchAll, playChime]);

  const criticalRequests = useMemo(() => {
    return bloodRequests.filter(
      (r) =>
        ["Critical", "Urgent", "Emergency"].includes(r.urgency) &&
        !["Completed", "Rejected", "Cancelled", "Expired"].includes(r.status)
    );
  }, [bloodRequests]);

  const unackCount = useMemo(
    () => criticalRequests.filter((r) => !acknowledgedIds[r._id]).length,
    [criticalRequests, acknowledgedIds]
  );

  const handleAcknowledge = (id) => {
    setAcknowledgedIds((prev) => ({ ...prev, [id]: true }));
  };

  const handleFindMatchedBanks = async (reqItem) => {
    try {
      const qs = new URLSearchParams({
        bloodGroup: reqItem.bloodGroup || "O+",
        component: reqItem.component || "Whole Blood",
        units: String(reqItem.units || 1),
        state: reqItem.state || "",
        city: reqItem.city || "",
      });
      const res = await apiFetch(`/api/blood-requests/recommend-banks?${qs.toString()}`);
      const data = await res.json();
      setMatchedBanksModal({ request: reqItem, ...data });
    } catch {
      showToast("error", "Unable to look up matching blood banks right now.");
    }
  };

  const handleStateTransition = async (reqItem, targetStatus, reserveUnitsFefo = false) => {
    try {
      const res = await apiFetch(`/api/blood-requests/${reqItem._id}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetStatus,
          reserveUnitsFefo,
          notes: `Transitioned via Emergency Command Center`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "State transition not permitted");
      showToast("success", `Requisition #${reqItem.requestNumber} moved to ${targetStatus}.`);
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    }
  };

  const handleCreateCriticalRequest = async (e) => {
    e.preventDefault();
    if (!user?.id) {
      showToast("error", "Sign in required to submit a blood requisition.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch(`/api/patient/${user.id}/blood-requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          request: reqForm,
          email: user.primaryEmailAddress?.emailAddress || "",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to submit emergency requisition");
      showToast("success", "Critical requisition submitted and queued in real time.");
      setShowEmergencyForm(false);
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <RolePortalLayout
      activeKey="emergency-command"
      title="Emergency Blood Command Center"
      subtitle="Priority triage queue, verified blood bank matching, atomic FEFO stock reservation, and alert controls"
      headerActions={
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className="cl-btn cl-btn-secondary"
            onClick={() => setSoundEnabled((v) => !v)}
            aria-pressed={soundEnabled}
          >
            {soundEnabled ? <FaBell aria-hidden="true" /> : <FaBellSlash aria-hidden="true" />}
            <span>{soundEnabled ? "Chime On (Click to Mute)" : "Alerts Muted"}</span>
          </button>
          <button type="button" className="cl-btn cl-btn-emergency" onClick={() => setShowEmergencyForm(true)}>
            <FaPlus aria-hidden="true" />
            <span>Submit Critical Request</span>
          </button>
        </div>
      }
    >
      <div className="cm-page">
        <div className="cm-banner cm-banner-warning" role="note">
          <span>
            <strong>Clinical Safety Notice:</strong> HemoCare coordinates hospital blood requisitions and blood bank inventory availability. It does <strong>not</strong> replace Emergency Medical Services (Dial 112 / 108 in immediate life-threatening emergencies). Patient identities are privacy-shielded in broadcasts.
          </span>
        </div>

        {feedback.text && (
          <div role="status" className={`cm-banner ${feedback.type === "error" ? "cm-banner-error" : "cm-banner-success"}`}>
            <span>{feedback.text}</span>
            <button type="button" className="cm-close-btn" onClick={() => setFeedback({ type: "", text: "" })} aria-label="Dismiss"><FaXmark size={12} /></button>
          </div>
        )}

        <div className="cl-stat-grid">
          <StatCard
            icon={<FaCircleExclamation />}
            label="Active Critical / Urgent"
            value={criticalRequests.length}
            hint={`${unackCount} unacknowledged on console`}
            accentColor="#DC3545"
            accentBg="#FFF1F2"
          />
          <StatCard
            icon={<FaTriangleExclamation />}
            label="Active Donor Broadcasts"
            value={donorEmergencies.length}
            hint="Opted-in donor emergency alerts"
            accentColor="#B45309"
            accentBg="#FFFBEB"
          />
          <StatCard
            icon={<FaCheckDouble />}
            label="Fulfilled Requisitions"
            value={bloodRequests.filter((r) => ["Completed", "Received", "Blood Ready"].includes(r.status)).length}
            hint="Tracked across timeline"
            accentColor="#16803D"
            accentBg="#ECFDF3"
          />
          <StatCard
            icon={<FaCompass />}
            label="Alert Audio Mode"
            value={soundEnabled ? "Armed" : "Muted"}
            hint="Anti-fatigue calm toggle"
          />
        </div>

        <div className="cl-card">
          <div className="cl-card-head">
            <h2 className="cl-card-title">
              <FaCircleExclamation color="#DC3545" aria-hidden="true" />
              <span>Priority Emergency Requisitions Queue</span>
            </h2>
          </div>

          {loading ? (
            <div className="cl-card-body"><LoadingSkeleton rows={4} height={58} /></div>
          ) : error ? (
            <div className="cl-card-body"><ErrorState title="Command Center Error" message={error} onRetry={fetchAll} /></div>
          ) : criticalRequests.length === 0 ? (
            <div className="cl-card-body">
              <EmptyState
                title="No active critical emergencies"
                description="All urgent and critical blood requests are currently fulfilled or resolved."
              />
            </div>
          ) : (
            <div className="cl-table-wrap">
              <table className="cl-table">
                <thead>
                  <tr>
                    <th>Request #</th>
                    <th>Group & Units</th>
                    <th>Hospital & Region</th>
                    <th>Urgency</th>
                    <th>Current Stage</th>
                    <th>Operations</th>
                  </tr>
                </thead>
                <tbody>
                  {criticalRequests.map((reqItem) => {
                    const isAck = Boolean(acknowledgedIds[reqItem._id]);
                    return (
                      <tr key={reqItem._id} style={!isAck ? { background: "#FFF9F9" } : undefined}>
                        <td>
                          <span className="cm-chip">{reqItem.requestNumber}</span>
                          <div style={{ fontSize: "0.72rem", color: "#64748B", marginTop: 2 }}>
                            {reqItem.createdAt ? new Date(reqItem.createdAt).toLocaleString() : ""}
                          </div>
                        </td>
                        <td>
                          <BloodGroupBadge group={reqItem.bloodGroup} />
                          <strong style={{ marginLeft: 8 }}>{reqItem.units} unit(s)</strong>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{reqItem.hospitalName || "Assigned Facility Pending"}</div>
                          <div style={{ fontSize: "0.75rem", color: "#64748B" }}>
                            {[reqItem.city, reqItem.state].filter(Boolean).join(", ") || "Regional"}
                          </div>
                        </td>
                        <td><StatusBadge status={reqItem.urgency || "Critical"} /></td>
                        <td><StatusBadge status={reqItem.status || "Pending"} /></td>
                        <td>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            {!isAck && (
                              <button type="button" className="cl-btn cl-btn-secondary cm-btn-sm" onClick={() => handleAcknowledge(reqItem._id)}>
                                Acknowledge
                              </button>
                            )}
                            <button type="button" className="cl-btn cl-btn-primary cm-btn-sm" onClick={() => handleFindMatchedBanks(reqItem)}>
                              Match Banks
                            </button>
                            {canOperate && (reqItem.status === "Pending" || reqItem.status === "Submitted") && (
                              <button type="button" className="cl-btn cl-btn-teal cm-btn-sm" onClick={() => handleStateTransition(reqItem, "Under Review")}>
                                Review
                              </button>
                            )}
                            {canOperate && reqItem.status === "Under Review" && (
                              <button type="button" className="cl-btn cl-btn-teal cm-btn-sm" onClick={() => handleStateTransition(reqItem, "Approved")}>
                                Approve
                              </button>
                            )}
                            {canOperate && reqItem.status === "Approved" && (
                              <button type="button" className="cl-btn cl-btn-primary cm-btn-sm" onClick={() => handleStateTransition(reqItem, "Stock Reserved", true)}>
                                Reserve FEFO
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
      </div>

      {/* Matched Blood Banks Modal */}
      {matchedBanksModal && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="match-modal-title">
          <div className="cm-modal">
            <div className="cm-modal-head">
              <h3 id="match-modal-title" className="cm-modal-title">
                Smart Bank Match — {matchedBanksModal.request?.bloodGroup} ({matchedBanksModal.request?.units}u)
              </h3>
              <button type="button" className="cm-close-btn" onClick={() => setMatchedBanksModal(null)} aria-label="Close"><FaXmark /></button>
            </div>
            <div className="cm-modal-body">
              <div className="cm-banner cm-banner-info">
                <span>{matchedBanksModal.compatibility?.disclaimer || "Verify laboratory crossmatch prior to transfusion."}</span>
              </div>
              {!matchedBanksModal.recommendations?.length ? (
                <EmptyState title="No matched banks found" description="Try expanding region filters or check Inter-Bank Stock Transfers." />
              ) : (
                matchedBanksModal.recommendations.map((b) => (
                  <div key={b.bankId || b.name} style={{ padding: 12, borderRadius: 10, border: "1px solid #E5EAF0", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                    <div>
                      <div style={{ fontWeight: 700, color: "#102A43" }}>{b.name}</div>
                      <div style={{ fontSize: "0.78rem", color: "#64748B" }}>
                        {[b.city, b.state].filter(Boolean).join(", ")} • Exact: {b.exactUnitsAvailable}u • Compatible: {b.compatibleUnitsAvailable}u
                      </div>
                    </div>
                    <StatusBadge status={b.verificationStatus || "Pending"} />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quick Critical Request Modal */}
      {showEmergencyForm && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="emg-form-title">
          <div className="cm-modal">
            <div className="cm-modal-head">
              <h3 id="emg-form-title" className="cm-modal-title">Submit Critical Blood Requisition</h3>
              <button type="button" className="cm-close-btn" onClick={() => setShowEmergencyForm(false)} aria-label="Close"><FaXmark /></button>
            </div>
            <form onSubmit={handleCreateCriticalRequest}>
              <div className="cm-modal-body">
                <div className="cm-form-grid">
                  <div className="cm-field">
                    <label className="cm-label">Blood Group<span className="cm-label-req">*</span></label>
                    <select className="cm-select" value={reqForm.bloodGroup} onChange={(e) => setReqForm({ ...reqForm, bloodGroup: e.target.value })}>
                      {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Units Needed<span className="cm-label-req">*</span></label>
                    <input type="number" min="1" max="20" className="cm-input" required value={reqForm.units} onChange={(e) => setReqForm({ ...reqForm, units: Number(e.target.value) })} />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Hospital Name<span className="cm-label-req">*</span></label>
                    <input className="cm-input" required value={reqForm.hospital} onChange={(e) => setReqForm({ ...reqForm, hospital: e.target.value })} />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Urgency</label>
                    <select className="cm-select" value={reqForm.urgency} onChange={(e) => setReqForm({ ...reqForm, urgency: e.target.value })}>
                      <option value="Critical">Critical</option>
                      <option value="Urgent">Urgent</option>
                    </select>
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">City</label>
                    <input className="cm-input" value={reqForm.city} onChange={(e) => setReqForm({ ...reqForm, city: e.target.value })} />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">State</label>
                    <input className="cm-input" value={reqForm.state} onChange={(e) => setReqForm({ ...reqForm, state: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="cm-modal-foot">
                <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setShowEmergencyForm(false)}>Cancel</button>
                <button type="submit" className="cl-btn cl-btn-emergency" disabled={submitting}>{submitting ? "Submitting..." : "Submit Priority Requisition"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </RolePortalLayout>
  );
}
