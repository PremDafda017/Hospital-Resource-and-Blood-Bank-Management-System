import React, { useState, useEffect } from "react";
import { useUser } from "@clerk/clerk-react";
import { useNavigate } from "react-router-dom";
import HospitalStaffLayout, { HospitalStaffLoader } from "./HospitalStaffLayout";
import {
  FaHeartPulse,
  FaFileMedical,
  FaCalendarDays,
  FaMapLocationDot,
  FaBell,
  FaUser,
  FaDroplet,
  FaPlus,
  FaArrowRight,
  FaBars,
  FaRightFromBracket,
  FaChartLine,
  FaHouse,
  FaUsers,
  FaStethoscope,
  FaMagnifyingGlass,
  FaEye,
  FaDownload,
} from "react-icons/fa6";

const FONT = "'Inter','Segoe UI',system-ui,sans-serif";
const RED = "#1769AA";
const RED_DK = "#12588F";
const RED_GL = "rgba(23,105,170,0.12)";
const NAVY = "#FFFFFF";
const NAVY2 = "#102A43";
const SLATE = "#243447";
const SLATE_L = "#64748B";
const BORDER = "#E5EAF0";
const SMOKE = "#F5F9FD";
const WHITE = "#FFFFFF";

function HospitalReports() {
  const { user } = useUser();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [reports, setReports] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");

  const nav = [
    { key:"hospital-dashboard", icon:<FaChartLine/>, label:"Dashboard", path:"/hospital-dashboard" },
    { key:"hospital-patients", icon:<FaUsers/>, label:"Patients", path:"/hospital-patients" },
    { key:"hospital-doctors", icon:<FaStethoscope/>, label:"Doctors", path:"/hospital-doctors" },
    { key:"hospital-appointments", icon:<FaCalendarDays/>, label:"Appointments", path:"/hospital-appointments" },
    { key:"hospital-blood-requests", icon:<FaHeartPulse/>, label:"Blood Requests", path:"/hospital-blood-requests" },
    { key:"hospital-blood-inventory", icon:<FaDroplet/>, label:"Blood Inventory", path:"/hospital-blood-inventory" },
    { key:"hospital-reports", icon:<FaFileMedical/>, label:"Reports", path:"/hospital-reports" },
    { key:"hospital-notifications", icon:<FaBell/>, label:"Notifications", path:"/hospital-notifications" },
  ];

  const active = "hospital-reports";

  const handleLogout = () => {
    // Clerk will handle the sign out via SignOutButton
  };

  const w = sidebarCollapsed ? 68 : 260;

  useEffect(() => {
    // Load all reports from MongoDB
    const loadReports = async () => {
      try {
        const response = await fetch(`https://hospital-resource-and-blood-bank.onrender.com/api/patient/all`);
        if (response.ok) {
          const data = await response.json();
          // Flatten all reports from all patients
          const allReports = [];
          data.forEach(patient => {
            if (patient.reports && Array.isArray(patient.reports)) {
              patient.reports.forEach(report => {
                allReports.push({
                  ...report,
                  patientName: patient.profile?.fullName || "Unknown",
                  patientEmail: patient.email,
                  patientId: patient._id
                });
              });
            }
          });
          setReports(allReports);
        }
      } catch (error) {
        console.error('Error loading reports:', error);
      }
      setLoading(false);
    };
    loadReports();
  }, []);

  const filteredReports = reports.filter(report => 
    report.patientName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    report.type?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    report.hospital?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) {
    return <HospitalStaffLoader message="Loading hospital reports..." />;
  }

  return (
    <HospitalStaffLayout
      active="hospital-reports"
      title="Hospital Reports"
      subtitle="View and download patient medical and blood reports"
      headerActions={
        <div style={{
          background: WHITE,
          border: `1px solid ${BORDER}`,
          borderRadius: 9,
          padding: "8px 14px",
          display: "flex",
          alignItems: "center",
          gap: 8,
        }}>
          <FaMagnifyingGlass style={{ color: SLATE_L }} />
          <input
            type="text"
            placeholder="Search reports..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search reports"
            style={{ border: "none", outline: "none", fontSize: "0.88rem", width: 190, color: SLATE, background: "transparent" }}
          />
        </div>
      }
    >

          {/* Reports Table */}
          <div style={{ background:WHITE, borderRadius:12, border:`1px solid ${BORDER}`, overflow:"hidden" }}>
            <div style={{ padding:"20px 24px", borderBottom:`1px solid ${BORDER}`, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
              <h2 style={{ fontSize:"1.1rem", fontWeight:700, color:NAVY2, margin:0 }}>All Reports ({filteredReports.length})</h2>
            </div>
            {filteredReports.length === 0 ? (
              <div style={{ textAlign:"center", padding:"60px 20px", color:SLATE_L }}>
                <FaFileMedical style={{ fontSize:"3rem", marginBottom:16, opacity:0.3 }} />
                <p style={{ fontSize:"1rem", marginBottom:16 }}>No reports found</p>
              </div>
            ) : (
              <div style={{ overflowX:"auto" }}>
                <table style={{ width:"100%", borderCollapse:"collapse" }}>
                  <thead>
                    <tr style={{ background:SMOKE, borderBottom:`1px solid ${BORDER}` }}>
                      <th style={{ padding:"16px 24px", textAlign:"left", fontSize:"0.8rem", fontWeight:600, color:SLATE_L, textTransform:"uppercase", letterSpacing:"0.05em" }}>Report ID</th>
                      <th style={{ padding:"16px 24px", textAlign:"left", fontSize:"0.8rem", fontWeight:600, color:SLATE_L, textTransform:"uppercase", letterSpacing:"0.05em" }}>Patient</th>
                      <th style={{ padding:"16px 24px", textAlign:"left", fontSize:"0.8rem", fontWeight:600, color:SLATE_L, textTransform:"uppercase", letterSpacing:"0.05em" }}>Type</th>
                      <th style={{ padding:"16px 24px", textAlign:"left", fontSize:"0.8rem", fontWeight:600, color:SLATE_L, textTransform:"uppercase", letterSpacing:"0.05em" }}>Date</th>
                      <th style={{ padding:"16px 24px", textAlign:"left", fontSize:"0.8rem", fontWeight:600, color:SLATE_L, textTransform:"uppercase", letterSpacing:"0.05em" }}>Hospital</th>
                      <th style={{ padding:"16px 24px", textAlign:"left", fontSize:"0.8rem", fontWeight:600, color:SLATE_L, textTransform:"uppercase", letterSpacing:"0.05em" }}>Doctor</th>
                      <th style={{ padding:"16px 24px", textAlign:"left", fontSize:"0.8rem", fontWeight:600, color:SLATE_L, textTransform:"uppercase", letterSpacing:"0.05em" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredReports.map((report) => (
                      <tr key={report.id} style={{ borderBottom:`1px solid ${BORDER}`, transition:"background 0.2s" }} onMouseEnter={e => e.currentTarget.style.background = SMOKE} onMouseLeave={e => e.currentTarget.style.background = WHITE}>
                        <td style={{ padding:"16px 24px", fontSize:"0.9rem", color:NAVY2, fontWeight:600 }}>#{report.id}</td>
                        <td style={{ padding:"16px 24px", fontSize:"0.9rem", color:NAVY2 }}>{report.patientName}</td>
                        <td style={{ padding:"16px 24px", fontSize:"0.9rem", color:NAVY2 }}>{report.type}</td>
                        <td style={{ padding:"16px 24px", fontSize:"0.9rem", color:SLATE_L }}>{report.date}</td>
                        <td style={{ padding:"16px 24px", fontSize:"0.9rem", color:SLATE_L }}>{report.hospital}</td>
                        <td style={{ padding:"16px 24px", fontSize:"0.9rem", color:NAVY2 }}>{report.doctor}</td>
                        <td style={{ padding:"16px 24px" }}>
                          <div style={{ display:"flex", gap:8 }}>
                            <button
                              style={{
                                background:WHITE,
                                border:`1px solid ${BORDER}`,
                                padding:"6px 12px",
                                borderRadius:6,
                                cursor:"pointer",
                                fontSize:"0.85rem",
                                color:NAVY2,
                                display:"flex",
                                alignItems:"center",
                                gap:4
                              }}
                              onMouseEnter={e => e.currentTarget.style.background = SMOKE}
                              onMouseLeave={e => e.currentTarget.style.background = WHITE}
                            >
                              <FaEye /> View
                            </button>
                            <button
                              style={{
                                background:WHITE,
                                border:`1px solid ${BORDER}`,
                                padding:"6px 12px",
                                borderRadius:6,
                                cursor:"pointer",
                                fontSize:"0.85rem",
                                color:NAVY2,
                                display:"flex",
                                alignItems:"center",
                                gap:4
                              }}
                              onMouseEnter={e => e.currentTarget.style.background = SMOKE}
                              onMouseLeave={e => e.currentTarget.style.background = WHITE}
                            >
                              <FaDownload /> Download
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
    </HospitalStaffLayout>
  );
}

export default HospitalReports;
