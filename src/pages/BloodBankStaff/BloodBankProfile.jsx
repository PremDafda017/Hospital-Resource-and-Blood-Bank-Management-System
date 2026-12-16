import React, { useState } from "react";
import { useUser } from "@clerk/clerk-react";
import { motion } from "framer-motion";
import {
  FaUser,
  FaPen,
} from "react-icons/fa6";
import { useResponsive } from "../../utils/responsiveDesign";
import BloodBankLayout from "./BloodBankLayout";

const RED = "#1769AA";
const NAVY2 = "#102A43";
const SLATE_L = "#64748B";
const BORDER = "#E5EAF0";
const WHITE = "#FFFFFF";

function BloodBankProfile() {
  const { user } = useUser();
  const screenSize = useResponsive();
  const [isEditing, setIsEditing] = useState(false);
  const [profileData, setProfileData] = useState({
    fullName: user?.fullName || "Blood Bank Staff",
    email: user?.emailAddresses?.[0]?.emailAddress || "",
    phone: "555-0100",
    department: "Blood Bank",
    employeeId: "BB-001"
  });

  const isMobile = screenSize === 'xs' || screenSize === 'sm';
  const isTablet = screenSize === 'md';

  const handleSave = () => {
    setIsEditing(false);
    alert("Profile updated successfully!");
  };

  return (
    <BloodBankLayout
      active="bloodbank-profile"
      title="Profile"
      subtitle="Manage your blood bank staff profile settings"
      breadcrumbs={[{ label: "Blood Bank", path: "/bloodbank-dashboard" }, { label: "Profile" }]}
      headerActions={
        <button
          onClick={() => setIsEditing(!isEditing)}
          style={{
            background: isEditing ? "#EFF6FF" : "#1769AA",
            border: isEditing ? "1px solid #BFDBFE" : "none",
            padding: "9px 16px",
            borderRadius: 8,
            cursor: "pointer",
            color: isEditing ? "#1769AA" : "#FFFFFF",
            fontSize: "0.875rem",
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            gap: 8,
            transition: "all 0.2s",
          }}
        >
          <FaPen /> <span>{isEditing ? "Cancel" : "Edit"}</span>
        </button>
      }
    >
        {/* Content */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          style={{ padding: 0 }}
        >
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1 }}
            style={{ background:WHITE, borderRadius:12, padding:isMobile ? 20 : isTablet ? 24 : 32, border:`1px solid ${BORDER}` }}
          >
            <div style={{ display:"flex", alignItems:"center", gap:isMobile ? 16 : 24, marginBottom:isMobile ? 20 : 24 }}>
              <div style={{
                width:isMobile ? 80 : 100,
                height:isMobile ? 80 : 100,
                borderRadius:"50%",
                background:`${RED}15`,
                display:"flex",
                alignItems:"center",
                justifyContent:"center",
                color:RED,
                fontSize:isMobile ? "2rem" : "2.5rem"
              }}>
                <FaUser />
              </div>
              <div>
                <div style={{ fontSize:isMobile ? "1.1rem" : "1.3rem", fontWeight:700, color:NAVY2, marginBottom:4 }}>{profileData.fullName}</div>
                <div style={{ fontSize:isMobile ? "0.85rem" : "0.9rem", color:SLATE_L }}>{profileData.email}</div>
              </div>
            </div>

            <div style={{ display:"grid", gridTemplateColumns:isMobile ? "1fr" : "repeat(2, 1fr)", gap:isMobile ? 16 : 24 }}>
              <div>
                <label style={{ display:"block", fontSize:isMobile ? "0.8rem" : "0.85rem", color:SLATE_L, marginBottom:6 }}>Full Name</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={profileData.fullName}
                    onChange={(e) => setProfileData({...profileData, fullName: e.target.value})}
                    style={{ width:"100%", padding:isMobile ? "8px 12px" : "10px 14px", borderRadius:8, border:`1px solid ${BORDER}`, fontSize:isMobile ? "0.85rem" : "0.9rem", color:NAVY2 }}
                  />
                ) : (
                  <div style={{ fontSize:isMobile ? "0.95rem" : "1rem", fontWeight:600, color:NAVY2 }}>{profileData.fullName}</div>
                )}
              </div>

              <div>
                <label style={{ display:"block", fontSize:isMobile ? "0.8rem" : "0.85rem", color:SLATE_L, marginBottom:6 }}>Email</label>
                {isEditing ? (
                  <input
                    type="email"
                    value={profileData.email}
                    onChange={(e) => setProfileData({...profileData, email: e.target.value})}
                    style={{ width:"100%", padding:isMobile ? "8px 12px" : "10px 14px", borderRadius:8, border:`1px solid ${BORDER}`, fontSize:isMobile ? "0.85rem" : "0.9rem", color:NAVY2 }}
                  />
                ) : (
                  <div style={{ fontSize:isMobile ? "0.95rem" : "1rem", fontWeight:600, color:NAVY2 }}>{profileData.email}</div>
                )}
              </div>

              <div>
                <label style={{ display:"block", fontSize:isMobile ? "0.8rem" : "0.85rem", color:SLATE_L, marginBottom:6 }}>Phone</label>
                {isEditing ? (
                  <input
                    type="tel"
                    value={profileData.phone}
                    onChange={(e) => setProfileData({...profileData, phone: e.target.value})}
                    style={{ width:"100%", padding:isMobile ? "8px 12px" : "10px 14px", borderRadius:8, border:`1px solid ${BORDER}`, fontSize:isMobile ? "0.85rem" : "0.9rem", color:NAVY2 }}
                  />
                ) : (
                  <div style={{ fontSize:isMobile ? "0.95rem" : "1rem", fontWeight:600, color:NAVY2 }}>{profileData.phone}</div>
                )}
              </div>

              <div>
                <label style={{ display:"block", fontSize:isMobile ? "0.8rem" : "0.85rem", color:SLATE_L, marginBottom:6 }}>Department</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={profileData.department}
                    onChange={(e) => setProfileData({...profileData, department: e.target.value})}
                    style={{ width:"100%", padding:isMobile ? "8px 12px" : "10px 14px", borderRadius:8, border:`1px solid ${BORDER}`, fontSize:isMobile ? "0.85rem" : "0.9rem", color:NAVY2 }}
                  />
                ) : (
                  <div style={{ fontSize:isMobile ? "0.95rem" : "1rem", fontWeight:600, color:NAVY2 }}>{profileData.department}</div>
                )}
              </div>

              <div style={{ gridColumn:isMobile ? "1" : "span 2" }}>
                <label style={{ display:"block", fontSize:isMobile ? "0.8rem" : "0.85rem", color:SLATE_L, marginBottom:6 }}>Employee ID</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={profileData.employeeId}
                    onChange={(e) => setProfileData({...profileData, employeeId: e.target.value})}
                    style={{ width:"100%", padding:isMobile ? "8px 12px" : "10px 14px", borderRadius:8, border:`1px solid ${BORDER}`, fontSize:isMobile ? "0.85rem" : "0.9rem", color:NAVY2 }}
                  />
                ) : (
                  <div style={{ fontSize:isMobile ? "0.95rem" : "1rem", fontWeight:600, color:NAVY2 }}>{profileData.employeeId}</div>
                )}
              </div>
            </div>

            {isEditing && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                style={{ marginTop:isMobile ? 20 : 24, display:"flex", gap:12, justifyContent:"flex-end" }}
              >
                <button
                  onClick={() => setIsEditing(false)}
                  style={{
                    background:"none",
                    border:`1px solid ${BORDER}`,
                    padding:isMobile ? "8px 16px" : "10px 20px",
                    borderRadius:8,
                    cursor:"pointer",
                    fontSize:isMobile ? "0.85rem" : "0.9rem",
                    color:NAVY2,
                    fontWeight:600
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  style={{
                    background:RED,
                    border:"none",
                    padding:isMobile ? "8px 16px" : "10px 20px",
                    borderRadius:8,
                    cursor:"pointer",
                    fontSize:isMobile ? "0.85rem" : "0.9rem",
                    color:WHITE,
                    fontWeight:600
                  }}
                >
                  Save Changes
                </button>
              </motion.div>
            )}
          </motion.div>
        </motion.div>
    </BloodBankLayout>
  );
}

export default BloodBankProfile;
