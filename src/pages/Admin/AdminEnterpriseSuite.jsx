import React, { useCallback, useEffect, useState } from "react";
import {
  FaBuildingCircleCheck,
  FaCreditCard,
  FaDatabase,
  FaDownload,
  FaEnvelopeOpenText,
  FaGlobe,
  FaPaperPlane,
  FaPlus,
  FaRotateRight,
  FaShieldHalved,
  FaTrash,
  FaXmark,
} from "react-icons/fa6";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  StatusBadge,
} from "../../components/clinical/ClinicalPrimitives";
import "../../components/clinical/ClinicalModules.css";
import { apiFetch } from "../../utils/apiConfig";

export default function AdminEnterpriseSuite() {
  const [subTab, setSubTab] = useState("cms");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [saving, setSaving] = useState(false);

  // Data slices
  const [cms, setCms] = useState(null);
  const [emailMeta, setEmailMeta] = useState({ provider: "smtp", configured: false, jobs: [] });
  const [orgs, setOrgs] = useState([]);
  const [payments, setPayments] = useState([]);
  const [rbacMatrix, setRbacMatrix] = useState({ roles: [], matrix: {} });

  // Inline forms
  const [testEmailAddr, setTestEmailAddr] = useState("");
  const [newAnnouncement, setNewAnnouncement] = useState({ title: "", message: "", severity: "info" });
  const [newFaq, setNewFaq] = useState({ question: "", answer: "" });
  const [newOrg, setNewOrg] = useState({
    name: "",
    type: "hospital",
    state: "",
    city: "",
    licenseNumber: "",
    email: "",
  });

  const showToast = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback({ type: "", text: "" }), 5000);
  };

  const loadAll = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const [cmsRes, emailRes, orgRes, payRes, rbacRes] = await Promise.all([
        apiFetch("/api/cms/public"),
        apiFetch("/api/admin/email-jobs"),
        apiFetch("/api/organizations"),
        apiFetch("/api/payment/transactions"),
        apiFetch("/api/rbac/matrix"),
      ]);

      const [cData, eData, oData, pData, rData] = await Promise.all([
        cmsRes.json().catch(() => ({})),
        emailRes.json().catch(() => ({})),
        orgRes.json().catch(() => ({})),
        payRes.json().catch(() => ({})),
        rbacRes.json().catch(() => ({})),
      ]);

      if (cData.content) setCms(cData.content);
      setEmailMeta({
        provider: eData.provider || "smtp",
        configured: Boolean(eData.configured),
        jobs: eData.jobs || [],
      });
      setOrgs(oData.organizations || []);
      setPayments(Array.isArray(pData) ? pData : pData.transactions || []);
      setRbacMatrix({ roles: rData.roles || [], matrix: rData.matrix || {} });
    } catch {
      setError("Failed to load HemoCare Enterprise Governance controls.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveCms = async () => {
    if (!cms) return;
    setSaving(true);
    try {
      const res = await apiFetch("/api/admin/cms", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branding: cms.branding,
          hero: cms.hero,
          aboutUs: cms.aboutUs,
          announcements: cms.announcements,
          faqs: cms.faqs,
          maintenanceMode: cms.maintenanceMode,
          featureFlags: cms.featureFlags,
          policies: cms.policies,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to publish CMS settings");
      setCms(data.content);
      showToast("success", "Website CMS published and synced to public portal.");
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSendTestEmail = async (e) => {
    e.preventDefault();
    if (!testEmailAddr) return;
    setSaving(true);
    try {
      const res = await apiFetch("/api/admin/test-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: testEmailAddr }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Test email dispatch failed");
      showToast("success", `Diagnostic email processed (${data.status || "accepted"}).`);
      setTestEmailAddr("");
      loadAll();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleResendEmail = async (jobId) => {
    try {
      const res = await apiFetch(`/api/admin/email-jobs/${jobId}/resend`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Resend failed");
      showToast("success", "Email job re-dispatched.");
      loadAll();
    } catch (err) {
      showToast("error", err.message);
    }
  };

  const handleCreateOrg = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch("/api/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newOrg),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to register organization");
      showToast("success", `Organization "${data.organization?.name}" added.`);
      setNewOrg({ name: "", type: "hospital", state: "", city: "", licenseNumber: "", email: "" });
      loadAll();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyOrg = async (orgId, verificationStatus) => {
    try {
      const res = await apiFetch(`/api/organizations/${orgId}/verify`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verificationStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to update verification status");
      showToast("success", `Organization marked ${verificationStatus}.`);
      loadAll();
    } catch (err) {
      showToast("error", err.message);
    }
  };

  const handleRefundPayment = async (payId) => {
    try {
      const res = await apiFetch(`/api/payment/${payId}/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Administrative refund approved" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Refund failed");
      showToast("success", "Refund recorded.");
      loadAll();
    } catch (err) {
      showToast("error", err.message);
    }
  };

  const handleDownloadBackup = async () => {
    try {
      const res = await apiFetch("/api/admin/backup/export");
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Backup export failed");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `hemocare-sanitized-backup-${new Date().toISOString().split("T")[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast("success", "Sanitized database snapshot downloaded.");
    } catch (err) {
      showToast("error", err.message);
    }
  };

  if (loading) return <LoadingSkeleton rows={5} height={54} />;
  if (error) return <ErrorState title="Enterprise Governance Error" message={error} onRetry={loadAll} />;

  return (
    <div className="cm-page">
      {feedback.text && (
        <div role="status" className={`cm-banner ${feedback.type === "error" ? "cm-banner-error" : "cm-banner-success"}`}>
          <span>{feedback.text}</span>
          <button type="button" className="cm-close-btn" onClick={() => setFeedback({ type: "", text: "" })} aria-label="Dismiss"><FaXmark size={12} /></button>
        </div>
      )}

      <div className="cm-tabs" role="tablist" aria-label="Admin Governance Modules">
        {[
          { id: "cms", label: "Website CMS & Flags", icon: <FaGlobe /> },
          { id: "email", label: "Email Outbox", count: emailMeta.jobs.length, icon: <FaEnvelopeOpenText /> },
          { id: "orgs", label: "Organizations", count: orgs.length, icon: <FaBuildingCircleCheck /> },
          { id: "payments", label: "Payments & Refunds", count: payments.length, icon: <FaCreditCard /> },
          { id: "backup", label: "Backup & RBAC Matrix", count: rbacMatrix.roles.length, icon: <FaDatabase /> },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={subTab === t.id}
            className={`cm-tab ${subTab === t.id ? "is-active" : ""}`}
            onClick={() => setSubTab(t.id)}
          >
            {t.icon}
            <span>{t.label}</span>
            {t.count !== undefined && <span className="cm-tab-count">{t.count}</span>}
          </button>
        ))}
      </div>

      {/* 1. WEBSITE CMS */}
      {subTab === "cms" && cms && (
        <div className="cl-card">
          <div className="cl-card-head">
            <h2 className="cl-card-title"><FaGlobe color="#1769AA" /><span>Public Website Content & Feature Flags</span></h2>
            <button type="button" className="cl-btn cl-btn-primary" onClick={handleSaveCms} disabled={saving}>
              {saving ? "Publishing..." : "Publish CMS Changes"}
            </button>
          </div>
          <div className="cl-card-body" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div className="cm-form-grid">
              <div className="cm-field">
                <label className="cm-label">Platform Name</label>
                <input
                  className="cm-input"
                  value={cms.branding?.platformName || ""}
                  onChange={(e) => setCms({ ...cms, branding: { ...cms.branding, platformName: e.target.value } })}
                />
              </div>
              <div className="cm-field">
                <label className="cm-label">Emergency Helpline Display</label>
                <input
                  className="cm-input"
                  value={cms.branding?.emergencyHelpline || ""}
                  onChange={(e) => setCms({ ...cms, branding: { ...cms.branding, emergencyHelpline: e.target.value } })}
                />
              </div>
              <div className="cm-field cm-field-full">
                <label className="cm-label">Hero Headline</label>
                <input
                  className="cm-input"
                  value={cms.hero?.headline || ""}
                  onChange={(e) => setCms({ ...cms, hero: { ...cms.hero, headline: e.target.value } })}
                />
              </div>
              <div className="cm-field cm-field-full">
                <label className="cm-label">Hero Subheadline</label>
                <textarea
                  className="cm-textarea"
                  value={cms.hero?.subheadline || ""}
                  onChange={(e) => setCms({ ...cms, hero: { ...cms.hero, subheadline: e.target.value } })}
                />
              </div>
            </div>

            {/* Maintenance Mode */}
            <div style={{ padding: 14, borderRadius: 12, border: "1px solid #FDE68A", background: "#FFFBEB" }}>
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, color: "#92400E" }}>
                <input
                  type="checkbox"
                  checked={Boolean(cms.maintenanceMode?.enabled)}
                  onChange={(e) =>
                    setCms({ ...cms, maintenanceMode: { ...cms.maintenanceMode, enabled: e.target.checked } })
                  }
                />
                Enable Public Maintenance Notice Banner
              </label>
              <input
                className="cm-input"
                style={{ width: "100%", marginTop: 8 }}
                placeholder="Maintenance notice message..."
                value={cms.maintenanceMode?.message || ""}
                onChange={(e) =>
                  setCms({ ...cms, maintenanceMode: { ...cms.maintenanceMode, message: e.target.value } })
                }
              />
            </div>

            {/* Announcements */}
            <div style={{ borderTop: "1px solid #E5EAF0", paddingTop: 14 }}>
              <h3 style={{ fontSize: "0.95rem", fontWeight: 700, margin: "0 0 10px" }}>Public Announcements</h3>
              <div className="cm-filters" style={{ marginBottom: 10 }}>
                <input
                  className="cm-input"
                  placeholder="Title (e.g. Blood Drive Camp)"
                  value={newAnnouncement.title}
                  onChange={(e) => setNewAnnouncement({ ...newAnnouncement, title: e.target.value })}
                />
                <input
                  className="cm-input"
                  style={{ flex: 1, minWidth: 200 }}
                  placeholder="Announcement text..."
                  value={newAnnouncement.message}
                  onChange={(e) => setNewAnnouncement({ ...newAnnouncement, message: e.target.value })}
                />
                <select
                  className="cm-select"
                  value={newAnnouncement.severity}
                  onChange={(e) => setNewAnnouncement({ ...newAnnouncement, severity: e.target.value })}
                >
                  <option value="info">Info</option>
                  <option value="warning">Warning</option>
                  <option value="emergency">Emergency</option>
                </select>
                <button
                  type="button"
                  className="cl-btn cl-btn-secondary cm-btn-sm"
                  onClick={() => {
                    if (!newAnnouncement.title.trim() || !newAnnouncement.message.trim()) return;
                    setCms({
                      ...cms,
                      announcements: [...(cms.announcements || []), { ...newAnnouncement, isActive: true }],
                    });
                    setNewAnnouncement({ title: "", message: "", severity: "info" });
                  }}
                >
                  <FaPlus /> Add
                </button>
              </div>
              {(cms.announcements || []).map((a, idx) => (
                <div key={idx} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 12px", border: "1px solid #E5EAF0", borderRadius: 10, marginBottom: 6 }}>
                  <div>
                    <strong>{a.title}:</strong> {a.message}
                  </div>
                  <button
                    type="button"
                    className="cl-btn cl-btn-emergency cm-btn-sm"
                    onClick={() =>
                      setCms({ ...cms, announcements: cms.announcements.filter((_, i) => i !== idx) })
                    }
                  >
                    <FaTrash />
                  </button>
                </div>
              ))}
            </div>

            {/* FAQs */}
            <div style={{ borderTop: "1px solid #E5EAF0", paddingTop: 14 }}>
              <h3 style={{ fontSize: "0.95rem", fontWeight: 700, margin: "0 0 10px" }}>Dynamic Public FAQs</h3>
              <div className="cm-form-grid" style={{ marginBottom: 10 }}>
                <input
                  className="cm-input"
                  placeholder="Question..."
                  value={newFaq.question}
                  onChange={(e) => setNewFaq({ ...newFaq, question: e.target.value })}
                />
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    className="cm-input"
                    style={{ flex: 1 }}
                    placeholder="Answer..."
                    value={newFaq.answer}
                    onChange={(e) => setNewFaq({ ...newFaq, answer: e.target.value })}
                  />
                  <button
                    type="button"
                    className="cl-btn cl-btn-secondary cm-btn-sm"
                    onClick={() => {
                      if (!newFaq.question.trim() || !newFaq.answer.trim()) return;
                      setCms({ ...cms, faqs: [...(cms.faqs || []), newFaq] });
                      setNewFaq({ question: "", answer: "" });
                    }}
                  >
                    <FaPlus /> Add FAQ
                  </button>
                </div>
              </div>
              {(cms.faqs || []).map((f, idx) => (
                <div key={idx} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 12px", border: "1px solid #E5EAF0", borderRadius: 10, marginBottom: 6 }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>{f.question}</div>
                    <div style={{ fontSize: "0.8rem", color: "#64748B" }}>{f.answer}</div>
                  </div>
                  <button
                    type="button"
                    className="cl-btn cl-btn-emergency cm-btn-sm"
                    onClick={() => setCms({ ...cms, faqs: cms.faqs.filter((_, i) => i !== idx) })}
                  >
                    <FaTrash />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. EMAIL OUTBOX */}
      {subTab === "email" && (
        <div className="cl-card">
          <div className="cl-card-head">
            <div>
              <h2 className="cl-card-title"><FaEnvelopeOpenText color="#1769AA" /><span>Transactional Email Delivery Outbox</span></h2>
              <div style={{ fontSize: "0.78rem", color: "#64748B", marginTop: 2 }}>
                Provider: <strong>{emailMeta.provider}</strong> • Server Credentials:{" "}
                <strong>{emailMeta.configured ? "Configured" : "Not configured (check server .env)"}</strong>
              </div>
            </div>
            <form onSubmit={handleSendTestEmail} style={{ display: "flex", gap: 8 }}>
              <input
                type="email"
                className="cm-input"
                placeholder="Send diagnostic email to..."
                value={testEmailAddr}
                onChange={(e) => setTestEmailAddr(e.target.value)}
              />
              <button type="submit" className="cl-btn cl-btn-primary cm-btn-sm" disabled={saving}>
                <FaPaperPlane /> Test Email
              </button>
            </form>
          </div>
          {emailMeta.jobs.length === 0 ? (
            <div className="cl-card-body">
              <EmptyState title="No email delivery jobs recorded" description="Queued notifications and diagnostic test emails appear here with provider status." />
            </div>
          ) : (
            <div className="cl-table-wrap">
              <table className="cl-table">
                <thead>
                  <tr>
                    <th>Recipient</th>
                    <th>Subject & Category</th>
                    <th>Provider</th>
                    <th>Attempts</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {emailMeta.jobs.map((job) => (
                    <tr key={job._id}>
                      <td>{job.to}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{job.subject}</div>
                        <div style={{ fontSize: "0.74rem", color: "#64748B" }}>{job.category}</div>
                      </td>
                      <td><span className="cm-chip">{job.provider}</span></td>
                      <td>{job.attempts}</td>
                      <td>
                        <StatusBadge status={job.status === "delivered" || job.status === "provider_accepted" ? "Completed" : job.status === "failed" || job.status === "bounced" ? "Rejected" : "Pending"} />
                      </td>
                      <td>
                        <button type="button" className="cl-btn cl-btn-secondary cm-btn-sm" onClick={() => handleResendEmail(job._id)}>
                          <FaRotateRight /> Resend
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 3. ORGANIZATIONS */}
      {subTab === "orgs" && (
        <div className="cl-card">
          <div className="cl-card-head">
            <h2 className="cl-card-title"><FaBuildingCircleCheck color="#1769AA" /><span>Verified Hospitals & Blood Banks Directory</span></h2>
          </div>
          <div className="cl-card-body">
            <form onSubmit={handleCreateOrg} className="cm-filters" style={{ marginBottom: 16 }}>
              <input className="cm-input" required placeholder="Facility Name" value={newOrg.name} onChange={(e) => setNewOrg({ ...newOrg, name: e.target.value })} />
              <select className="cm-select" value={newOrg.type} onChange={(e) => setNewOrg({ ...newOrg, type: e.target.value })}>
                <option value="hospital">Hospital</option>
                <option value="blood_bank">Blood Bank</option>
                <option value="hybrid">Hospital + Blood Bank</option>
              </select>
              <input className="cm-input" placeholder="City" value={newOrg.city} onChange={(e) => setNewOrg({ ...newOrg, city: e.target.value })} />
              <input className="cm-input" placeholder="License #" value={newOrg.licenseNumber} onChange={(e) => setNewOrg({ ...newOrg, licenseNumber: e.target.value })} />
              <button type="submit" className="cl-btn cl-btn-primary cm-btn-sm" disabled={saving}><FaPlus /> Register Facility</button>
            </form>

            {orgs.length === 0 ? (
              <EmptyState title="No organizations registered" description="Register hospitals and blood banks to verify operational credentials." />
            ) : (
              <div className="cl-table-wrap">
                <table className="cl-table">
                  <thead>
                    <tr>
                      <th>Facility Name</th>
                      <th>Type</th>
                      <th>Location</th>
                      <th>License #</th>
                      <th>Verification</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orgs.map((o) => (
                      <tr key={o._id}>
                        <td style={{ fontWeight: 700 }}>{o.name}</td>
                        <td style={{ textTransform: "capitalize" }}>{String(o.type || "").replace(/_/g, " ")}</td>
                        <td>{[o.city, o.state].filter(Boolean).join(", ") || "—"}</td>
                        <td><span className="cm-chip">{o.licenseNumber || "Pending"}</span></td>
                        <td><StatusBadge status={o.verificationStatus || "Pending"} /></td>
                        <td>
                          <div style={{ display: "flex", gap: 6 }}>
                            <button type="button" className="cl-btn cl-btn-teal cm-btn-sm" onClick={() => handleVerifyOrg(o._id, "Verified")}>Verify</button>
                            <button type="button" className="cl-btn cl-btn-emergency cm-btn-sm" onClick={() => handleVerifyOrg(o._id, "Suspended")}>Suspend</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. PAYMENTS */}
      {subTab === "payments" && (
        <div className="cl-card">
          <div className="cl-card-head">
            <h2 className="cl-card-title"><FaCreditCard color="#1769AA" /><span>Payment Ledger & Refund Reconciliation</span></h2>
          </div>
          {payments.length === 0 ? (
            <div className="cl-card-body">
              <EmptyState title="No verified payments recorded" description="Razorpay order creations and HMAC-SHA256 verified captures appear here." />
            </div>
          ) : (
            <div className="cl-table-wrap">
              <table className="cl-table">
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Entity</th>
                    <th>Amount (INR)</th>
                    <th>Verified</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p._id}>
                      <td><span className="cm-chip">{p.orderId}</span></td>
                      <td>{p.relatedEntityType} • {p.relatedEntityId || "—"}</td>
                      <td><strong>₹{p.amountInr}</strong></td>
                      <td>{p.signatureVerified ? "HMAC Verified" : "Pending"}</td>
                      <td><StatusBadge status={p.status === "captured" ? "Completed" : p.status} /></td>
                      <td>
                        {p.status === "captured" && (
                          <button type="button" className="cl-btn cl-btn-secondary cm-btn-sm" onClick={() => handleRefundPayment(p._id)}>
                            Issue Refund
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

      {/* 5. BACKUP & RBAC MATRIX */}
      {subTab === "backup" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div className="cl-card">
            <div className="cl-card-head">
              <h2 className="cl-card-title"><FaDatabase color="#1769AA" /><span>Sanitized Data Snapshot Export</span></h2>
              <button type="button" className="cl-btn cl-btn-primary" onClick={handleDownloadBackup}>
                <FaDownload /> Download Sanitized JSON Snapshot
              </button>
            </div>
            <div className="cl-card-body">
              <p style={{ margin: 0, color: "#475569", fontSize: "0.875rem" }}>
                Exports clinical operations collections (`Organization`, `Department`, `StaffProfile`, `BloodUnit`, `BloodRequest`, `Bed`, `MedicalEquipment`, `Ambulance`, `LabTest`, `SupportTicket`) while strictly excluding private authentication secrets or raw conversation payloads. Generates an audit log entry.
              </p>
            </div>
          </div>

          <div className="cl-card">
            <div className="cl-card-head">
              <h2 className="cl-card-title"><FaShieldHalved color="#1769AA" /><span>Authoritative 11-Role RBAC Permission Matrix</span></h2>
            </div>
            <div className="cl-table-wrap">
              <table className="cl-table">
                <thead>
                  <tr>
                    <th>Role Key</th>
                    <th>Authorized Server Capabilities</th>
                  </tr>
                </thead>
                <tbody>
                  {rbacMatrix.roles.map((r) => (
                    <tr key={r}>
                      <td><span className="cm-chip">{r}</span></td>
                      <td style={{ fontSize: "0.8rem", color: "#334155" }}>
                        {(rbacMatrix.matrix[r] || []).join(", ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
