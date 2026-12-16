import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  FaUsers,
  FaMagnifyingGlass,
} from "react-icons/fa6";
import { indianDonors } from "../../data/indianBloodBankData";
import { useResponsive } from "../../utils/responsiveDesign";
import BloodBankLayout from "./BloodBankLayout";

const RED = "#1769AA";
const NAVY2 = "#102A43";
const SLATE_L = "#64748B";
const BORDER = "#E5EAF0";
const WHITE = "#FFFFFF";

const BG_COLOR = {
  "A+": "#16803D",
  "A-": "#15803D",
  "B+": "#1769AA",
  "B-": "#124A78",
  "AB+": "#0D9488",
  "AB-": "#0F766E",
  "O+": "#B45309",
  "O-": "#DC3545"
};

function BloodBankDonors() {
  const screenSize = useResponsive();
  const [searchQuery, setSearchQuery] = useState("");

  const isMobile = screenSize === 'xs' || screenSize === 'sm';
  const isTablet = screenSize === 'md';

  const donors = indianDonors;

  const filteredDonors = donors.filter(donor =>
    donor.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    donor.bloodGroup.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <BloodBankLayout
      active="bloodbank-donors"
      title="Donor List"
      subtitle="View and manage registered blood donors"
      breadcrumbs={[{ label: "Blood Bank", path: "/bloodbank-dashboard" }, { label: "Donor List" }]}
    >
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          style={{ padding: 0 }}
        >
          <div style={{ marginBottom:isMobile ? 16 : 24 }}>
            <div style={{ position:"relative" }}>
              <FaMagnifyingGlass style={{ position:"absolute", left:12, top:"50%", transform:"translateY(-50%)", color:SLATE_L }} />
              <input
                type="text"
                placeholder="Search donors by name or blood group..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ width:"100%", padding:isMobile ? "10px 12px 10px 38px" : "10px 12px 10px 40px", borderRadius:8, border:`1px solid ${BORDER}`, background:WHITE, fontSize:isMobile ? "0.85rem" : "0.9rem", color:NAVY2 }}
              />
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1 }}
            style={{ display:"grid", gridTemplateColumns:isMobile ? "repeat(2, 1fr)" : isTablet ? "repeat(auto-fit, minmax(200px, 1fr))" : "repeat(auto-fit, minmax(250px, 1fr))", gap:isMobile ? 12 : 20 }}
          >
            {filteredDonors.map((donor, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: index * 0.05 }}
                style={{
                  background:WHITE,
                  borderRadius:12,
                  padding:isMobile ? 16 : 24,
                  border:`1px solid ${BORDER}`
                }}
              >
                <div style={{
                  width:isMobile ? 48 : 56,
                  height:isMobile ? 48 : 56,
                  borderRadius:12,
                  background:`${BG_COLOR[donor.bloodGroup]}15`,
                  display:"flex",
                  alignItems:"center",
                  justifyContent:"center",
                  color:BG_COLOR[donor.bloodGroup],
                  fontSize:isMobile ? "1.3rem" : "1.5rem",
                  marginBottom:16
                }}>
                  <FaUsers />
                </div>
                <div style={{ fontSize:isMobile ? "1rem" : "1.1rem", fontWeight:700, color:NAVY2, marginBottom:4 }}>{donor.name}</div>
                <div style={{ fontSize:isMobile ? "0.85rem" : "0.9rem", color:SLATE_L, marginBottom:8 }}>{donor.bloodGroup}</div>
                <div style={{ fontSize:isMobile ? "0.75rem" : "0.85rem", color:SLATE_L }}>
                  {donor.city}, {donor.state}
                </div>
              </motion.div>
            ))}
          </motion.div>
        </motion.div>
    </BloodBankLayout>
  );
}

export default BloodBankDonors;
