import React, { useState } from "react";
import { motion } from "framer-motion";
import { FaPen } from "react-icons/fa6";
import { indianStates } from "../../data/indianBloodBankData";
import { useResponsive } from "../../utils/responsiveDesign";
import BloodBankLayout from "./BloodBankLayout";

const RED = "#1769AA";
const NAVY2 = "#102A43";
const SLATE = "#243447";
const SLATE_L = "#64748B";
const BORDER = "#E5EAF0";
const WHITE = "#FFFFFF";

function BloodBankDetails() {
  const screenSize = useResponsive();
  const [isEditing, setIsEditing] = useState(false);
  const [bankDetails, setBankDetails] = useState({
    name: "AIIMS Blood Bank",
    type: "Government",
    address: "Ansari Nagar, AIIMS Campus",
    city: "New Delhi",
    state: "Delhi",
    zip: "110029",
    phone: "+91-11-26588500",
    email: "bloodbank@aiims.edu",
    license: "BB-DL-001",
    operatingHours: "24/7",
    capacity: "5000",
    established: "1956"
  });

  const isMobile = screenSize === 'xs' || screenSize === 'sm';
  const isTablet = screenSize === 'md';

  const handleSave = () => {
    setIsEditing(false);
    alert("Blood bank details updated successfully!");
  };

  return (
    <BloodBankLayout
      active="bloodbank-details"
      title="Blood Bank Details"
      subtitle="Manage blood bank facility information"
      breadcrumbs={[{ label: "Blood Bank", path: "/bloodbank-dashboard" }, { label: "Blood Bank Details" }]}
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
          style={{ padding:isMobile ? "16px" : isTablet ? "20px" : "32px" }}
        >
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1 }}
            style={{ background:WHITE, borderRadius:12, padding:isMobile ? 20 : isTablet ? 24 : 32, border:`1px solid ${BORDER}` }}
          >
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:isMobile ? 20 : 24 }}>
              <h2 style={{ fontSize:isMobile ? "1.2rem" : "1.4rem", fontWeight:700, color:NAVY2, margin:0 }}>Blood Bank Information</h2>
            </div>

            <div style={{ display:"grid", gridTemplateColumns:isMobile ? "1fr" : "repeat(2, 1fr)", gap:isMobile ? 16 : 24 }}>
              <div>
                <label style={{ display:"block", fontSize:isMobile ? "0.8rem" : "0.85rem", color:SLATE_L, marginBottom:6 }}>Blood Bank Name</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={bankDetails.name}
                    onChange={(e) => setBankDetails({...bankDetails, name: e.target.value})}
                    style={{ width:"100%", padding:isMobile ? "8px 12px" : "10px 14px", borderRadius:8, border:`1px solid ${BORDER}`, fontSize:isMobile ? "0.85rem" : "0.9rem", color:NAVY2 }}
                  />
                ) : (
                  <div style={{ fontSize:isMobile ? "0.95rem" : "1rem", fontWeight:600, color:NAVY2 }}>{bankDetails.name}</div>
                )}
              </div>

              <div>
                <label style={{ display:"block", fontSize:isMobile ? "0.8rem" : "0.85rem", color:SLATE_L, marginBottom:6 }}>Type</label>
                {isEditing ? (
                  <select
                    value={bankDetails.type}
                    onChange={(e) => setBankDetails({...bankDetails, type: e.target.value})}
                    style={{ width:"100%", padding:isMobile ? "8px 12px" : "10px 14px", borderRadius:8, border:`1px solid ${BORDER}`, fontSize:isMobile ? "0.85rem" : "0.9rem", color:NAVY2, background:WHITE }}
                  >
                    <option value="Government">Government</option>
                    <option value="Private">Private</option>
                  </select>
                ) : (
                  <div style={{ fontSize:isMobile ? "0.95rem" : "1rem", fontWeight:600, color:NAVY2 }}>{bankDetails.type}</div>
                )}
              </div>

              <div style={{ gridColumn:isMobile ? "1" : "span 2" }}>
                <label style={{ display:"block", fontSize:isMobile ? "0.8rem" : "0.85rem", color:SLATE_L, marginBottom:6 }}>Address</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={bankDetails.address}
                    onChange={(e) => setBankDetails({...bankDetails, address: e.target.value})}
                    style={{ width:"100%", padding:isMobile ? "8px 12px" : "10px 14px", borderRadius:8, border:`1px solid ${BORDER}`, fontSize:isMobile ? "0.85rem" : "0.9rem", color:NAVY2 }}
                  />
                ) : (
                  <div style={{ fontSize:isMobile ? "0.95rem" : "1rem", fontWeight:600, color:NAVY2 }}>{bankDetails.address}</div>
                )}
              </div>

              <div>
                <label style={{ display:"block", fontSize:isMobile ? "0.8rem" : "0.85rem", color:SLATE_L, marginBottom:6 }}>City</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={bankDetails.city}
                    onChange={(e) => setBankDetails({...bankDetails, city: e.target.value})}
                    style={{ width:"100%", padding:isMobile ? "8px 12px" : "10px 14px", borderRadius:8, border:`1px solid ${BORDER}`, fontSize:isMobile ? "0.85rem" : "0.9rem", color:NAVY2 }}
                  />
                ) : (
                  <div style={{ fontSize:isMobile ? "0.95rem" : "1rem", fontWeight:600, color:NAVY2 }}>{bankDetails.city}</div>
                )}
              </div>

              <div>
                <label style={{ display:"block", fontSize:isMobile ? "0.8rem" : "0.85rem", color:SLATE_L, marginBottom:6 }}>State</label>
                {isEditing ? (
                  <select
                    value={bankDetails.state}
                    onChange={(e) => setBankDetails({...bankDetails, state: e.target.value})}
                    style={{ width:"100%", padding:isMobile ? "8px 12px" : "10px 14px", borderRadius:8, border:`1px solid ${BORDER}`, fontSize:isMobile ? "0.85rem" : "0.9rem", color:NAVY2, background:WHITE }}
                  >
                    {indianStates.map(state => (
                      <option key={state} value={state}>{state}</option>
                    ))}
                  </select>
                ) : (
                  <div style={{ fontSize:isMobile ? "0.95rem" : "1rem", fontWeight:600, color:NAVY2 }}>{bankDetails.state}</div>
                )}
              </div>

              <div>
                <label style={{ display:"block", fontSize:isMobile ? "0.8rem" : "0.85rem", color:SLATE_L, marginBottom:6 }}>ZIP Code</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={bankDetails.zip}
                    onChange={(e) => setBankDetails({...bankDetails, zip: e.target.value})}
                    style={{ width:"100%", padding:isMobile ? "8px 12px" : "10px 14px", borderRadius:8, border:`1px solid ${BORDER}`, fontSize:isMobile ? "0.85rem" : "0.9rem", color:NAVY2 }}
                  />
                ) : (
                  <div style={{ fontSize:isMobile ? "0.95rem" : "1rem", fontWeight:600, color:NAVY2 }}>{bankDetails.zip}</div>
                )}
              </div>

              <div>
                <label style={{ display:"block", fontSize:isMobile ? "0.8rem" : "0.85rem", color:SLATE_L, marginBottom:6 }}>Phone</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={bankDetails.phone}
                    onChange={(e) => setBankDetails({...bankDetails, phone: e.target.value})}
                    style={{ width:"100%", padding:isMobile ? "8px 12px" : "10px 14px", borderRadius:8, border:`1px solid ${BORDER}`, fontSize:isMobile ? "0.85rem" : "0.9rem", color:NAVY2 }}
                  />
                ) : (
                  <div style={{ fontSize:isMobile ? "0.95rem" : "1rem", fontWeight:600, color:NAVY2 }}>{bankDetails.phone}</div>
                )}
              </div>

              <div style={{ gridColumn:isMobile ? "1" : "span 2" }}>
                <label style={{ display:"block", fontSize:isMobile ? "0.8rem" : "0.85rem", color:SLATE_L, marginBottom:6 }}>Email</label>
                {isEditing ? (
                  <input
                    type="email"
                    value={bankDetails.email}
                    onChange={(e) => setBankDetails({...bankDetails, email: e.target.value})}
                    style={{ width:"100%", padding:isMobile ? "8px 12px" : "10px 14px", borderRadius:8, border:`1px solid ${BORDER}`, fontSize:isMobile ? "0.85rem" : "0.9rem", color:NAVY2 }}
                  />
                ) : (
                  <div style={{ fontSize:isMobile ? "0.95rem" : "1rem", fontWeight:600, color:NAVY2 }}>{bankDetails.email}</div>
                )}
              </div>

              <div>
                <label style={{ display:"block", fontSize:isMobile ? "0.8rem" : "0.85rem", color:SLATE_L, marginBottom:6 }}>License Number</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={bankDetails.license}
                    onChange={(e) => setBankDetails({...bankDetails, license: e.target.value})}
                    style={{ width:"100%", padding:isMobile ? "8px 12px" : "10px 14px", borderRadius:8, border:`1px solid ${BORDER}`, fontSize:isMobile ? "0.85rem" : "0.9rem", color:NAVY2 }}
                  />
                ) : (
                  <div style={{ fontSize:isMobile ? "0.95rem" : "1rem", fontWeight:600, color:NAVY2 }}>{bankDetails.license}</div>
                )}
              </div>

              <div>
                <label style={{ display:"block", fontSize:isMobile ? "0.8rem" : "0.85rem", color:SLATE_L, marginBottom:6 }}>Operating Hours</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={bankDetails.operatingHours}
                    onChange={(e) => setBankDetails({...bankDetails, operatingHours: e.target.value})}
                    style={{ width:"100%", padding:isMobile ? "8px 12px" : "10px 14px", borderRadius:8, border:`1px solid ${BORDER}`, fontSize:isMobile ? "0.85rem" : "0.9rem", color:NAVY2 }}
                  />
                ) : (
                  <div style={{ fontSize:isMobile ? "0.95rem" : "1rem", fontWeight:600, color:NAVY2 }}>{bankDetails.operatingHours}</div>
                )}
              </div>

              <div>
                <label style={{ display:"block", fontSize:isMobile ? "0.8rem" : "0.85rem", color:SLATE_L, marginBottom:6 }}>Capacity (Units)</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={bankDetails.capacity}
                    onChange={(e) => setBankDetails({...bankDetails, capacity: e.target.value})}
                    style={{ width:"100%", padding:isMobile ? "8px 12px" : "10px 14px", borderRadius:8, border:`1px solid ${BORDER}`, fontSize:isMobile ? "0.85rem" : "0.9rem", color:NAVY2 }}
                  />
                ) : (
                  <div style={{ fontSize:isMobile ? "0.95rem" : "1rem", fontWeight:600, color:NAVY2 }}>{bankDetails.capacity}</div>
                )}
              </div>

              <div>
                <label style={{ display:"block", fontSize:isMobile ? "0.8rem" : "0.85rem", color:SLATE_L, marginBottom:6 }}>Established Year</label>
                {isEditing ? (
                  <input
                    type="text"
                    value={bankDetails.established}
                    onChange={(e) => setBankDetails({...bankDetails, established: e.target.value})}
                    style={{ width:"100%", padding:isMobile ? "8px 12px" : "10px 14px", borderRadius:8, border:`1px solid ${BORDER}`, fontSize:isMobile ? "0.85rem" : "0.9rem", color:NAVY2 }}
                  />
                ) : (
                  <div style={{ fontSize:isMobile ? "0.95rem" : "1rem", fontWeight:600, color:NAVY2 }}>{bankDetails.established}</div>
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

export default BloodBankDetails;
