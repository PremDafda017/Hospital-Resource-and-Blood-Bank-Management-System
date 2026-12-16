import React, { useState, useEffect } from "react";
import { useUser } from "@clerk/clerk-react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import BloodBankLayout, { BloodBankLoader } from "./BloodBankLayout";
import {
  FaDroplet,
  FaPlus,
  FaBars,
  FaRightFromBracket,
  FaChartLine,
  FaTimeline,
  FaHeartPulse,
  FaUsers,
  FaFileMedical,
  FaBell,
  FaUser,
  FaBuilding,
  FaAward,
  FaCalendarCheck,
  FaMagnifyingGlass,
  FaPen,
  FaTrash,
  FaXmark
} from "react-icons/fa6";
import { useResponsive } from "../../utils/responsiveDesign";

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

function BloodBankInventory() {
  const { user } = useUser();
  const navigate = useNavigate();
  const screenSize = useResponsive();
  const [loading, setLoading] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterBloodGroup, setFilterBloodGroup] = useState("All");
  const [inventory, setInventory] = useState([]);

  // Auto-collapse sidebar on mobile
  const isMobile = screenSize === 'xs' || screenSize === 'sm';
  const isTablet = screenSize === 'md';
  const sidebarWidth = isMobile ? 0 : (sidebarCollapsed ? 68 : 260);

  const nav = [
    { key:"bloodbank-dashboard", icon:<FaChartLine/>, label:"Dashboard", path:"/bloodbank-dashboard" },
    { key:"bloodbank-inventory", icon:<FaDroplet/>, label:"Blood Inventory", path:"/bloodbank-inventory" },
    { key:"bloodbank-add-stock", icon:<FaPlus/>, label:"Add Blood Stock", path:"/bloodbank-add-stock" },
    { key:"bloodbank-stock-history", icon:<FaTimeline/>, label:"Stock History", path:"/bloodbank-stock-history" },
    { key:"bloodbank-requests", icon:<FaHeartPulse/>, label:"Blood Requests", path:"/bloodbank-requests" },
    { key:"donation-requests", icon:<FaHeartPulse/>, label:"Donation Requests", path:"/donation-requests" },
    { key:"campaign-management", icon:<FaAward/>, label:"Campaign Management", path:"/campaign-management" },
    { key:"appointment-management", icon:<FaCalendarCheck/>, label:"Appointments", path:"/appointment-management" },
    { key:"bloodbank-donors", icon:<FaUsers/>, label:"Donor List", path:"/bloodbank-donors" },
    { key:"bloodbank-details", icon:<FaBuilding/>, label:"Blood Bank Details", path:"/bloodbank-details" },
    { key:"bloodbank-reports", icon:<FaFileMedical/>, label:"Reports", path:"/bloodbank-reports" },
    { key:"bloodbank-notifications", icon:<FaBell/>, label:"Notifications", path:"/bloodbank-notifications" },
    { key:"bloodbank-profile", icon:<FaUser/>, label:"Profile", path:"/bloodbank-profile" },
  ];

  const active = "bloodbank-inventory";

  const filteredInventory = inventory.filter(bg => 
    filterBloodGroup === "All" || bg.bloodGroup === filterBloodGroup
  );

  useEffect(() => {
    const loadInventory = async () => {
      try {
        const response = await fetch(`https://hospital-resource-and-blood-bank.onrender.com/api/blood-inventory`);
        if (response.ok) {
          const data = await response.json();
          console.log('Fetched inventory data:', data);
          setInventory(data);
        } else {
          console.error('Failed to fetch inventory:', response.status);
        }
      } catch (error) {
        console.error('Error loading inventory:', error);
      }
      setLoading(false);
    };
    loadInventory();
  }, [user]);

  if (loading) {
    return <BloodBankLoader message="Loading blood inventory..." />;
  }

  return (
    <BloodBankLayout
      active="bloodbank-inventory"
      title="Blood Inventory"
      subtitle="Manage blood stock levels across all eight blood groups"
      headerActions={
        <button
          type="button"
          className="cl-btn cl-btn-primary"
          onClick={() => navigate("/bloodbank-add-stock")}
        >
          <FaPlus aria-hidden="true" />
          <span>Add Blood Stock</span>
        </button>
      }
    >
      <div>
          <div style={{ display:"flex", gap:isMobile ? 12 : 16, marginBottom:isMobile ? 16 : 24, flexWrap:"wrap" }}>
            <div style={{ flex:1, minWidth:isMobile ? "100%" : 250 }}>
              <div style={{ position:"relative" }}>
                <FaMagnifyingGlass style={{ position:"absolute", left:12, top:"50%", transform:"translateY(-50%)", color:SLATE_L }} />
                <input
                  type="text"
                  placeholder="Search blood groups..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ width:"100%", padding:isMobile ? "8px 12px 8px 40" : "10px 12px 10px 40", borderRadius:8, border:`1px solid ${BORDER}`, fontSize:isMobile ? "0.85rem" : "0.9rem", color:NAVY2 }}
                />
              </div>
            </div>
            <select
              value={filterBloodGroup}
              onChange={(e) => setFilterBloodGroup(e.target.value)}
              style={{ padding:isMobile ? "8px 12px" : "10px 16px", borderRadius:8, border:`1px solid ${BORDER}`, fontSize:isMobile ? "0.85rem" : "0.9rem", color:NAVY2, background:WHITE, minWidth:isMobile ? "100%" : "auto" }}
            >
              <option value="All">All Blood Groups</option>
              <option value="A+">A+</option>
              <option value="A-">A-</option>
              <option value="B+">B+</option>
              <option value="B-">B-</option>
              <option value="AB+">AB+</option>
              <option value="AB-">AB-</option>
              <option value="O+">O+</option>
              <option value="O-">O-</option>
            </select>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1 }}
            style={{ display:"grid", gridTemplateColumns:isMobile ? "repeat(2, 1fr)" : isTablet ? "repeat(auto-fit, minmax(200px, 1fr))" : "repeat(auto-fit, minmax(250px, 1fr))", gap:isMobile ? 12 : 20 }}
          >
            {filteredInventory.map((bg, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: index * 0.05 }}
                style={{
                  background:WHITE,
                  borderRadius:12,
                  padding:isMobile ? 16 : 24,
                  border:`1px solid ${BORDER}`,
                  position:"relative"
                }}
              >
                <div style={{
                  position:"absolute",
                  top:16,
                  right:16,
                  width:12,
                  height:12,
                  borderRadius:"50%",
                  background:parseInt(bg.units) < 20 ? "#DC2626" : parseInt(bg.units) < 50 ? "#F59E0B" : "#16A34A"
                }} />
                <div style={{
                  width:isMobile ? 48 : 56,
                  height:isMobile ? 48 : 56,
                  borderRadius:12,
                  background:`${BG_COLOR[bg.bloodGroup]}15`,
                  display:"flex",
                  alignItems:"center",
                  justifyContent:"center",
                  color:BG_COLOR[bg.bloodGroup],
                  fontSize:isMobile ? "1.3rem" : "1.5rem",
                  marginBottom:16
                }}>
                  <FaDroplet />
                </div>
                <div style={{ fontSize:isMobile ? "1.4rem" : "1.8rem", fontWeight:800, color:NAVY2, marginBottom:4 }}>{bg.bloodGroup}</div>
                <div style={{ fontSize:isMobile ? "1.2rem" : "1.5rem", fontWeight:700, color:NAVY2, marginBottom:8 }}>{bg.units} units</div>
                <div style={{ fontSize:isMobile ? "0.75rem" : "0.85rem", color:SLATE_L }}>
                  {parseInt(bg.units) < 20 ? "Critical Stock" : parseInt(bg.units) < 50 ? "Low Stock" : "In Stock"}
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>
    </BloodBankLayout>
  );
}

export default BloodBankInventory;
