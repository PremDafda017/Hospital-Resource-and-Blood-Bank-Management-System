import React, { useState, useEffect } from "react";
import { useUser } from "@clerk/clerk-react";
import { useNavigate, useLocation } from "react-router-dom";
import DonorLayout, { DonorLoader } from "./DonorLayout";
import {
  FaHandHoldingHeart,
  FaCertificate,
  FaCalendar,
  FaHeartPulse,
  FaBell,
  FaUser,
  FaDroplet,
  FaPlus,
  FaArrowRight,
  FaBars,
  FaRightFromBracket,
  FaChartLine,
  FaHouse,
  FaTrophy,
  FaPenToSquare,
  FaClock,
  FaClockRotateLeft,
  FaAward,
  FaGear,
  FaCircleCheck,
  FaHourglass,
  FaTriangleExclamation,
  FaBullhorn,
  FaSyringe,
} from "react-icons/fa6";
import EligibilityChecker from "./EligibilityChecker";
import DonationCampaigns from "./DonationCampaigns";
import AppointmentManagement from "./AppointmentManagement";
import DonationHistory from "./DonationHistory";
import CertificateGenerator from "./CertificateGenerator";
import Notifications from "./Notifications";
import { motion } from "framer-motion";
import { ErrorState, StatusBadge } from "../../components/clinical/ClinicalPrimitives";
import { useNotification } from "../../contexts/NotificationContext";
import { apiFetch } from "../../utils/apiConfig";

const FONT = "'Inter','Segoe UI',system-ui,sans-serif";
const RED = "#DC3545";
const MED_BLUE = "#1769AA";
const TEAL = "#16A6A1";
const NAVY2 = "#102A43";
const SLATE = "#243447";
const SLATE_L = "#64748B";
const BORDER = "#E5EAF0";
const SMOKE = "#F5F9FD";
const WHITE = "#FFFFFF";
const GREEN = "#16803D";

const BG_COLOR = {
  "A+": "#1769AA",
  "A-": "#124A78",
  "B+": "#16A6A1",
  "B-": "#0F766E",
  "AB+": "#6D28D9",
  "AB-": "#5B21B6",
  "O+": "#B45309",
  "O-": "#DC3545"
};

function DonorDashboard() {
  const { user } = useUser();
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(true);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [isTablet, setIsTablet] = useState(window.innerWidth >= 768 && window.innerWidth < 1024);
  const [activeView, setActiveView] = useState("dashboard");

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
      setIsTablet(window.innerWidth >= 768 && window.innerWidth < 1024);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (location.state?.applicationSubmitted) {
      setActiveView("eligibility");
    }
  }, [location.state]);

  const handleDonorNav = (item) => {
    if (item.path !== "/donor-dashboard") {
      navigate(item.path);
    } else {
      setActiveView(item.key);
    }
  };

  // Donor data loaded from backend API (no fabricated defaults)
  const [donorProfile, setDonorProfile] = useState(null);
  const [donorApplication, setDonorApplication] = useState(null);
  const [donationHistory, setDonationHistory] = useState([]);
  const [upcomingAppointments, setUpcomingAppointments] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [rewards, setRewards] = useState(null);
  const [emergencyRequests, setEmergencyRequests] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [eligibility, setEligibility] = useState(null);
  const [loadError, setLoadError] = useState("");

  // Dashboard summary state
  const [eligibilityStatus, setEligibilityStatus] = useState("Pending Review");
  const [isEligible, setIsEligible] = useState(false);
  const [lastDonationDate, setLastDonationDate] = useState("—");
  const [nextEligibleDate, setNextEligibleDate] = useState("—");

  const { refreshTrigger } = useNotification();

  useEffect(() => {
    if (user?.id) {
      loadDonorData();
    }
  }, [user, refreshTrigger]);

  useEffect(() => {
    const handleRefresh = () => {
      if (user?.id) loadDonorData();
    };
    window.addEventListener("hemocare:refresh-data", handleRefresh);
    window.addEventListener("hemocare:status-updated", handleRefresh);
    const poll = setInterval(() => {
      if (user?.id) loadDonorData();
    }, 15000);
    return () => {
      window.removeEventListener("hemocare:refresh-data", handleRefresh);
      window.removeEventListener("hemocare:status-updated", handleRefresh);
      clearInterval(poll);
    };
  }, [user]);

  const loadDonorData = async () => {
    try {
      // Load dashboard data from backend
      const dashboardResponse = await fetch(`https://hospital-resource-and-blood-bank.onrender.com/api/donor/${user.id}/dashboard`);
      if (dashboardResponse.ok) {
        const dashboardData = await dashboardResponse.json();
        setDonorProfile(dashboardData.donor);
        setDonorApplication(dashboardData.application);
        setUpcomingAppointments(dashboardData.appointments || []);
        setDonationHistory(dashboardData.recentDonations || []);
        setRewards(dashboardData.reward);
        setEmergencyRequests(dashboardData.emergencyRequests || []);
        setCampaigns(dashboardData.campaigns || []);
        setEligibility(dashboardData.eligibility);
        
        // Calculate dashboard summary
        calculateEligibilityStatus(dashboardData);
      } else {
        // Check if application exists
        const appResponse = await fetch(`https://hospital-resource-and-blood-bank.onrender.com/api/donor/application/${user.id}`);
        if (appResponse.ok) {
          const appData = await appResponse.json();
          setDonorApplication(appData);
          if (appData.status === "Pending Verification") {
            setActiveView("eligibility");
          }
        }
        
        // Load donor profile
        const profileResponse = await fetch(`https://hospital-resource-and-blood-bank.onrender.com/api/donor/${user.id}`);
        if (profileResponse.ok) {
          const profileData = await profileResponse.json();
          setDonorProfile(profileData);
        }
      }

      // Load certificates
      const certificatesResponse = await fetch(`https://hospital-resource-and-blood-bank.onrender.com/api/donor/${user.id}/certificates`);
      if (certificatesResponse.ok) {
        const certificatesData = await certificatesResponse.json();
        setCertificates(certificatesData);
      }

      // Load real notifications from database
      try {
        const notifRes = await apiFetch(`/api/notifications/${user.id}?limit=5`);
        if (notifRes.ok) {
          const notifData = await notifRes.json();
          setNotifications(Array.isArray(notifData) ? notifData : notifData.notifications || []);
        }
      } catch (_) {}
    } catch (error) {
      console.error('Error loading donor data:', error);
      setLoadError('Unable to reach the donor service right now. Please retry shortly.');
    } finally {
      setLoading(false);
    }
  };

  const calculateEligibilityStatus = (dashboardData) => {
    const donor = dashboardData.donor;
    const recentDonations = dashboardData.recentDonations || [];
    
    // Check eligibility based on age, weight, last donation, etc.
    const age = donor?.profile?.age || 0;
    const weight = donor?.profile?.weight || 0;
    const lastDonation = recentDonations.length > 0 ? recentDonations[0].date : null;
    
    let eligible = true;
    let reason = "";
    
    // Age check (18-65)
    if (age < 18 || age > 65) {
      eligible = false;
      reason = age < 18 ? "Age below 18" : "Age above 65";
    }
    
    // Weight check (minimum 50kg)
    if (weight < 50) {
      eligible = false;
      reason = "Weight below 50kg";
    }
    
    // Last donation check (minimum 90 days)
    if (lastDonation) {
      const lastDate = new Date(lastDonation);
      const today = new Date();
      const daysSinceDonation = Math.floor((today - lastDate) / (1000 * 60 * 60 * 24));
      
      if (daysSinceDonation < 90) {
        eligible = false;
        reason = `Wait ${90 - daysSinceDonation} more days`;
        setLastDonationDate(lastDonation);
        
        const nextEligible = new Date(lastDate);
        nextEligible.setDate(nextEligible.getDate() + 90);
        setNextEligibleDate(nextEligible.toISOString().split('T')[0]);
      } else {
        setLastDonationDate(lastDonation);
        setNextEligibleDate("Eligible Now");
      }
    } else {
      setLastDonationDate("Never");
      setNextEligibleDate("Eligible Now");
    }
    
    setIsEligible(eligible);
    setEligibilityStatus(eligible ? "Eligible" : reason || "Not Eligible");
  };

  const StatCard = ({ icon, value, label, color }) => (
    <div style={{
      background: WHITE,
      borderRadius: 12,
      padding: isMobile ? "16px" : "20px",
      border: `1px solid ${BORDER}`,
      display: "flex",
      alignItems: "center",
      gap: isMobile ? 12 : 16,
      cursor: "default"
    }}>
      <div style={{
        width: isMobile ? 40 : 48,
        height: isMobile ? 40 : 48,
        borderRadius: 12,
        background: `${color}15`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: color,
        fontSize: isMobile ? "1.1rem" : "1.3rem",
      }}>
        {icon}
      </div>
      <div>
        <div style={{ fontSize: isMobile ? "1.5rem" : "1.8rem", fontWeight: 800, color: NAVY2, lineHeight: 1 }}>{value}</div>
        <div style={{ fontSize: isMobile ? "0.75rem" : "0.85rem", color: SLATE_L, fontWeight: 500 }}>{label}</div>
      </div>
    </div>
  );

  const BloodBadge = ({ group }) => (
    <span style={{
      padding: "4px 10px",
      borderRadius: 6,
      background: `${BG_COLOR[group] || RED}15`,
      color: BG_COLOR[group] || RED,
      fontSize: "0.75rem",
      fontWeight: 700,
    }}>
      {group}
    </span>
  );

  const StatusPill = ({ status }) => {
    const colors = {
      "Scheduled": "#2563EB",
      "Completed": "#16A34A",
      "Cancelled": "#DC2626",
      "Pending": "#F59E0B",
    };
    return (
      <span style={{
        padding: "4px 10px",
        borderRadius: 6,
        background: `${colors[status] || "#64748B"}15`,
        color: colors[status] || "#64748B",
        fontSize: "0.75rem",
        fontWeight: 600,
      }}>
        {status}
      </span>
    );
  };

  if (loading) {
    return <DonorLoader message="Loading your donor portal..." />;
  }

  const viewTitles = {
    dashboard: "Donor Dashboard",
    eligibility: "Pre-Donation Eligibility Check",
    campaigns: "Donation Campaigns",
    appointments: "My Donation Appointments",
    history: "Donation History",
    certificates: "Donation Certificates",
    notifications: "Donor Notifications",
  };

  return (
    <DonorLayout
      active={activeView}
      onSelectNav={handleDonorNav}
      title={viewTitles[activeView] || "Donor Dashboard"}
      subtitle={`Welcome, ${user?.firstName || "Donor"} — manage your donations, appointments, and certificates`}
      headerActions={
        donorApplication?.status === "Verified" ? (
          <button
            type="button"
            className="cl-btn cl-btn-primary"
            onClick={() => navigate("/donor-profile")}
          >
            <FaCircleCheck aria-hidden="true" />
            <span>Update Profile</span>
          </button>
        ) : null
      }
    >
      {loadError && (
        <div style={{ marginBottom: 20 }}>
          <ErrorState message={loadError} onRetry={loadDonorData} />
        </div>
      )}

      {donorApplication?.status === "Pending Verification" && (
        <div
          style={{
            background: "#FFFBEB",
            border: "1px solid #FDE68A",
            borderRadius: 12,
            padding: 18,
            marginBottom: 20,
            display: "flex",
            alignItems: "center",
            gap: 14,
          }}
        >
          <FaHourglass size={20} color="#B45309" aria-hidden="true" />
          <div>
            <div style={{ fontWeight: 700, color: "#102A43" }}>Application Under Review</div>
            <div style={{ fontSize: "0.88rem", color: "#64748B" }}>
              Your donor application is being reviewed by the blood bank team.
            </div>
          </div>
        </div>
      )}

      {donorApplication?.status === "Rejected" && (
        <div
          role="alert"
          style={{
            background: "#FFF1F2",
            border: "1px solid #FECDD3",
            borderRadius: 12,
            padding: 18,
            marginBottom: 20,
            display: "flex",
            alignItems: "center",
            gap: 14,
          }}
        >
          <FaTriangleExclamation size={20} color="#DC3545" aria-hidden="true" />
          <div>
            <div style={{ fontWeight: 700, color: "#102A43" }}>Application Not Approved</div>
            <div style={{ fontSize: "0.88rem", color: "#64748B" }}>
              Reason: {donorApplication.rejectionReason || "Not specified"}
            </div>
          </div>
        </div>
      )}

          {/* Render different views based on activeView */}
          {activeView === "dashboard" && (
            <>
              {/* Stats Cards */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ duration: 0.5 }}
                style={{ display:"grid", gridTemplateColumns: isMobile ? "repeat(2, 1fr)" : isTablet ? "repeat(3, 1fr)" : "repeat(3, 1fr)", gap: isMobile ? 12 : 20, marginBottom: isMobile ? 24 : 32 }}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.3, delay: 0.1 }}
                  whileHover={{ scale: 1.02, y: -2 }}
                >
                  <StatCard icon={<FaHeartPulse />} value={eligibilityStatus} label="Eligibility Status" color={isEligible ? "#16A34A" : "#DC2626"} />
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.3, delay: 0.2 }}
                  whileHover={{ scale: 1.02, y: -2 }}
                >
                  <StatCard icon={<FaCalendar />} value={upcomingAppointments.length > 0 ? upcomingAppointments[0].date : "None"} label="Upcoming Appointment" color="#7C3AED" />
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.3, delay: 0.3 }}
                  whileHover={{ scale: 1.02, y: -2 }}
                >
                  <StatCard icon={<FaHandHoldingHeart />} value={donorProfile?.totalDonations || 0} label="Total Donations" color={MED_BLUE} />
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.3, delay: 0.4 }}
                  whileHover={{ scale: 1.02, y: -2 }}
                >
                  <StatCard icon={<FaClockRotateLeft />} value={lastDonationDate} label="Last Donation Date" color="#2563EB" />
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.3, delay: 0.5 }}
                  whileHover={{ scale: 1.02, y: -2 }}
                >
                  <StatCard icon={<FaCalendar />} value={nextEligibleDate} label="Next Eligible Date" color="#16A34A" />
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.3, delay: 0.6 }}
                  whileHover={{ scale: 1.02, y: -2 }}
                >
                  <StatCard icon={<FaCertificate />} value={certificates.length} label="Certificates Earned" color="#F59E0B" />
                </motion.div>
              </motion.div>

              {/* Blood Group Card */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: 0.2 }}
                style={{
                  background: WHITE,
                  borderRadius: 12,
                  border: `1px solid ${BORDER}`,
                  padding: isMobile ? "20px" : "24px",
                  marginBottom: isMobile ? 24 : 32,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: isMobile ? 16 : 24,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <div style={{
                    width: isMobile ? 60 : 80,
                    height: isMobile ? 60 : 80,
                    borderRadius: 16,
                    background: `${BG_COLOR[donorProfile?.profile?.bloodGroup] || RED}15`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}>
                    <span style={{
                      fontSize: isMobile ? "1.5rem" : "2rem",
                      fontWeight: 800,
                      color: BG_COLOR[donorProfile?.profile?.bloodGroup] || RED,
                    }}>
                      {donorProfile?.profile?.bloodGroup || "Not Set"}
                    </span>
                  </div>
                  <div>
                    <h3 style={{ fontSize: isMobile ? "1rem" : "1.2rem", fontWeight: 700, color: NAVY2, margin: "0 0 4px 0" }}>
                      Your Blood Group
                    </h3>
                    <p style={{ color: SLATE_L, fontSize: isMobile ? "0.85rem" : "0.9rem", margin: 0 }}>
                      {donorProfile?.profile?.bloodGroup ? "Your blood type is registered in our system" : "Complete your profile to set your blood group"}
                    </p>
                  </div>
                </div>
                {!donorProfile?.profile?.bloodGroup && (
                  <button
                    onClick={() => navigate("/donor-profile")}
                    style={{
                      background: MED_BLUE,
                      color: WHITE,
                      border: "none",
                      borderRadius: 8,
                      padding: "10px 20px",
                      fontSize: "0.85rem",
                      fontWeight: 600,
                      cursor: "pointer",
                      whiteSpace: "nowrap"
                    }}
                  >
                    Set Blood Group
                  </button>
                )}
              </motion.div>

              {/* Main Content Grid */}
              <div style={{ display:"grid", gridTemplateColumns: isMobile ? "1fr" : "2fr 1fr", gap: isMobile ? 16 : 24 }}>
                {/* Left Column */}
                <div style={{ display:"flex", flexDirection:"column", gap:24 }}>
                  {/* My Appointments */}
                  <div style={{
                    background:WHITE,
                    borderRadius:12,
                    border:`1px solid ${BORDER}`,
                    padding:"24px",
                  }}>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
                      <h2 style={{ fontSize:"1.2rem", fontWeight:700, color:NAVY2, margin:0 }}>
                        My Appointments
                      </h2>
                      <button
                    onClick={() => setActiveView("appointments")}
                    style={{
                      background:"transparent",
                      border:"none",
                      color:MED_BLUE,
                      fontSize:"0.85rem",
                      fontWeight:600,
                      cursor:"pointer",
                      display:"flex",
                      alignItems:"center",
                      gap:4,
                    }}
                  >
                    View All <FaArrowRight />
                  </button>
                    </div>
                    {upcomingAppointments.length === 0 ? (
                      <div style={{ textAlign:"center", padding:"40px 20px", color:SLATE_L }}>
                        <FaCalendar style={{ fontSize:"2.5rem", marginBottom:12, opacity:0.3 }} />
                        <p>No appointments scheduled</p>
                        <button
                      onClick={() => setActiveView("appointments")}
                      style={{
                        marginTop:16,
                        background:MED_BLUE,
                        color:WHITE,
                        border:"none",
                        borderRadius:8,
                        padding:"10px 20px",
                        fontSize:"0.85rem",
                        fontWeight:600,
                        cursor:"pointer",
                      }}
                    >
                      Book Appointment
                    </button>
                      </div>
                    ) : (
                      <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
                        {upcomingAppointments.map((appointment) => (
                          <div
                            key={appointment._id || appointment.id}
                            style={{
                              padding:"16px",
                              background:SMOKE,
                              borderRadius:8,
                              border:`1px solid ${BORDER}`,
                              display:"flex",
                              justifyContent:"space-between",
                              alignItems:"center",
                            }}
                          >
                            <div style={{ display:"flex", alignItems:"center", gap:16 }}>
                              <div style={{
                                width:40,
                                height:40,
                                borderRadius:8,
                                background:`${RED}15`,
                                display:"flex",
                                alignItems:"center",
                                justifyContent:"center",
                                color:RED,
                              }}>
                                <FaCalendar />
                              </div>
                              <div>
                                <div style={{ fontWeight:600, color:NAVY2, fontSize:"0.9rem" }}>
                                  {appointment.bloodBankName || appointment.location}
                                </div>
                                <div style={{ fontSize:"0.85rem", color:SLATE_L }}>
                                  {appointment.date} at {appointment.time}
                                </div>
                              </div>
                            </div>
                            <StatusPill status={appointment.status} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Eligibility Status */}
                  <div style={{
                    background:WHITE,
                    borderRadius:12,
                    border:`1px solid ${BORDER}`,
                    padding:"24px",
                  }}>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
                      <h2 style={{ fontSize:"1.2rem", fontWeight:700, color:NAVY2, margin:0 }}>
                        Eligibility Status
                      </h2>
                      <button
                    onClick={() => setActiveView("eligibility")}
                    style={{
                      background:"transparent",
                      border:"none",
                      color:RED,
                      fontSize:"0.85rem",
                      fontWeight:600,
                      cursor:"pointer",
                      display:"flex",
                      alignItems:"center",
                      gap:4,
                    }}
                  >
                    Check Again <FaArrowRight />
                  </button>
                    </div>
                    <div style={{
                      padding:"20px",
                      background: isEligible ? `${GREEN}08` : `${RED}08`,
                      borderRadius:8,
                      border: `1px solid ${isEligible ? GREEN : RED}30`,
                      display:"flex",
                      alignItems:"center",
                      gap:16,
                    }}>
                      <div style={{
                        width:56,
                        height:56,
                        borderRadius:12,
                        background: isEligible ? `${GREEN}20` : `${RED}20`,
                        display:"flex",
                        alignItems:"center",
                        justifyContent:"center",
                        color: isEligible ? GREEN : RED,
                        fontSize:"1.5rem",
                      }}>
                        {isEligible ? <FaCircleCheck /> : <FaHourglass />}
                      </div>
                      <div>
                        <div style={{ fontSize:"1.1rem", fontWeight:700, color:NAVY2, marginBottom:4 }}>
                          {eligibilityStatus}
                        </div>
                        <div style={{ fontSize:"0.9rem", color:SLATE_L }}>
                          {isEligible 
                            ? "You are eligible to donate blood today!" 
                            : `Next eligible date: ${nextEligibleDate}`
                          }
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* My Certificates */}
                  <div style={{
                    background:WHITE,
                    borderRadius:12,
                    border:`1px solid ${BORDER}`,
                    padding:"24px",
                  }}>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
                      <h2 style={{ fontSize:"1.2rem", fontWeight:700, color:NAVY2, margin:0 }}>
                        My Certificates
                      </h2>
                      <button
                    onClick={() => setActiveView("certificates")}
                    style={{
                      background:"transparent",
                      border:"none",
                      color:RED,
                      fontSize:"0.85rem",
                      fontWeight:600,
                      cursor:"pointer",
                      display:"flex",
                      alignItems:"center",
                      gap:4,
                    }}
                  >
                    View All <FaArrowRight />
                  </button>
                    </div>
                    {certificates.length === 0 ? (
                      <div style={{ textAlign:"center", padding:"40px 20px", color:SLATE_L }}>
                        <FaCertificate style={{ fontSize:"2.5rem", marginBottom:12, opacity:0.3 }} />
                        <p>No certificates earned yet</p>
                      </div>
                    ) : (
                      <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
                        {certificates.slice(0, 3).map((cert) => (
                          <div
                            key={cert._id || cert.id}
                            style={{
                              padding:"16px",
                              background:SMOKE,
                              borderRadius:8,
                              border:`1px solid ${BORDER}`,
                              display:"flex",
                              justifyContent:"space-between",
                              alignItems:"center",
                            }}
                          >
                            <div style={{ display:"flex", alignItems:"center", gap:16 }}>
                              <div style={{
                                width:40,
                                height:40,
                                borderRadius:8,
                                background:`${"#F59E0B"}15`,
                                display:"flex",
                                alignItems:"center",
                                justifyContent:"center",
                                color:"#F59E0B",
                              }}>
                                <FaCertificate />
                              </div>
                              <div>
                                <div style={{ fontWeight:600, color:NAVY2, fontSize:"0.9rem" }}>
                                  {cert.certificateNumber || `Certificate #${cert.id}`}
                                </div>
                                <div style={{ fontSize:"0.85rem", color:SLATE_L }}>
                                  {cert.donationDate ? new Date(cert.donationDate).toLocaleDateString() : cert.createdAt}
                                </div>
                              </div>
                            </div>
                            <StatusPill status={cert.status || "Verified"} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Column */}
                <div style={{ display:"flex", flexDirection:"column", gap:24 }}>
                  {/* Notifications */}
                  <div style={{
                    background:WHITE,
                    borderRadius:12,
                    border:`1px solid ${BORDER}`,
                    padding:"24px",
                  }}>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
                      <h2 style={{ fontSize:"1.2rem", fontWeight:700, color:NAVY2, margin:0 }}>
                        Notifications
                      </h2>
                      <button
                    onClick={() => setActiveView("notifications")}
                    style={{
                      background:"transparent",
                      border:"none",
                      color:RED,
                      fontSize:"0.85rem",
                      fontWeight:600,
                      cursor:"pointer",
                      display:"flex",
                      alignItems:"center",
                      gap:4,
                    }}
                  >
                    View All <FaArrowRight />
                  </button>
                    </div>
                    <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
                      {notifications.length === 0 ? (
                        <div style={{ textAlign:"center", padding:"40px 20px", color:SLATE_L }}>
                          <FaBell style={{ fontSize:"2.5rem", marginBottom:12, opacity:0.3 }} />
                          <p>No notifications</p>
                        </div>
                      ) : (
                        notifications.slice(0, 5).map((notification) => (
                          <div
                            key={notification.id}
                            style={{
                              padding:"12px",
                              background: notification.read ? SMOKE : `${RED}08`,
                              borderRadius:8,
                              border: notification.read ? `1px solid ${BORDER}` : `1px solid ${RED}30`,
                              display:"flex",
                              gap:12,
                              alignItems:"flex-start",
                            }}
                          >
                            <div style={{
                              width:8,
                              height:8,
                              borderRadius:"50%",
                              background: notification.read ? SLATE_L : RED,
                              flexShrink:0,
                              marginTop:6,
                            }} />
                            <div style={{ flex:1 }}>
                              <p style={{ fontSize:"0.85rem", color:NAVY2, fontWeight:500, margin:0, lineHeight:1.4 }}>
                                {notification.message}
                              </p>
                              <span style={{ fontSize:"0.75rem", color:SLATE_L }}>{notification.time}</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Quick Stats */}
                  <div style={{
                    background:WHITE,
                    borderRadius:12,
                    border:`1px solid ${BORDER}`,
                    padding:"24px",
                  }}>
                    <h2 style={{ fontSize:"1.2rem", fontWeight:700, color:NAVY2, margin:"0 0 20px 0" }}>
                      Quick Stats
                    </h2>
                    <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
                      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                        <span style={{ color:SLATE_L, fontSize:"0.9rem" }}>Total Donations</span>
                        <span style={{ fontWeight:700, color:NAVY2, fontSize:"1.1rem" }}>{donorProfile?.totalDonations || 0}</span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ color: SLATE_L, fontSize: "0.9rem" }}>Certificates Earned</span>
                        <span style={{ fontWeight: 700, color: MED_BLUE, fontSize: "1.1rem" }}>{certificates.length}</span>
                      </div>
                      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                        <span style={{ color:SLATE_L, fontSize:"0.9rem" }}>Last Donation</span>
                        <span style={{ fontWeight:700, color:NAVY2, fontSize:"1.1rem" }}>{lastDonationDate}</span>
                      </div>
                      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                        <span style={{ color:SLATE_L, fontSize:"0.9rem" }}>Next Eligible</span>
                        <span style={{ fontWeight:700, color:isEligible ? GREEN : RED, fontSize:"1.1rem" }}>{nextEligibleDate}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Eligibility View */}
          {activeView === "eligibility" && <EligibilityChecker />}

          {/* Campaigns View */}
          {activeView === "campaigns" && <DonationCampaigns />}

          {/* Appointments View */}
          {activeView === "appointments" && <AppointmentManagement />}

          {/* History View */}
          {activeView === "history" && <DonationHistory />}

          {/* Certificates View */}
          {activeView === "certificates" && <CertificateGenerator />}

          {/* Notifications View */}
          {activeView === "notifications" && <Notifications />}

          {/* Settings View Placeholder */}
          {activeView === "settings" && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              style={{
                background: WHITE,
                borderRadius: 12,
                border: `1px solid ${BORDER}`,
                padding: "48px",
                textAlign: "center",
              }}
            >
              <div style={{
                width: 80,
                height: 80,
                borderRadius: "50%",
                background: `${RED}10`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 24px",
                color: RED,
                fontSize: "2rem",
              }}>
                <FaClockRotateLeft />
              </div>
              <h2 style={{ fontSize: "1.5rem", fontWeight: 700, color: NAVY2, marginBottom: 12 }}>
                Settings
              </h2>
              <p style={{ color: SLATE_L, fontSize: "1rem" }}>
                Settings panel coming soon. Manage your account preferences here.
              </p>
            </motion.div>
          )}
    </DonorLayout>
  );
}

export default DonorDashboard;
