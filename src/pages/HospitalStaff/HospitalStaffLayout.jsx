import React from "react";
import {
  FaBedPulse,
  FaBell,
  FaCalendarDays,
  FaChartColumn,
  FaChartLine,
  FaCommentDots,
  FaDroplet,
  FaFileMedical,
  FaFlaskVial,
  FaHeartPulse,
  FaLifeRing,
  FaStethoscope,
  FaTriangleExclamation,
  FaUserNurse,
  FaUsers,
} from "react-icons/fa6";
import ClinicalLayout, { ClinicalLoader } from "../../components/clinical/ClinicalLayout";
import "./HospitalStaffPortal.css";

export const HOSPITAL_NAV_ITEMS = [
  { key: "hospital-dashboard", icon: <FaChartLine />, label: "Dashboard", path: "/hospital-dashboard" },
  { key: "hospital-patients", icon: <FaUsers />, label: "Patients", path: "/hospital-patients" },
  { key: "hospital-doctors", icon: <FaStethoscope />, label: "Doctors", path: "/hospital-doctors" },
  { key: "hospital-operations", icon: <FaUserNurse />, label: "Staff, Shifts & Depts", path: "/hospital-operations" },
  { key: "hospital-resources", icon: <FaBedPulse />, label: "Beds, Equip & Ambulance", path: "/hospital-resources" },
  { key: "hospital-appointments", icon: <FaCalendarDays />, label: "Appointments", path: "/hospital-appointments" },
  { key: "hospital-blood-requests", icon: <FaHeartPulse />, label: "Blood Requests", path: "/hospital-blood-requests" },
  { key: "emergency-command", icon: <FaTriangleExclamation />, label: "Emergency Command", path: "/emergency-command" },
  { key: "hospital-blood-inventory", icon: <FaDroplet />, label: "Blood Inventory", path: "/hospital-blood-inventory" },
  { key: "lab-management", icon: <FaFlaskVial />, label: "Lab Verification", path: "/lab-management" },
  { key: "analytics", icon: <FaChartColumn />, label: "Analytics & Forecast", path: "/analytics" },
  { key: "messages", icon: <FaCommentDots />, label: "Secure Messaging", path: "/messages" },
  { key: "hospital-reports", icon: <FaFileMedical />, label: "Reports", path: "/hospital-reports" },
  { key: "hospital-notifications", icon: <FaBell />, label: "Notifications", path: "/hospital-notifications" },
  { key: "support", icon: <FaLifeRing />, label: "Help & Support", path: "/support" },
];

export function HospitalStaffLoader({ message = "Loading hospital operations..." }) {
  return <ClinicalLoader message={message} />;
}

export default function HospitalStaffLayout({
  active = "hospital-dashboard",
  title,
  subtitle,
  breadcrumbs = [],
  headerActions = null,
  children,
}) {
  return (
    <ClinicalLayout
      portalLabel="Hospital Operations"
      navSectionLabel="Clinical Workspace"
      navItems={HOSPITAL_NAV_ITEMS}
      activeKey={active}
      homePath="/hospital-dashboard"
      title={title}
      subtitle={subtitle}
      breadcrumbs={breadcrumbs}
      headerActions={headerActions}
    >
      {children}
    </ClinicalLayout>
  );
}
