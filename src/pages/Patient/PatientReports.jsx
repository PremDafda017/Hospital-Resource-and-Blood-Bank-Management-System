import React, { useState, useEffect, useCallback } from "react";
import { useUser } from "@clerk/clerk-react";
import PatientLayout, { PatientLoader } from "./PatientLayout";
import {
  FaFileMedical,
  FaDownload,
  FaEye,
  FaFilter,
  FaDroplet,
  FaHospital,
  FaCalendarDays,
} from "react-icons/fa6";

function PatientReports() {
  const { user } = useUser();
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState([]);
  const [filterType, setFilterType] = useState("all");
  const [showFilter, setShowFilter] = useState(false);

  const loadPatientData = useCallback(async () => {
    try {
      // Load blood requests from backend
      const email = user?.emailAddresses?.[0]?.emailAddress;
      const bloodRequestsResponse = await fetch(
        `https://hospital-resource-and-blood-bank.onrender.com/api/patient/${user.id}?email=${email}`
      );
      let bloodRequestsData = [];

      if (bloodRequestsResponse.ok) {
        const data = await bloodRequestsResponse.json();
        bloodRequestsData = data.bloodRequests || [];
      }

      // Generate reports from blood requests
      const generatedReports = bloodRequestsData.map((request, index) => ({
        id: index + 1,
        type: "Blood Request",
        date: request.requestDate || new Date().toISOString().split("T")[0],
        status: request.status || "Pending",
        bloodGroup: request.bloodGroup || "Unknown",
        hospital: request.hospitalName || "Unknown Hospital",
        units: request.unitsRequired || 1,
      }));

      setReports(generatedReports);
      setLoading(false);
    } catch (error) {
      console.error("Error loading patient data:", error);
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user?.id) {
      loadPatientData();
    }
  }, [user, loadPatientData]);

  const filteredReports =
    filterType === "all" ? reports : reports.filter((r) => r.type === filterType);

  const reportTypes = [...new Set(reports.map((r) => r.type))];

  const StatusBadge = ({ status }) => {
    const colors = {
      Available: "#16A34A",
      Completed: "#16A34A",
      Pending: "#D97706",
      Processing: "#2563EB",
    };
    const c = colors[status] || "#64748B";
    return (
      <span
        style={{
          padding: "5px 11px",
          borderRadius: 999,
          background: `${c}15`,
          border: `1px solid ${c}28`,
          color: c,
          fontSize: "0.73rem",
          fontWeight: 700,
          whiteSpace: "nowrap",
        }}
      >
        {status}
      </span>
    );
  };

  const TypeBadge = ({ type }) => {
    const colors = {
      "Blood Request": "#1769AA",
      "Blood Test": "#DC3545",
      Biochemistry: "#7C3AED",
      "Hormone Test": "#2563EB",
      Imaging: "#16A34A",
    };
    const c = colors[type] || "#64748B";
    return (
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          padding: "4px 10px",
          borderRadius: 8,
          background: `${c}12`,
          color: c,
          fontSize: "0.75rem",
          fontWeight: 700,
        }}
      >
        <FaDroplet style={{ fontSize: "0.7rem" }} />
        {type}
      </span>
    );
  };

  if (loading) {
    return <PatientLoader message="Loading your reports..." />;
  }

  return (
    <PatientLayout
      active="my-reports"
      title="My Reports"
      subtitle="View and download your medical & blood requisition reports"
    >
      {/* Toolbar */}
      <div
        className="pt-card"
        style={{
          padding: "16px 20px",
          marginBottom: 24,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <button
            className="pt-btn-secondary"
            onClick={() => setShowFilter(!showFilter)}
          >
            <FaFilter /> <span>Filter Reports</span>
          </button>
          {showFilter && (
            <select
              className="pt-select"
              style={{ width: "auto", minWidth: 180 }}
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
            >
              <option value="all">All Types</option>
              {reportTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          )}
        </div>
        <div style={{ fontSize: "0.84rem", fontWeight: 600, color: "#64748B" }}>
          Showing <strong style={{ color: "#0F172A" }}>{filteredReports.length}</strong>{" "}
          report{filteredReports.length !== 1 ? "s" : ""}
        </div>
      </div>

      {/* Reports List */}
      {filteredReports.length === 0 ? (
        <div className="pt-card" style={{ textAlign: "center", padding: "64px 24px", color: "#64748B" }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 18,
              background: "rgba(23,105,170,0.08)",
              color: "#1769AA",
              display: "grid",
              placeItems: "center",
              fontSize: "1.7rem",
              margin: "0 auto 16px",
            }}
          >
            <FaFileMedical />
          </div>
          <h3 style={{ fontSize: "1.2rem", fontWeight: 800, color: "#0F172A", margin: "0 0 8px" }}>
            No Reports Found
          </h3>
          <p style={{ margin: 0, fontSize: "0.92rem" }}>
            You don't have any medical reports generated yet.
          </p>
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(310px, 1fr))",
            gap: 20,
          }}
        >
          {filteredReports.map((report) => (
            <div
              key={report.id}
              className="pt-card"
              style={{
                padding: "22px",
                display: "flex",
                flexDirection: "column",
                gap: 14,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 12,
                      background: "rgba(23,105,170,0.1)",
                      color: "#1769AA",
                      display: "grid",
                      placeItems: "center",
                      fontSize: "1.1rem",
                      flexShrink: 0,
                    }}
                  >
                    <FaFileMedical />
                  </div>
                  <div>
                    <h3 style={{ fontSize: "0.98rem", fontWeight: 700, color: "#0F172A", margin: "0 0 3px" }}>
                      {report.name || `Report #${report.id}`}
                    </h3>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.78rem", color: "#64748B" }}>
                      <FaCalendarDays style={{ fontSize: "0.72rem" }} />
                      <span>{report.date ? new Date(report.date).toLocaleDateString() : "N/A"}</span>
                    </div>
                  </div>
                </div>
                <StatusBadge status={report.status} />
              </div>

              <div>
                <TypeBadge type={report.type} />
              </div>

              {report.type === "Blood Request" && (
                <div
                  style={{
                    background: "#F8FAFC",
                    border: "1px solid #E2E8F0",
                    borderRadius: 12,
                    padding: "12px 14px",
                    fontSize: "0.82rem",
                    color: "#334155",
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "#64748B" }}>Blood Group</span>
                    <strong style={{ color: "#1769AA" }}>{report.bloodGroup}</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "#64748B" }}>Units</span>
                    <strong>{report.units}</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                    <span style={{ color: "#64748B", flexShrink: 0 }}>
                      <FaHospital style={{ marginRight: 4 }} /> Hospital
                    </span>
                    <strong style={{ textAlign: "right" }}>{report.hospital}</strong>
                  </div>
                  {report.amount > 0 && (
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "#64748B" }}>Amount</span>
                      <strong>₹{report.amount}</strong>
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: "flex", gap: 10, marginTop: "auto", paddingTop: 4 }}>
                <button
                  className="pt-btn-secondary"
                  style={{ flex: 1 }}
                  onClick={() => alert("View report: " + (report.name || `Report #${report.id}`))}
                >
                  <FaEye /> View
                </button>
                <button
                  className="pt-btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => alert("Download report: " + (report.name || `Report #${report.id}`))}
                >
                  <FaDownload /> Download
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </PatientLayout>
  );
}

export default PatientReports;

