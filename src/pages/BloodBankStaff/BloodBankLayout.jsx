import React from "react";
import {
  FaAward,
  FaBell,
  FaBuilding,
  FaCalendarCheck,
  FaChartLine,
  FaDroplet,
  FaFileMedical,
  FaHeartPulse,
  FaPlus,
  FaTimeline,
  FaUser,
  FaUsers,
} from "react-icons/fa6";
import ClinicalLayout, { ClinicalLoader } from "../../components/clinical/ClinicalLayout";

export const BLOODBANK_NAV_ITEMS = [
  { key: "bloodbank-dashboard", icon: <FaChartLine />, label: "Dashboard", path: "/bloodbank-dashboard" },
  { key: "bloodbank-inventory", icon: <FaDroplet />, label: "Blood Inventory", path: "/bloodbank-inventory" },
  { key: "bloodbank-add-stock", icon: <FaPlus />, label: "Add Blood Stock", path: "/bloodbank-add-stock" },
  { key: "bloodbank-stock-history", icon: <FaTimeline />, label: "Stock History", path: "/bloodbank-stock-history" },
  { key: "bloodbank-requests", icon: <FaHeartPulse />, label: "Blood Requests", path: "/bloodbank-requests" },
  { key: "donation-requests", icon: <FaHeartPulse />, label: "Donation Requests", path: "/donation-requests" },
  { key: "campaign-management", icon: <FaAward />, label: "Campaign Management", path: "/campaign-management" },
  { key: "appointment-management", icon: <FaCalendarCheck />, label: "Appointments", path: "/appointment-management" },
  { key: "bloodbank-donors", icon: <FaUsers />, label: "Donor List", path: "/bloodbank-donors" },
  { key: "bloodbank-details", icon: <FaBuilding />, label: "Blood Bank Details", path: "/bloodbank-details" },
  { key: "bloodbank-reports", icon: <FaFileMedical />, label: "Reports", path: "/bloodbank-reports" },
  { key: "bloodbank-notifications", icon: <FaBell />, label: "Notifications", path: "/bloodbank-notifications" },
  { key: "bloodbank-profile", icon: <FaUser />, label: "Profile", path: "/bloodbank-profile" },
];

export function BloodBankLoader({ message = "Loading blood bank workspace..." }) {
  return <ClinicalLoader message={message} />;
}

export default function BloodBankLayout({
  active = "bloodbank-dashboard",
  title,
  subtitle,
  breadcrumbs = [],
  headerActions = null,
  children,
}) {
  return (
    <ClinicalLayout
      portalLabel="Blood Bank Hub"
      navSectionLabel="Inventory & Dispatch"
      navItems={BLOODBANK_NAV_ITEMS}
      activeKey={active}
      homePath="/bloodbank-dashboard"
      title={title}
      subtitle={subtitle}
      breadcrumbs={breadcrumbs}
      headerActions={headerActions}
    >
      {children}
    </ClinicalLayout>
  );
}
