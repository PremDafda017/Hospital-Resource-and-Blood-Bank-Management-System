import React from "react";
import { motion } from "framer-motion";
import {
  FaFileMedical,
  FaDownload,
} from "react-icons/fa6";
import { bloodBankReports } from "../../data/indianBloodBankData";
import { useResponsive } from "../../utils/responsiveDesign";
import BloodBankLayout from "./BloodBankLayout";

const RED = "#1769AA";
const RED_DK = "#12588F";
const NAVY2 = "#102A43";
const SLATE_L = "#64748B";
const BORDER = "#E5EAF0";
const WHITE = "#FFFFFF";

function BloodBankReports() {
  const screenSize = useResponsive();

  const isMobile = screenSize === 'xs' || screenSize === 'sm';
  const isTablet = screenSize === 'md';

  const reports = bloodBankReports;

  return (
    <BloodBankLayout
      active="bloodbank-reports"
      title="Reports"
      subtitle="View and download blood bank operational reports"
      breadcrumbs={[{ label: "Blood Bank", path: "/bloodbank-dashboard" }, { label: "Reports" }]}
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
            style={{ display:"grid", gridTemplateColumns:isMobile ? "1fr" : isTablet ? "repeat(auto-fit, minmax(280px, 1fr))" : "repeat(auto-fit, minmax(320px, 1fr))", gap:isMobile ? 16 : 24 }}
          >
            {reports.map((report, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: index * 0.05 }}
                style={{
                  background:WHITE,
                  borderRadius:12,
                  padding:isMobile ? 20 : 24,
                  border:`1px solid ${BORDER}`,
                  display:"flex",
                  flexDirection:"column"
                }}
              >
                <div style={{
                  width:isMobile ? 48 : 56,
                  height:isMobile ? 48 : 56,
                  borderRadius:12,
                  background:`${RED}15`,
                  display:"flex",
                  alignItems:"center",
                  justifyContent:"center",
                  color:RED,
                  fontSize:isMobile ? "1.3rem" : "1.5rem",
                  marginBottom:16
                }}>
                  <FaFileMedical />
                </div>
                <div style={{ fontSize:isMobile ? "1rem" : "1.1rem", fontWeight:700, color:NAVY2, marginBottom:8 }}>{report.name}</div>
                <div style={{ fontSize:isMobile ? "0.8rem" : "0.85rem", color:SLATE_L, marginBottom:16 }}>{report.description}</div>
                <button
                  style={{
                    marginTop:"auto",
                    background:RED,
                    border:"none",
                    padding:isMobile ? "8px 16px" : "10px 20px",
                    borderRadius:8,
                    cursor:"pointer",
                    color:WHITE,
                    fontSize:isMobile ? "0.85rem" : "0.9rem",
                    fontWeight:600,
                    display:"flex",
                    alignItems:"center",
                    justifyContent:"center",
                    gap:8,
                    transition:"all 0.2s"
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = RED_DK}
                  onMouseLeave={e => e.currentTarget.style.background = RED}
                >
                  <FaDownload /> Download
                </button>
              </motion.div>
            ))}
          </motion.div>
        </motion.div>
    </BloodBankLayout>
  );
}

export default BloodBankReports;
