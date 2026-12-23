import React from "react";
import {
  FaBell,
  FaBullhorn,
  FaCalendar,
  FaCertificate,
  FaClockRotateLeft,
  FaCommentDots,
  FaHeartPulse,
  FaHouse,
  FaLifeRing,
  FaUser,
} from "react-icons/fa6";
import ClinicalLayout, { ClinicalLoader } from "../../components/clinical/ClinicalLayout";

export const DONOR_NAV_ITEMS = [
  { key: "dashboard", icon: <FaHouse />, label: "Dashboard", path: "/donor-dashboard" },
  { key: "eligibility", icon: <FaHeartPulse />, label: "Eligibility Checker", path: "/donor-dashboard" },
  { key: "campaigns", icon: <FaBullhorn />, label: "Campaigns", path: "/donor-dashboard" },
  { key: "appointments", icon: <FaCalendar />, label: "My Appointments", path: "/donor-dashboard" },
  { key: "history", icon: <FaClockRotateLeft />, label: "Donation History", path: "/donor-dashboard" },
  { key: "certificates", icon: <FaCertificate />, label: "Certificates", path: "/donor-dashboard" },
  { key: "messages", icon: <FaCommentDots />, label: "Secure Messaging", path: "/messages" },
  { key: "notifications", icon: <FaBell />, label: "Notifications", path: "/donor-dashboard" },
  { key: "support", icon: <FaLifeRing />, label: "Help & Support", path: "/support" },
  { key: "profile", icon: <FaUser />, label: "My Profile", path: "/donor-profile" },
];

export function DonorLoader({ message = "Loading donor portal..." }) {
  return <ClinicalLoader message={message} />;
}

export default function DonorLayout({
  active = "dashboard",
  onSelectNav,
  title,
  subtitle,
  headerActions = null,
  children,
}) {
  return (
    <ClinicalLayout
      portalLabel="Donor Portal"
      navSectionLabel="Donor Services"
      navItems={DONOR_NAV_ITEMS}
      activeKey={active}
      onSelectNav={onSelectNav}
      homePath="/donor-dashboard"
      title={title}
      subtitle={subtitle}
      headerActions={headerActions}
      showSearchButton={false}
    >
      {children}
    </ClinicalLayout>
  );
}
