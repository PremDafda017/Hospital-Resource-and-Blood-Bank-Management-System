import React from "react";
import {
  FaBell,
  FaCalendarDays,
  FaChartLine,
  FaDroplet,
  FaFileMedical,
  FaHeartPulse,
  FaStethoscope,
  FaUsers,
} from "react-icons/fa6";
import ClinicalLayout, { ClinicalLoader } from "../../components/clinical/ClinicalLayout";
import "./HospitalStaffPortal.css";

export const HOSPITAL_NAV_ITEMS = [
  { key: "hospital-dashboard", icon: <FaChartLine />, label: "Dashboard", path: "/hospital-dashboard" },
  { key: "hospital-patients", icon: <FaUsers />, label: "Patients", path: "/hospital-patients" },
  { key: "hospital-doctors", icon: <FaStethoscope />, label: "Doctors", path: "/hospital-doctors" },
  { key: "hospital-appointments", icon: <FaCalendarDays />, label: "Appointments", path: "/hospital-appointments" },
  { key: "hospital-blood-requests", icon: <FaHeartPulse />, label: "Blood Requests", path: "/hospital-blood-requests" },
  { key: "hospital-blood-inventory", icon: <FaDroplet />, label: "Blood Inventory", path: "/hospital-blood-inventory" },
  { key: "hospital-reports", icon: <FaFileMedical />, label: "Reports", path: "/hospital-reports" },
  { key: "hospital-notifications", icon: <FaBell />, label: "Notifications", path: "/hospital-notifications" },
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
