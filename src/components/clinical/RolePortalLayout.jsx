import React from "react";
import { useUser } from "@clerk/clerk-react";
import PatientLayout from "../../pages/Patient/PatientLayout";
import DonorLayout from "../../pages/Donor/DonorLayout";
import HospitalStaffLayout from "../../pages/HospitalStaff/HospitalStaffLayout";
import BloodBankLayout from "../../pages/BloodBankStaff/BloodBankLayout";
import ClinicalLayout from "./ClinicalLayout";
import {
  FaChartColumn,
  FaChartLine,
  FaCommentDots,
  FaDroplet,
  FaFlaskVial,
  FaLifeRing,
  FaShieldHalved,
  FaTriangleExclamation,
} from "react-icons/fa6";

const ADMIN_NAV = [
  { key: "admin-dashboard", icon: <FaShieldHalved />, label: "Admin Console", path: "/admin-dashboard" },
  { key: "emergency-command", icon: <FaTriangleExclamation />, label: "Emergency Command", path: "/emergency-command" },
  { key: "bloodbank-units", icon: <FaDroplet />, label: "Unit FEFO & Transfers", path: "/bloodbank-units" },
  { key: "lab-management", icon: <FaFlaskVial />, label: "Laboratory Verification", path: "/lab-management" },
  { key: "analytics", icon: <FaChartColumn />, label: "Forecasting & Analytics", path: "/analytics" },
  { key: "messages", icon: <FaCommentDots />, label: "Secure Messaging", path: "/messages" },
  { key: "support", icon: <FaLifeRing />, label: "Help & Support", path: "/support" },
];

const LAB_NAV = [
  { key: "lab-management", icon: <FaFlaskVial />, label: "Laboratory Queue", path: "/lab-management" },
  { key: "bloodbank-units", icon: <FaDroplet />, label: "Blood Units & Screening", path: "/bloodbank-units" },
  { key: "messages", icon: <FaCommentDots />, label: "Secure Messaging", path: "/messages" },
  { key: "analytics", icon: <FaChartLine />, label: "Analytics", path: "/analytics" },
  { key: "support", icon: <FaLifeRing />, label: "Help & Support", path: "/support" },
];

/**
 * Automatically wraps shared cross-role pages inside the active user's role shell.
 */
export default function RolePortalLayout({
  activeKey,
  title,
  subtitle,
  headerActions = null,
  children,
}) {
  const { user } = useUser();
  const role = String(
    user?.unsafeMetadata?.role ||
      user?.publicMetadata?.role ||
      localStorage.getItem("userRole") ||
      ""
  )
    .toLowerCase()
    .trim();

  if (role === "patient") {
    return (
      <PatientLayout active={activeKey} title={title} subtitle={subtitle} headerActions={headerActions}>
        {children}
      </PatientLayout>
    );
  }

  if (role === "donor" || role === "blood_donor") {
    return (
      <DonorLayout active={activeKey} title={title} subtitle={subtitle} headerActions={headerActions}>
        {children}
      </DonorLayout>
    );
  }

  if (["blood_bank_staff", "blood_bank_admin", "blood_bank", "bloodbank"].includes(role)) {
    return (
      <BloodBankLayout active={activeKey} title={title} subtitle={subtitle} headerActions={headerActions}>
        {children}
      </BloodBankLayout>
    );
  }

  if (["hospital_staff", "hospital_admin", "hospital", "doctor", "nurse", "receptionist"].includes(role)) {
    return (
      <HospitalStaffLayout active={activeKey} title={title} subtitle={subtitle} headerActions={headerActions}>
        {children}
      </HospitalStaffLayout>
    );
  }

  const isLab = role === "lab_technician";
  return (
    <ClinicalLayout
      portalLabel={isLab ? "Laboratory Portal" : "Clinical Governance"}
      navSectionLabel={isLab ? "Lab & Screening" : "Enterprise Modules"}
      navItems={isLab ? LAB_NAV : ADMIN_NAV}
      activeKey={activeKey}
      homePath={isLab ? "/lab-management" : "/admin-dashboard"}
      title={title}
      subtitle={subtitle}
      headerActions={headerActions}
    >
      {children}
    </ClinicalLayout>
  );
}
