import React, { useCallback, useEffect, useState } from "react";
import {
  FaBedPulse,
  FaChartColumn,
  FaDroplet,
  FaHeartPulse,
  FaTriangleExclamation,
  FaTruckMedical,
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

export default function ClinicalAnalytics() {
  const [windowDays, setWindowDays] = useState(30);
  const [forecast, setForecast] = useState(null);
  const [utilization, setUtilization] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchAnalytics = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const [fRes, uRes] = await Promise.all([
        apiFetch(`/api/analytics/blood-forecast?windowDays=${windowDays}`),
        apiFetch("/api/analytics/hospital-utilization"),
      ]);
      const [fData, uData] = await Promise.all([
        fRes.json().catch(() => ({})),
        uRes.json().catch(() => ({})),
      ]);
      if (!fRes.ok || !uRes.ok) {
        throw new Error(fData.message || uData.message || "Failed to compute analytics.");
      }
      setForecast(fData);
      setUtilization(uData);
    } catch (err) {
      setError(err.message || "Unable to fetch analytics data.");
    } finally {
      setLoading(false);
    }
  }, [windowDays]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const confidenceBadge =
    forecast?.dataConfidence === "sufficient"
      ? { label: "Sufficient Sample", status: "Verified" }
      : forecast?.dataConfidence === "moderate"
      ? { label: "Moderate Sample", status: "Pending" }
      : { label: "Insufficient Historical Data", status: "Low Stock" };

  return (
    <RolePortalLayout
      activeKey="analytics"
      title="Clinical Operations & Demand Analytics"
      subtitle="Transparent statistical blood demand baseline, expiry exposure, and hospital resource utilization from live database records"
      headerActions={
        <select
          className="cm-select"
          aria-label="Forecast rolling window"
          value={windowDays}
          onChange={(e) => setWindowDays(Number(e.target.value))}
        >
          <option value={7}>Last 7 Days</option>
          <option value={30}>Last 30 Days</option>
          <option value={60}>Last 60 Days</option>
          <option value={90}>Last 90 Days</option>
        </select>
      }
    >
      <div className="cm-page">
        {loading ? (
          <LoadingSkeleton rows={5} height={54} />
        ) : error ? (
          <ErrorState title="Analytics Computation Error" message={error} onRetry={fetchAnalytics} />
        ) : (
          <>
            <div className="cm-banner cm-banner-info" role="note">
              <span>
                <strong>Statistical Transparency:</strong> {forecast?.advisory} Sample size in {windowDays}-day window:{" "}
                <strong>{forecast?.sampleRequestsCount ?? 0}</strong> request(s).
              </span>
              <StatusBadge status={confidenceBadge.status} />
            </div>

            <div className="cl-stat-grid">
              <StatCard
                icon={<FaBedPulse />}
                label="Bed Occupancy"
                value={
                  utilization?.beds?.occupancyPercent !== null && utilization?.beds?.occupancyPercent !== undefined
                    ? `${utilization.beds.occupancyPercent}%`
                    : "—"
                }
                hint={`${utilization?.beds?.occupied || 0} occupied / ${utilization?.beds?.total || 0} total`}
              />
              <StatCard
                icon={<FaHeartPulse />}
                label="Equipment Allocated"
                value={`${utilization?.equipment?.allocated || 0} / ${utilization?.equipment?.total || 0}`}
                hint={`${utilization?.equipment?.available || 0} available in pool`}
                accentColor="#16A6A1"
                accentBg="#E6F7F6"
              />
              <StatCard
                icon={<FaTruckMedical />}
                label="Ambulances Dispatched"
                value={`${utilization?.ambulances?.dispatched || 0} / ${utilization?.ambulances?.total || 0}`}
                hint={`${utilization?.ambulances?.available || 0} standby`}
              />
              <StatCard
                icon={<FaTriangleExclamation />}
                label="Units Expiring ≤7 Days"
                value={forecast?.expiringWithin7Days ?? 0}
                hint={`Req fulfillment: ${utilization?.bloodRequests?.fulfillmentPercent ?? "—"}%`}
                accentColor="#B45309"
                accentBg="#FFFBEB"
              />
            </div>

            <div className="cl-card">
              <div className="cl-card-head">
                <h2 className="cl-card-title">
                  <FaDroplet color="#1769AA" aria-hidden="true" />
                  <span>ABO/Rh Blood Demand Baseline ({windowDays}-Day Window)</span>
                </h2>
                <span style={{ fontSize: "0.78rem", color: "#64748B", fontWeight: 600 }}>
                  Confidence: {confidenceBadge.label}
                </span>
              </div>
              <div className="cl-table-wrap">
                <table className="cl-table">
                  <thead>
                    <tr>
                      <th>Blood Group</th>
                      <th>Available Units</th>
                      <th>Requests ({windowDays}d)</th>
                      <th>Units Requested</th>
                      <th>Avg Daily Demand</th>
                      <th>Projected 7d Need</th>
                      <th>Est. Days of Cover</th>
                      <th>Shortage Risk</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(forecast?.byBloodGroup || []).map((row) => (
                      <tr key={row.bloodGroup}>
                        <td><BloodGroupBadge group={row.bloodGroup} /></td>
                        <td><strong>{row.availableUnits}</strong></td>
                        <td>{row.requestsInWindow}</td>
                        <td>{row.unitsRequestedInWindow}</td>
                        <td>{row.avgDailyDemand}/day</td>
                        <td>{row.projected7DayNeed} u</td>
                        <td>{row.estimatedDaysOfCover !== null ? `${row.estimatedDaysOfCover} days` : "No active demand"}</td>
                        <td>
                          <StatusBadge
                            status={
                              row.shortageRisk === "Critical"
                                ? "Critical"
                                : row.shortageRisk === "Warning"
                                ? "Low Stock"
                                : "Available"
                            }
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="cl-card">
              <div className="cl-card-head">
                <h2 className="cl-card-title">
                  <FaChartColumn color="#1769AA" aria-hidden="true" />
                  <span>Department Appointment Workload ({utilization?.appointments?.total || 0} Total)</span>
                </h2>
              </div>
              <div className="cl-card-body">
                {!utilization?.appointments?.departmentBreakdown ||
                Object.keys(utilization.appointments.departmentBreakdown).length === 0 ? (
                  <EmptyState
                    title="No department appointment telemetry yet"
                    description="Department appointment load distributions appear here automatically once clinical appointments are booked."
                  />
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    {Object.entries(utilization.appointments.departmentBreakdown).map(([dept, count]) => {
                      const pct = Math.min(100, Math.round((count / Math.max(1, utilization.appointments.total)) * 100));
                      return (
                        <div key={dept}>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem", fontWeight: 600, marginBottom: 4 }}>
                            <span>{dept}</span>
                            <span>{count} ({pct}%)</span>
                          </div>
                          <div style={{ height: 8, background: "#EEF4F9", borderRadius: 9999, overflow: "hidden" }}>
                            <div style={{ width: `${pct}%`, height: "100%", background: "#1769AA", borderRadius: 9999 }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </RolePortalLayout>
  );
}
