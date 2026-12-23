import React, { useCallback, useEffect, useState } from "react";
import { useUser } from "@clerk/clerk-react";
import { FaFilePdf, FaLifeRing, FaPaperPlane, FaPlus, FaXmark } from "react-icons/fa6";
import RolePortalLayout from "../../components/clinical/RolePortalLayout";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  StatusBadge,
} from "../../components/clinical/ClinicalPrimitives";
import "../../components/clinical/ClinicalModules.css";
import { apiFetch } from "../../utils/apiConfig";

const TICKET_CATEGORIES = [
  "Emergency Coordination",
  "Blood Request Issue",
  "Appointment Help",
  "Account & Access",
  "Payment & Billing",
  "Technical Bug",
  "Feedback",
];

const DOC_CATEGORIES = [
  "Lab Report",
  "Blood Requisition",
  "Appointment Receipt",
  "Donation Certificate",
  "Prescription",
  "Inventory Report",
  "Other",
];

export default function SupportCenter() {
  const { user } = useUser();
  const userRole = String(
    user?.unsafeMetadata?.role || user?.publicMetadata?.role || localStorage.getItem("userRole") || ""
  )
    .toLowerCase()
    .trim();
  const isStaffOrAdmin = [
    "super_admin",
    "admin",
    "hospital_admin",
    "blood_bank_admin",
    "hospital_staff",
    "blood_bank_staff",
  ].includes(userRole);

  const [activeTab, setActiveTab] = useState("tickets");
  const [tickets, setTickets] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [submitting, setSubmitting] = useState(false);

  const [showTicketModal, setShowTicketModal] = useState(false);
  const [showDocModal, setShowDocModal] = useState(false);
  const [activeTicket, setActiveTicket] = useState(null);
  const [replyText, setReplyText] = useState("");

  const [ticketForm, setTicketForm] = useState({
    category: "Blood Request Issue",
    priority: "Normal",
    subject: "",
    description: "",
  });

  const [docForm, setDocForm] = useState({
    title: "",
    category: "Lab Report",
    externalUrl: "",
    relatedEntityId: "",
  });

  const showToast = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback({ type: "", text: "" }), 5000);
  };

  const fetchAll = useCallback(async () => {
    setError("");
    try {
      const [tRes, dRes] = await Promise.all([
        apiFetch("/api/support/tickets"),
        apiFetch("/api/documents"),
      ]);
      const [tData, dData] = await Promise.all([
        tRes.json().catch(() => ({})),
        dRes.json().catch(() => ({})),
      ]);
      if (!tRes.ok || !dRes.ok) throw new Error(tData.message || dData.message || "Failed to load records");
      setTickets(tData.tickets || []);
      setDocuments(dData.documents || []);
    } catch (err) {
      setError(err.message || "Could not load support & document center.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/support/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(ticketForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to open support ticket");
      showToast("success", `Ticket ${data.ticket?.ticketNumber} opened.`);
      setShowTicketModal(false);
      setTicketForm({ category: "Blood Request Issue", priority: "Normal", subject: "", description: "" });
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!activeTicket || !replyText.trim()) return;
    setSubmitting(true);
    try {
      const res = await apiFetch(`/api/support/tickets/${activeTicket._id}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: replyText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to send reply");
      setActiveTicket(data.ticket);
      setReplyText("");
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (ticketId, status) => {
    try {
      const res = await apiFetch(`/api/support/tickets/${ticketId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to update status");
      setActiveTicket(data.ticket);
      showToast("success", `Ticket marked ${status}.`);
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    }
  };

  const handleAddDocument = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...docForm,
          ownerUserId: user?.id || "",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to register medical document");
      showToast("success", "Document added to your private vault.");
      setShowDocModal(false);
      setDocForm({ title: "", category: "Lab Report", externalUrl: "", relatedEntityId: "" });
      fetchAll();
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <RolePortalLayout
      activeKey="support"
      title="Help Center & Private Document Vault"
      subtitle="Role-scoped clinical support tickets and private medical document access"
      headerActions={
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setShowDocModal(true)}>
            <FaFilePdf aria-hidden="true" />
            <span>Add Document Ref</span>
          </button>
          <button type="button" className="cl-btn cl-btn-primary" onClick={() => setShowTicketModal(true)}>
            <FaPlus aria-hidden="true" />
            <span>New Support Ticket</span>
          </button>
        </div>
      }
    >
      <div className="cm-page">
        {feedback.text && (
          <div role="status" className={`cm-banner ${feedback.type === "error" ? "cm-banner-error" : "cm-banner-success"}`}>
            <span>{feedback.text}</span>
            <button type="button" className="cm-close-btn" onClick={() => setFeedback({ type: "", text: "" })} aria-label="Dismiss"><FaXmark size={12} /></button>
          </div>
        )}

        <div className="cm-tabs" role="tablist" aria-label="Support and Documents">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "tickets"}
            className={`cm-tab ${activeTab === "tickets" ? "is-active" : ""}`}
            onClick={() => setActiveTab("tickets")}
          >
            <span>Support Tickets</span>
            <span className="cm-tab-count">{tickets.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "documents"}
            className={`cm-tab ${activeTab === "documents" ? "is-active" : ""}`}
            onClick={() => setActiveTab("documents")}
          >
            <span>Medical Documents Vault</span>
            <span className="cm-tab-count">{documents.length}</span>
          </button>
        </div>

        {loading ? (
          <LoadingSkeleton rows={4} height={52} />
        ) : error ? (
          <ErrorState title="Support Center Error" message={error} onRetry={fetchAll} />
        ) : activeTab === "tickets" ? (
          <div className="cl-card">
            <div className="cl-card-head">
              <h2 className="cl-card-title">
                <FaLifeRing color="#1769AA" aria-hidden="true" />
                <span>Support & Coordination Tickets</span>
              </h2>
            </div>
            {tickets.length === 0 ? (
              <div className="cl-card-body">
                <EmptyState
                  title="No support tickets"
                  description="Need help with a blood request, appointment, or account access? Open a tracked ticket with our clinical coordination team."
                  actionLabel="Create Support Ticket"
                  onAction={() => setShowTicketModal(true)}
                />
              </div>
            ) : (
              <div className="cl-table-wrap">
                <table className="cl-table">
                  <thead>
                    <tr>
                      <th>Ticket #</th>
                      <th>Subject & Category</th>
                      <th>Requester</th>
                      <th>Priority</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tickets.map((t) => (
                      <tr key={t._id}>
                        <td><span className="cm-chip">{t.ticketNumber}</span></td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{t.subject}</div>
                          <div style={{ fontSize: "0.75rem", color: "#64748B" }}>{t.category} • {t.replies?.length || 0} replies</div>
                        </td>
                        <td>{t.createdByName}</td>
                        <td><StatusBadge status={t.priority} /></td>
                        <td><StatusBadge status={t.status === "Resolved" ? "Completed" : t.status} /></td>
                        <td>
                          <button type="button" className="cl-btn cl-btn-secondary cm-btn-sm" onClick={() => setActiveTicket(t)}>
                            Open Thread
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div className="cl-card">
            <div className="cl-card-head">
              <h2 className="cl-card-title">
                <FaFilePdf color="#1769AA" aria-hidden="true" />
                <span>Private Medical Document Vault</span>
              </h2>
            </div>
            {documents.length === 0 ? (
              <div className="cl-card-body">
                <EmptyState
                  title="No documents saved in vault"
                  description="Verified lab reports, requisitions, and donation certificates linked to your account appear here securely."
                  actionLabel="Add Document Reference"
                  onAction={() => setShowDocModal(true)}
                />
              </div>
            ) : (
              <div className="cl-table-wrap">
                <table className="cl-table">
                  <thead>
                    <tr>
                      <th>Document Title</th>
                      <th>Category</th>
                      <th>Linked Entity</th>
                      <th>Created</th>
                      <th>Access</th>
                    </tr>
                  </thead>
                  <tbody>
                    {documents.map((doc) => (
                      <tr key={doc._id}>
                        <td style={{ fontWeight: 600 }}>{doc.title}</td>
                        <td><span className="cm-chip">{doc.category}</span></td>
                        <td>{doc.relatedEntityId || "—"}</td>
                        <td>{doc.createdAt ? new Date(doc.createdAt).toLocaleDateString() : "—"}</td>
                        <td>
                          {doc.externalUrl ? (
                            <a href={doc.externalUrl} target="_blank" rel="noreferrer" className="cl-btn cl-btn-secondary cm-btn-sm">
                              Open Link
                            </a>
                          ) : (
                            <span style={{ fontSize: "0.78rem", color: "#64748B" }}>Stored Metadata Only</span>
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
      </div>

      {/* Create Ticket Modal */}
      {showTicketModal && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="tkt-modal-title">
          <div className="cm-modal">
            <div className="cm-modal-head">
              <h3 id="tkt-modal-title" className="cm-modal-title">Open Support Ticket</h3>
              <button type="button" className="cm-close-btn" onClick={() => setShowTicketModal(false)} aria-label="Close"><FaXmark /></button>
            </div>
            <form onSubmit={handleCreateTicket}>
              <div className="cm-modal-body">
                <div className="cm-form-grid">
                  <div className="cm-field">
                    <label className="cm-label">Category</label>
                    <select className="cm-select" value={ticketForm.category} onChange={(e) => setTicketForm({ ...ticketForm, category: e.target.value })}>
                      {TICKET_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="cm-field">
                    <label className="cm-label">Priority</label>
                    <select className="cm-select" value={ticketForm.priority} onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })}>
                      <option value="Low">Low</option>
                      <option value="Normal">Normal</option>
                      <option value="High">High</option>
                      <option value="Critical">Critical</option>
                    </select>
                  </div>
                  <div className="cm-field cm-field-full">
                    <label className="cm-label">Subject<span className="cm-label-req">*</span></label>
                    <input className="cm-input" required value={ticketForm.subject} onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })} />
                  </div>
                  <div className="cm-field cm-field-full">
                    <label className="cm-label">Description<span className="cm-label-req">*</span></label>
                    <textarea className="cm-textarea" required value={ticketForm.description} onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="cm-modal-foot">
                <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setShowTicketModal(false)}>Cancel</button>
                <button type="submit" className="cl-btn cl-btn-primary" disabled={submitting}>Submit Ticket</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Ticket Thread Modal */}
      {activeTicket && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="tkt-thread-title">
          <div className="cm-modal">
            <div className="cm-modal-head">
              <div>
                <h3 id="tkt-thread-title" className="cm-modal-title">{activeTicket.ticketNumber}: {activeTicket.subject}</h3>
                <div style={{ fontSize: "0.78rem", color: "#64748B", marginTop: 2 }}>{activeTicket.category}</div>
              </div>
              <button type="button" className="cm-close-btn" onClick={() => setActiveTicket(null)} aria-label="Close"><FaXmark /></button>
            </div>
            <div className="cm-modal-body">
              <div style={{ padding: 14, borderRadius: 10, background: "#F8FAFC", border: "1px solid #E5EAF0" }}>
                <div style={{ fontSize: "0.78rem", color: "#64748B", marginBottom: 4 }}>Initial Report • {activeTicket.createdByName}</div>
                <div style={{ fontSize: "0.9rem", color: "#102A43" }}>{activeTicket.description}</div>
              </div>

              {(activeTicket.replies || []).map((rep, idx) => (
                <div key={idx} style={{ padding: 12, borderRadius: 10, background: "#EFF6FF", border: "1px solid #BFDBFE" }}>
                  <div style={{ fontSize: "0.75rem", color: "#1769AA", fontWeight: 700, marginBottom: 4 }}>
                    {rep.authorName} ({String(rep.authorRole || "").replace(/_/g, " ")})
                  </div>
                  <div style={{ fontSize: "0.875rem", color: "#102A43" }}>{rep.message}</div>
                </div>
              ))}

              <form onSubmit={handleSendReply} style={{ display: "flex", gap: 8 }}>
                <input
                  className="cm-input"
                  style={{ flex: 1 }}
                  placeholder="Write a reply..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                />
                <button type="submit" className="cl-btn cl-btn-primary" disabled={submitting}>
                  <FaPaperPlane aria-hidden="true" />
                  <span>Reply</span>
                </button>
              </form>
            </div>
            {isStaffOrAdmin && (
              <div className="cm-modal-foot">
                <button type="button" className="cl-btn cl-btn-secondary cm-btn-sm" onClick={() => handleStatusChange(activeTicket._id, "In Progress")}>In Progress</button>
                <button type="button" className="cl-btn cl-btn-teal cm-btn-sm" onClick={() => handleStatusChange(activeTicket._id, "Resolved")}>Mark Resolved</button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add Document Modal */}
      {showDocModal && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="doc-modal-title">
          <div className="cm-modal">
            <div className="cm-modal-head">
              <h3 id="doc-modal-title" className="cm-modal-title">Save Document Reference</h3>
              <button type="button" className="cm-close-btn" onClick={() => setShowDocModal(false)} aria-label="Close"><FaXmark /></button>
            </div>
            <form onSubmit={handleAddDocument}>
              <div className="cm-modal-body">
                <div className="cm-field">
                  <label className="cm-label">Title<span className="cm-label-req">*</span></label>
                  <input className="cm-input" required placeholder="e.g. Complete Blood Count Report" value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} />
                </div>
                <div className="cm-field">
                  <label className="cm-label">Category</label>
                  <select className="cm-select" value={docForm.category} onChange={(e) => setDocForm({ ...docForm, category: e.target.value })}>
                    {DOC_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="cm-field">
                  <label className="cm-label">Verified Document URL (HTTPS)</label>
                  <input type="url" className="cm-input" placeholder="https://..." value={docForm.externalUrl} onChange={(e) => setDocForm({ ...docForm, externalUrl: e.target.value })} />
                </div>
              </div>
              <div className="cm-modal-foot">
                <button type="button" className="cl-btn cl-btn-secondary" onClick={() => setShowDocModal(false)}>Cancel</button>
                <button type="submit" className="cl-btn cl-btn-primary" disabled={submitting}>Save Document</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </RolePortalLayout>
  );
}
