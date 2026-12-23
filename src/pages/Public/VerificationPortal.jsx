import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FaCertificate, FaCircleCheck, FaCircleXmark, FaDroplet, FaQrcode, FaShieldHalved } from "react-icons/fa6";
import { BloodGroupBadge, LoadingSkeleton, StatusBadge } from "../../components/clinical/ClinicalPrimitives";
import "../../components/clinical/ClinicalModules.css";
import { API_BASE_URL } from "../../utils/apiConfig";

export default function VerificationPortal() {
  const { type = "blood-unit", code = "" } = useParams();
  const navigate = useNavigate();

  const [lookupType, setLookupType] = useState(type === "certificate" ? "certificate" : "blood-unit");
  const [lookupCode, setLookupCode] = useState(code);
  const [loading, setLoading] = useState(Boolean(code));
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    setLookupType(type === "certificate" ? "certificate" : "blood-unit");
    setLookupCode(code);
    if (!code) {
      setResult(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorMsg("");

    const endpoint =
      type === "certificate"
        ? `${API_BASE_URL}/api/verify/certificate/${encodeURIComponent(code)}`
        : `${API_BASE_URL}/api/verify/blood-unit/${encodeURIComponent(code)}`;

    fetch(endpoint)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || "Record not found");
        if (!cancelled) setResult(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setResult(null);
          setErrorMsg(err.message || "Verification record could not be validated.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [type, code]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (!lookupCode.trim()) return;
    navigate(`/verify/${lookupType}/${encodeURIComponent(lookupCode.trim())}`);
  };

  return (
    <div style={{ minHeight: "100vh", background: "#F5F9FD", padding: "36px 20px", fontFamily: "var(--font-sans, 'Inter', sans-serif)" }}>
      <div style={{ maxWidth: 680, margin: "0 auto", display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
          <Link to="/" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 10, color: "#102A43", fontWeight: 800, fontSize: "1.1rem" }}>
            <span style={{ width: 34, height: 34, borderRadius: 10, background: "#1769AA", color: "#FFFFFF", display: "grid", placeItems: "center" }}>
              <FaShieldHalved />
            </span>
            <span>HemoCare Public Verification</span>
          </Link>
          <Link to="/sign-in" className="cl-btn cl-btn-secondary cm-btn-sm">Sign In to Portal</Link>
        </div>

        <div className="cl-card">
          <div className="cl-card-head">
            <h1 className="cl-card-title">
              <FaQrcode color="#1769AA" aria-hidden="true" />
              <span>Privacy-Safe QR & Record Verification</span>
            </h1>
          </div>
          <div className="cl-card-body">
            <form onSubmit={handleSearch} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <select className="cm-select" value={lookupType} onChange={(e) => setLookupType(e.target.value)} aria-label="Verification Record Type">
                <option value="blood-unit">Blood Bag Unit Code</option>
                <option value="certificate">Donation Certificate #</option>
              </select>
              <input
                className="cm-input"
                style={{ flex: 1, minWidth: 200 }}
                placeholder={lookupType === "certificate" ? "Enter Certificate Number..." : "Enter HC-BU-... Unit Code"}
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value)}
              />
              <button type="submit" className="cl-btn cl-btn-primary">Verify</button>
            </form>
            <p style={{ fontSize: "0.78rem", color: "#64748B", marginTop: 10, marginBottom: 0 }}>
              Note: Donor identities and personal contact details are redacted or abbreviated on public QR verification routes.
            </p>
          </div>
        </div>

        {loading && <LoadingSkeleton rows={3} height={60} />}

        {!loading && errorMsg && (
          <div className="cl-card" style={{ borderColor: "#FECDD3", background: "#FFF1F2", padding: 22 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <FaCircleXmark size={26} color="#DC3545" aria-hidden="true" />
              <div>
                <strong style={{ color: "#991B1B", display: "block" }}>Verification Unsuccessful</strong>
                <span style={{ color: "#64748B", fontSize: "0.875rem" }}>{errorMsg}</span>
              </div>
            </div>
          </div>
        )}

        {!loading && result?.verified && (
          <div className="cl-card" style={{ borderColor: "#BBF7D0" }}>
            <div className="cl-card-head" style={{ background: "#ECFDF3" }}>
              <h2 className="cl-card-title" style={{ color: "#166534" }}>
                <FaCircleCheck color="#16803D" aria-hidden="true" />
                <span>Verified HemoCare Record</span>
              </h2>
              <StatusBadge status={result.status || "Verified"} />
            </div>
            <div className="cl-card-body">
              {type === "certificate" ? (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
                  <div>
                    <div style={{ fontSize: "0.75rem", color: "#64748B" }}>Certificate Number</div>
                    <div className="cm-chip" style={{ marginTop: 4 }}>{result.certificateNumber}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: "0.75rem", color: "#64748B" }}>Donor Initials (Privacy Protected)</div>
                    <strong style={{ color: "#102A43" }}>{result.donorInitials}</strong>
                  </div>
                  <div>
                    <div style={{ fontSize: "0.75rem", color: "#64748B" }}>Blood Group</div>
                    <div style={{ marginTop: 4 }}><BloodGroupBadge group={result.bloodGroup} /></div>
                  </div>
                  <div>
                    <div style={{ fontSize: "0.75rem", color: "#64748B" }}>Issuing Blood Bank</div>
                    <div style={{ fontWeight: 600 }}><FaCertificate style={{ marginRight: 6 }} />{result.bloodBankName}</div>
                  </div>
                </div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14 }}>
                  <div>
                    <div style={{ fontSize: "0.75rem", color: "#64748B" }}>Unit Code</div>
                    <div className="cm-chip" style={{ marginTop: 4 }}>{result.unitCode}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: "0.75rem", color: "#64748B" }}>Blood Group & Component</div>
                    <div style={{ marginTop: 4, display: "flex", alignItems: "center", gap: 8 }}>
                      <BloodGroupBadge group={result.bloodGroup} />
                      <span style={{ fontWeight: 600 }}>{result.component}</span>
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: "0.75rem", color: "#64748B" }}>Screening Status</div>
                    <div style={{ marginTop: 4 }}><StatusBadge status={result.screeningStatus === "Cleared" ? "Verified" : result.screeningStatus} /></div>
                  </div>
                  <div>
                    <div style={{ fontSize: "0.75rem", color: "#64748B" }}>Validity Window</div>
                    <div style={{ fontWeight: 600 }}>
                      <FaDroplet style={{ marginRight: 6, color: "#1769AA" }} />
                      {result.collectionDate} → {result.expiryDate} {result.isExpired ? "(Expired)" : ""}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
