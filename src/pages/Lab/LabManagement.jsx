import React, { useCallback, useEffect, useState } from "react";
import { useUser } from "@clerk/clerk-react";
import { FaCircleCheck, FaFlaskVial, FaPlus, FaTriangleExclamation, FaXmark } from "react-icons/fa6";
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

const TEST_TYPES = [
  "Blood Grouping & Rh",
  "Viral Screening (HIV/HBV/HCV)",
  "Crossmatch Verification",
  "Complete Blood Count",
  "Hemoglobin Check",
  "Other",
];

export default function LabManagement() {
  const { user } = useUser();
  const userRole = String(
    user?.unsafeMetadata?.role || user?.publicMetadata?.role || localStorage.getItem("userRole") || ""
  )
    .toLowerCase()
    .trim();

  const canOrder = ["super_admin", "admin", "lab_technician", "blood_bank_admin", "blood_bank_staff", "hospital_admin", "hospital_staff", "doctor"].includes(userRole);
  const canVerify = ["super_admin", "admin", "lab_technician", "blood_bank_admin", "blood_bank_staff", "doctor"].includes(userRole);

  const [tests, setTests] = useState([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [submitting, setSubmitting] = useState(false);

  const [showOrderModal, setShowOrderModal] = useState(false);
  const [verifyTarget, setVerifyTarget] = useState(null);

  const [orderForm, setOrderForm] = useState({
    testType: "Viral Screening (HIV/HBV/HCV)",
    patientName: "",
    patientId: "",
    bloodUnitId: "",
    bloodRequestId: "",
    notes: "",
  });

  const [verifyForm, setVerifyForm] = useState({
    status: "Verified Clear",
    resultSummary: "",
    notes: "",
  });

  const showToast = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback({ type: "", text: "" }), 5000);
  };

  const fetchTests = useCallback(async () => {
    setError("");
    try {
      const qs = statusFilter !== "All" ? `?status=${encodeURIComponent(statusFilter)}` : "";
      const res = await apiFetch(`/api/labs${qs}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to load lab tests");
      setTests(data.tests || []);
    } catch (err) {
      setError(err.message || "Could not load laboratory records.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchTests();
  }, [fetchTests]);

  const handleOrderTest = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/labs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to order lab panel");
      showToast("success", `Sample ${data.test?.sampleCode} queued for laboratory testing.`);
      setShowOrderModal(false);
      setOrderForm({
        testType: "Viral Screening (HIV/HBV/HCV)",
        patientName: "",
        patientId: "",
        bloodUnitId: "",
        bloodRequestId: "",
        notes: "",
      });
      fetchTests();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    if (!verifyTarget) return;
    setSubmitting(true);
    try {
      const res = await apiFetch(`/api/labs/${verifyTarget._id}/verify`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(verifyForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Verification failed");
      showToast("success", `Sample ${verifyTarget.sampleCode} finalized as ${verifyForm.status}.`);
      setVerifyTarget(null);
      fetchTests();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const pendingCount = tests.filter((t) => ["Sample Collected", "Processing", "Pending Verification"].includes(t.status)).length;
  const clearedCount = tests.filter((t) => t.status === "Verified Clear").length;
  const reactiveCount = tests.filter((t) => t.status === "Flagged Reactive").length;

  return (
    <RolePortalLayout
      activeKey="lab-management"
      title="Laboratory Screening & Crossmatch"
      subtitle="Clinical diagnostics, infectious-disease blood bag screening, and authorized unit clearance"
      headerActions={
        canOrder && (
          <button type="button" className="cl-btn cl-btn-primary" onClick={() => setShowOrderModal(true)}>
            <FaPlus aria-hidden="true" />
            <span>Order Lab Panel</span>
          </button>
        )
      }
    >
      <div className="cm-page">
        {feedback.text && (
          <div role="status" className={`cm-banner ${feedback.type === "error" ? "cm-banner-error" : "cm-banner-success"}`}>
            <span>{feedback.text}</span>
            <button type="button" className="cm-close-btn" onClick={() => setFeedback({ type: "", text: "" })} aria-label="Dismiss"><FaXmark size={12} /></button>
          </div>
        )}

        <div className="cl-stat-grid">
          <StatCard icon={<FaFlaskVial />} label="Total Lab Panels" value={tests.length} hint="Diagnostic & screening queue" />
          <StatCard icon={<FaFlaskVial />} label="Awaiting Verification" value={pendingCount} hint="Active laboratory queue" accentColor="#B45309" accentBg="#FFFBEB" />
          <StatCard icon={<FaCircleCheck />} label="Verified Clear" value={clearedCount} hint="Approved / negative screening" accentColor="#16803D" accentBg="#ECFDF3" />
          <StatCard icon={<FaTriangleExclamation />} label="Flagged Reactive" value={reactiveCount} hint="Auto-quarantines linked unit" accentColor="#DC3545" accentBg="#FFF1F2" />
        </div>

        <div className="cl-card">
          <div className="cl-card-head">
            <h2 className="cl-card-title">
              <FaFlaskVial color="#1769AA" aria-hidden="true" />
              <span>Laboratory Sample Queue</span>
            </h2>
            <select className="cm-select" aria-label="Filter lab status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="All">All Statuses</option>
              {["Sample Collected", "Processing", "Pending Verification", "Verified Clear", "Flagged Reactive", "Cancelled"].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="cl-card-body"><LoadingSkeleton rows={4} height={52} /></div>
          ) : error ? (
            <div className="cl-card-body"><ErrorState title="Laboratory Error" message={error} onRetry={fetchTests} /></div>
          ) : tests.length === 0 ? (
            <div className="cl-card-body">
              <EmptyState
                title="No laboratory panels logged"
                description="Order viral screening or crossmatch verification panels for patients or quarantined blood units."
                actionLabel={canOrder ? "Order Lab Panel" : undefined}
                onAction={canOrder ? () => setShowOrderModal(true) : undefined}
              />
            </div>
          ) : (
            <div className="cl-table-wrap">
              <table className="cl-table">
                <thead>
                  <tr>
                    <th>Sample Code</th>
                    <th>Test Panel</th>
                    <th>Patient / Blood Unit Ref</th>
                    <th>Result Summary</th>
                    <th>Status</th>
                    {canVerify && <th>Verification</th>}
                  </tr>
                </thead>
                <tbody>
                  {tests.map((t) => (
                    <tr key={t._id}>
                      <td><span className="cm-chip">{t.sampleCode}</span></td>
                      <td style={{ fontWeight: 600 }}>{t.testType}</td>
                      <td>
                        <div>{t.patientName || (t.bloodUnitId ? `Unit ID: ${t.bloodUnitId}` : "General Sample")}</div>
                        {t.bloodRequestId && <div style={{ fontSize: "0.74rem", color: "#64748B" }}>Req: {t.bloodRequestId}</div>}
                      </td>
                      <td>
                        <div>{t.resultSummary || "Pending evaluation"}</div>
                        {t.verifiedBy && <div style={{ fontSize: "0.74rem", color: "#64748B" }}>Verified by {t.verifiedBy}</div>}
                      </td>
                      <td>
                        <StatusBadge
                          status={
                            t.status === "Verified Clear"
                              ? "Verified"
                              : t.status === "Flagged Reactive"
                              ? "Critical"
                              : t.status
                          }
                        />
                      </td>
                      {canVerify && (
                        <td>
                          <button
                            type="button"
                            className="cl-btn cl-btn-primary cm-btn-sm"
                            onClick={() => {
                              setVerifyTarget(t);
                              setVerifyForm({ status: "Verified Clear", resultSummary: t.resultSummary || "", notes: t.notes || "" });
                            }}
                          >
                            Update / Verify
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Order Lab Panel Modal */}
      {showOrderModal && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="lab-order-title">
          <div className="cm-modal">
            <div className="cm-modal-head">
              <h3 id="lab-order-title" className="cm-modal-title">Order Laboratory Panel</h3>
              <button type="button" className="cm-close-btn" onClick={() => setShowOrderModal(false)} aria-label="Close"><FaXmark /></button>
            </div>
            <form onSubmit={handleOrderTest}>
              <div className="cm-modal-body">
                <div className="cm-form-grid">
                  <div className="cm-field cm-field-full">
                    <label className="cm-label">Test Type<span className="cm-label-req">*</span></label>
                    <select className="cm-select" value={orderForm.testType} onChange={(e) => setOrderForm({ ...orderForm, testType: e.target.value })}>
                      {TEST_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Patient Name</label>
                    <input className="cm-input" value={orderForm.patientName} onChange={(e) => setOrderForm({ ...orderForm, patientName: e.target.value })} />
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Linked Blood Unit _id (optional)</label>
                    <input className="cm-input" placeholder="e.g. bu_xxxx" value={orderForm.bloodUnitId} onChange={(e) => setOrderForm({ ...orderForm, bloodUnitId: e.target.value })} />
                  </div>
                  <div className="cm-field cm-field-full">
                    <label className="cm-label">Clinical Notes</label>
                    <textarea className="cm-textarea" value={orderForm.notes} onChange={(e) => setOrderForm({ ...orderForm, notes: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="cm-modal-foot">
                <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setShowOrderModal(false)}>Cancel</button>
                <button type="submit" className="cl-btn cl-btn-primary" disabled={submitting}>Create Lab Order</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Verify Lab Result Modal */}
      {verifyTarget && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="lab-verify-title">
          <div className="cm-modal">
            <div className="cm-modal-head">
              <h3 id="lab-verify-title" className="cm-modal-title">Verify Sample {verifyTarget.sampleCode}</h3>
              <button type="button" className="cm-close-btn" onClick={() => setVerifyTarget(null)} aria-label="Close"><FaXmark /></button>
            </div>
            <form onSubmit={handleVerifySubmit}>
              <div className="cm-modal-body">
                <div className="cm-field">
                  <label className="cm-label">Outcome Status<span className="cm-label-req">*</span></label>
                  <select className="cm-select" value={verifyForm.status} onChange={(e) => setVerifyForm({ ...verifyForm, status: e.target.value })}>
                    <option value="Processing">Processing</option>
                    <option value="Pending Verification">Pending Verification</option>
                    <option value="Verified Clear">Verified Clear (Releases linked unit)</option>
                    <option value="Flagged Reactive">Flagged Reactive (Quarantines linked unit)</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
                <div className="cm-field">
                  <label className="cm-label">Result Summary</label>
                  <input className="cm-input" placeholder="e.g. Non-reactive HIV/HBV/HCV; Crossmatch compatible" value={verifyForm.resultSummary} onChange={(e) => setVerifyForm({ ...verifyForm, resultSummary: e.target.value })} />
                </div>
                <div className="cm-field">
                  <label className="cm-label">Verification Notes</label>
                  <textarea className="cm-textarea" value={verifyForm.notes} onChange={(e) => setVerifyForm({ ...verifyForm, notes: e.target.value })} />
                </div>
              </div>
              <div className="cm-modal-foot">
                <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setVerifyTarget(null)}>Cancel</button>
                <button type="submit" className="cl-btn cl-btn-primary" disabled={submitting}>Finalize Verification</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </RolePortalLayout>
  );
}
