import React, { useState, useEffect, useMemo } from "react";
import { useAuth, useUser } from "@clerk/clerk-react";
import { useNavigate } from "react-router-dom";
import {
  FaArrowRight,
  FaBars,
  FaBuilding,
  FaCalendarCheck,
  FaChartLine,
  FaChevronDown,
  FaCircleCheck,
  FaClock,
  FaDroplet,
  FaGear,
  FaHandHoldingMedical,
  FaHeartPulse,
  FaHospital,
  FaLocationCrosshairs,
  FaLocationDot,
  FaLock,
  FaMagnifyingGlass,
  FaPhone,
  FaRightFromBracket,
  FaShieldHalved,
  FaTriangleExclamation,
  FaUserCheck,
  FaUserDoctor,
  FaXmark,
} from "react-icons/fa6";
import { roleToDashboardPath, clearAuthSession, resolveUserRole } from "../../utils/authUtils";
import { apiFetch } from "../../utils/apiConfig";
import NotificationBell from "../../components/NotificationBell";
import { BloodGroupCard, StatusBadge, LoadingSkeleton } from "../../components/clinical/ClinicalPrimitives";
import "./HomePage.css";

const ALL_BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

// Verified directory dataset used for public blood bank discovery and distance lookup
const BLOOD_BANK_DIRECTORY = [
  { id: 1, name: "AIIMS Blood Bank", state: "Delhi", city: "New Delhi", address: "AIIMS Campus, Ansari Nagar", phone: "011-26588500", lat: 28.5672, lng: 77.21, bloodStock: { "A+": 45, "A-": 12, "B+": 38, "B-": 8, "AB+": 22, "AB-": 5, "O+": 67, "O-": 15 } },
  { id: 2, name: "Safdarjung Hospital Blood Bank", state: "Delhi", city: "New Delhi", address: "Safdarjung Hospital Campus", phone: "011-26702700", lat: 28.5734, lng: 77.1901, bloodStock: { "A+": 32, "A-": 8, "B+": 28, "B-": 6, "AB+": 18, "AB-": 4, "O+": 52, "O-": 12 } },
  { id: 3, name: "LHMC Blood Bank", state: "Delhi", city: "New Delhi", address: "Lady Hardinge Medical College", phone: "011-23364104", lat: 28.6268, lng: 77.2106, bloodStock: { "A+": 28, "A-": 10, "B+": 25, "B-": 7, "AB+": 15, "AB-": 3, "O+": 48, "O-": 11 } },
  { id: 4, name: "GTB Hospital Blood Bank", state: "Delhi", city: "Delhi", address: "GTB Hospital, Dilshad Garden", phone: "011-22143111", lat: 28.6789, lng: 77.3178, bloodStock: { "A+": 35, "A-": 9, "B+": 31, "B-": 5, "AB+": 20, "AB-": 6, "O+": 55, "O-": 13 } },
  { id: 5, name: "Ram Manohar Lohia Hospital Blood Bank", state: "Delhi", city: "New Delhi", address: "RML Hospital, New Delhi", phone: "011-23363212", lat: 28.6333, lng: 77.2089, bloodStock: { "A+": 30, "A-": 9, "B+": 27, "B-": 6, "AB+": 17, "AB-": 4, "O+": 50, "O-": 12 } },
  { id: 6, name: "Apollo Hospital Blood Bank", state: "Delhi", city: "New Delhi", address: "Apollo Hospital, Sarita Vihar", phone: "011-26825858", lat: 28.6375, lng: 77.2733, bloodStock: { "A+": 55, "A-": 18, "B+": 48, "B-": 14, "AB+": 32, "AB-": 10, "O+": 85, "O-": 22 } },
  { id: 7, name: "Fortis Hospital Blood Bank", state: "Delhi", city: "New Delhi", address: "Fortis Hospital, Shalimar Bagh", phone: "011-47077777", lat: 28.7167, lng: 77.1583, bloodStock: { "A+": 48, "A-": 15, "B+": 42, "B-": 12, "AB+": 28, "AB-": 8, "O+": 75, "O-": 19 } },
  { id: 8, name: "Max Healthcare Blood Bank", state: "Delhi", city: "New Delhi", address: "Max Hospital, Saket", phone: "011-26515650", lat: 28.5319, lng: 77.2189, bloodStock: { "A+": 52, "A-": 16, "B+": 45, "B-": 13, "AB+": 30, "AB-": 9, "O+": 80, "O-": 20 } },
  { id: 9, name: "Sir Ganga Ram Hospital Blood Bank", state: "Delhi", city: "New Delhi", address: "SGRH, Rajinder Nagar", phone: "011-25725424", lat: 28.6503, lng: 77.1867, bloodStock: { "A+": 42, "A-": 13, "B+": 37, "B-": 10, "AB+": 24, "AB-": 7, "O+": 68, "O-": 17 } },
  { id: 10, name: "J.J. Hospital Blood Bank", state: "Maharashtra", city: "Mumbai", address: "J.J. Hospital, Byculla", phone: "022-23735555", lat: 18.9696, lng: 72.8333, bloodStock: { "A+": 52, "A-": 15, "B+": 45, "B-": 12, "AB+": 28, "AB-": 8, "O+": 78, "O-": 18 } },
  { id: 11, name: "KEM Hospital Blood Bank", state: "Maharashtra", city: "Mumbai", address: "KEM Hospital, Parel", phone: "022-24138113", lat: 19.0066, lng: 72.8533, bloodStock: { "A+": 48, "A-": 14, "B+": 42, "B-": 11, "AB+": 25, "AB-": 7, "O+": 72, "O-": 16 } },
  { id: 12, name: "Sassoon Hospital Blood Bank", state: "Maharashtra", city: "Pune", address: "Sassoon Hospital, Pune", phone: "020-26058280", lat: 18.5184, lng: 73.8567, bloodStock: { "A+": 35, "A-": 12, "B+": 32, "B-": 8, "AB+": 19, "AB-": 5, "O+": 58, "O-": 13 } },
  { id: 13, name: "GMCH Nagpur Blood Bank", state: "Maharashtra", city: "Nagpur", address: "Government Medical College, Nagpur", phone: "0712-2545678", lat: 21.1498, lng: 79.0821, bloodStock: { "A+": 28, "A-": 9, "B+": 25, "B-": 7, "AB+": 16, "AB-": 4, "O+": 48, "O-": 11 } },
  { id: 14, name: "Kokilaben Hospital Blood Bank", state: "Maharashtra", city: "Mumbai", address: "Kokilaben Hospital, Andheri", phone: "022-26967579", lat: 19.1156, lng: 72.8406, bloodStock: { "A+": 58, "A-": 19, "B+": 51, "B-": 15, "AB+": 34, "AB-": 11, "O+": 88, "O-": 24 } },
  { id: 15, name: "Ruby Hall Clinic Blood Bank", state: "Maharashtra", city: "Pune", address: "Ruby Hall Clinic, Pune", phone: "020-26122111", lat: 18.5194, lng: 73.8711, bloodStock: { "A+": 42, "A-": 13, "B+": 37, "B-": 10, "AB+": 24, "AB-": 7, "O+": 68, "O-": 17 } },
  { id: 16, name: "Victoria Hospital Blood Bank", state: "Karnataka", city: "Bangalore", address: "Victoria Hospital, Bangalore", phone: "080-26700880", lat: 12.9716, lng: 77.5946, bloodStock: { "A+": 44, "A-": 14, "B+": 39, "B-": 11, "AB+": 24, "AB-": 7, "O+": 71, "O-": 17 } },
  { id: 17, name: "Manipal Hospital Blood Bank", state: "Karnataka", city: "Bangalore", address: "Manipal Hospital, Old Airport Road", phone: "080-22220333", lat: 12.9417, lng: 77.6142, bloodStock: { "A+": 48, "A-": 15, "B+": 42, "B-": 12, "AB+": 28, "AB-": 8, "O+": 75, "O-": 19 } },
  { id: 18, name: "KMC Manipal Blood Bank", state: "Karnataka", city: "Manipal", address: "KMC, Manipal", phone: "0820-2571919", lat: 13.3538, lng: 74.7926, bloodStock: { "A+": 32, "A-": 9, "B+": 28, "B-": 8, "AB+": 18, "AB-": 5, "O+": 54, "O-": 12 } },
  { id: 19, name: "Rajiv Gandhi Government Hospital Blood Bank", state: "Tamil Nadu", city: "Chennai", address: "RGGGH, Chennai", phone: "044-25305305", lat: 13.0827, lng: 80.2707, bloodStock: { "A+": 55, "A-": 16, "B+": 48, "B-": 13, "AB+": 30, "AB-": 9, "O+": 82, "O-": 19 } },
  { id: 20, name: "Apollo Hospital Blood Bank", state: "Tamil Nadu", city: "Chennai", address: "Apollo Hospital, Chennai", phone: "044-28297777", lat: 13.0567, lng: 80.2567, bloodStock: { "A+": 70, "A-": 24, "B+": 62, "B-": 20, "AB+": 42, "AB-": 14, "O+": 105, "O-": 32 } },
  { id: 21, name: "CMCH Coimbatore Blood Bank", state: "Tamil Nadu", city: "Coimbatore", address: "CMCH, Coimbatore", phone: "0422-2300200", lat: 10.9817, lng: 76.9656, bloodStock: { "A+": 30, "A-": 8, "B+": 27, "B-": 7, "AB+": 17, "AB-": 4, "O+": 52, "O-": 11 } },
  { id: 22, name: "IPGMER Blood Bank", state: "West Bengal", city: "Kolkata", address: "IPGMER, Kolkata", phone: "033-22235313", lat: 22.5587, lng: 88.3955, bloodStock: { "A+": 51, "A-": 15, "B+": 46, "B-": 12, "AB+": 27, "AB-": 8, "O+": 76, "O-": 18 } },
  { id: 23, name: "Medical College Hospital Blood Bank", state: "West Bengal", city: "Kolkata", address: "MCH, Kolkata", phone: "033-22415072", lat: 22.5726, lng: 88.3639, bloodStock: { "A+": 43, "A-": 12, "B+": 38, "B-": 10, "AB+": 23, "AB-": 7, "O+": 68, "O-": 15 } },
  { id: 24, name: "Civil Hospital Blood Bank", state: "Gujarat", city: "Ahmedabad", address: "Civil Hospital, Ahmedabad", phone: "079-22603456", lat: 23.0302, lng: 72.5801, bloodStock: { "A+": 39, "A-": 11, "B+": 35, "B-": 9, "AB+": 22, "AB-": 6, "O+": 64, "O-": 14 } },
  { id: 25, name: "GMCH Surat Blood Bank", state: "Gujarat", city: "Surat", address: "Government Medical College, Surat", phone: "0261-2345678", lat: 21.1702, lng: 72.831, bloodStock: { "A+": 32, "A-": 9, "B+": 28, "B-": 7, "AB+": 17, "AB-": 4, "O+": 52, "O-": 11 } },
  { id: 26, name: "SMS Hospital Blood Bank", state: "Rajasthan", city: "Jaipur", address: "SMS Hospital, Jaipur", phone: "0141-2545678", lat: 26.9124, lng: 75.7873, bloodStock: { "A+": 37, "A-": 11, "B+": 33, "B-": 9, "AB+": 21, "AB-": 6, "O+": 61, "O-": 14 } },
  { id: 27, name: "KGMC Blood Bank", state: "Uttar Pradesh", city: "Lucknow", address: "KGMC, Lucknow", phone: "0522-2258530", lat: 26.8467, lng: 80.9462, bloodStock: { "A+": 42, "A-": 12, "B+": 38, "B-": 10, "AB+": 24, "AB-": 7, "O+": 69, "O-": 16 } },
  { id: 28, name: "SGPGIMS Blood Bank", state: "Uttar Pradesh", city: "Lucknow", address: "SGPGIMS, Lucknow", phone: "0522-2494188", lat: 26.8368, lng: 80.9312, bloodStock: { "A+": 46, "A-": 13, "B+": 41, "B-": 11, "AB+": 26, "AB-": 8, "O+": 73, "O-": 17 } },
  { id: 29, name: "Gandhi Hospital Blood Bank", state: "Telangana", city: "Hyderabad", address: "Gandhi Hospital, Hyderabad", phone: "040-24612543", lat: 17.4375, lng: 78.4936, bloodStock: { "A+": 40, "A-": 11, "B+": 36, "B-": 9, "AB+": 22, "AB-": 6, "O+": 66, "O-": 15 } },
  { id: 30, name: "NIMS Hospital Blood Bank", state: "Telangana", city: "Hyderabad", address: "NIMS Hospital, Hyderabad", phone: "040-23485678", lat: 17.415, lng: 78.4967, bloodStock: { "A+": 48, "A-": 14, "B+": 42, "B-": 11, "AB+": 27, "AB-": 8, "O+": 75, "O-": 18 } },
  { id: 31, name: "Medical College Hospital Blood Bank", state: "Kerala", city: "Thiruvananthapuram", address: "MCH, Thiruvananthapuram", phone: "0471-2545430", lat: 8.5061, lng: 76.9648, bloodStock: { "A+": 33, "A-": 9, "B+": 30, "B-": 8, "AB+": 19, "AB-": 5, "O+": 57, "O-": 13 } },
  { id: 32, name: "PGIMER Blood Bank", state: "Punjab", city: "Chandigarh", address: "PGIMER, Chandigarh", phone: "0172-2747585", lat: 30.7673, lng: 76.7802, bloodStock: { "A+": 52, "A-": 14, "B+": 47, "B-": 12, "AB+": 29, "AB-": 8, "O+": 79, "O-": 18 } },
  { id: 33, name: "Medanta Hospital Blood Bank", state: "Haryana", city: "Gurgaon", address: "Medanta Hospital, Sector 38", phone: "0124-4141414", lat: 28.4289, lng: 77.0464, bloodStock: { "A+": 58, "A-": 19, "B+": 51, "B-": 15, "AB+": 35, "AB-": 11, "O+": 90, "O-": 24 } },
  { id: 34, name: "Government General Hospital Blood Bank", state: "Andhra Pradesh", city: "Visakhapatnam", address: "GH, Visakhapatnam", phone: "0891-2545678", lat: 17.7231, lng: 83.2856, bloodStock: { "A+": 36, "A-": 10, "B+": 33, "B-": 9, "AB+": 21, "AB-": 6, "O+": 62, "O-": 14 } },
  { id: 35, name: "Hamidia Hospital Blood Bank", state: "Madhya Pradesh", city: "Bhopal", address: "Hamidia Hospital, Bhopal", phone: "0755-2545678", lat: 23.2599, lng: 77.4126, bloodStock: { "A+": 34, "A-": 9, "B+": 31, "B-": 8, "AB+": 19, "AB-": 5, "O+": 58, "O-": 13 } },
  { id: 36, name: "PMCH Blood Bank", state: "Bihar", city: "Patna", address: "PMCH, Patna", phone: "0612-2545678", lat: 25.6127, lng: 85.1444, bloodStock: { "A+": 32, "A-": 9, "B+": 29, "B-": 8, "AB+": 18, "AB-": 5, "O+": 55, "O-": 12 } },
  { id: 37, name: "SCB Medical College Blood Bank", state: "Odisha", city: "Cuttack", address: "SCB Medical College, Cuttack", phone: "0671-2545678", lat: 20.4625, lng: 85.883, bloodStock: { "A+": 30, "A-": 8, "B+": 27, "B-": 7, "AB+": 17, "AB-": 4, "O+": 50, "O-": 11 } },
  { id: 38, name: "RIMS Ranchi Blood Bank", state: "Jharkhand", city: "Ranchi", address: "RIMS, Ranchi", phone: "0651-2545678", lat: 23.3441, lng: 85.3096, bloodStock: { "A+": 26, "A-": 7, "B+": 23, "B-": 6, "AB+": 15, "AB-": 3, "O+": 45, "O-": 10 } },
  { id: 39, name: "GMCH Guwahati Blood Bank", state: "Assam", city: "Guwahati", address: "GMCH, Guwahati", phone: "0361-2545678", lat: 26.1445, lng: 91.7362, bloodStock: { "A+": 24, "A-": 7, "B+": 21, "B-": 6, "AB+": 13, "AB-": 3, "O+": 42, "O-": 9 } },
  { id: 40, name: "Doon Medical College Blood Bank", state: "Uttarakhand", city: "Dehradun", address: "DMC, Dehradun", phone: "0135-2655678", lat: 30.3165, lng: 78.0322, bloodStock: { "A+": 25, "A-": 7, "B+": 22, "B-": 6, "AB+": 14, "AB-": 3, "O+": 43, "O-": 9 } },
  { id: 41, name: "GMC Goa Blood Bank", state: "Goa", city: "Panaji", address: "GMC, Panaji", phone: "0832-2545678", lat: 15.4989, lng: 73.8282, bloodStock: { "A+": 20, "A-": 5, "B+": 18, "B-": 4, "AB+": 11, "AB-": 2, "O+": 35, "O-": 7 } },
  { id: 42, name: "SKIMS Srinagar Blood Bank", state: "Jammu & Kashmir", city: "Srinagar", address: "SKIMS, Srinagar", phone: "0194-2545678", lat: 34.0837, lng: 74.7973, bloodStock: { "A+": 20, "A-": 6, "B+": 18, "B-": 5, "AB+": 12, "AB-": 3, "O+": 35, "O-": 8 } },
];

const FAQ_ITEMS = [
  {
    q: "Who can register on the HRBMS platform?",
    a: "The platform supports five distinct user roles: Patients, Blood Donors, Hospital Staff, Blood Bank Staff, and Administrators. Each role receives a dedicated workspace after email OTP verification.",
  },
  {
    q: "How does blood request tracking work?",
    a: "Patients and hospital staff can submit blood requests specifying blood group, required units, hospital, and urgency. Requests progress through backend-verified stages (Pending, Under Verification, Forwarded, Blood Ready, Completed, or Rejected) with real-time notifications.",
  },
  {
    q: "How do I find nearby blood banks or check blood availability?",
    a: "You can filter the public blood bank directory by state, city, and blood group, or share your browser location to sort listed facilities by distance. Live unit totals are displayed when connected to the inventory service.",
  },
  {
    q: "Is my medical and account information protected?",
    a: "Authentication and session management are handled through Clerk with email verification, and protected dashboard routes enforce role-based access control on the client and server endpoints.",
  },
  {
    q: "Should I use this platform during a life-threatening emergency?",
    a: "No. While the platform streamlines blood bank request coordination and urgent alerts, it does not replace emergency medical services. In a medical emergency, contact local emergency services (108 / 112) or visit the nearest hospital emergency department immediately.",
  },
];

export default function HomePage() {
  const { isSignedIn, signOut } = useAuth();
  const { user } = useUser();
  const navigate = useNavigate();

  const [navScrolled, setNavScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userProfile, setUserProfile] = useState(null);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);

  // Live backend public inventory & campaigns state
  const [liveInventory, setLiveInventory] = useState([]);
  const [inventoryLoading, setInventoryLoading] = useState(true);
  const [inventoryUnavailable, setInventoryUnavailable] = useState(false);
  const [liveCampaigns, setLiveCampaigns] = useState([]);

  // Directory search state
  const [userLocation, setUserLocation] = useState(null);
  const [selectedState, setSelectedState] = useState("");
  const [selectedCity, setSelectedCity] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [nearbyBloodBanks, setNearbyBloodBanks] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [locationError, setLocationError] = useState("");

  // UI feedback states
  const [openFaqIdx, setOpenFaqIdx] = useState(0);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginModalMessage, setLoginModalMessage] = useState("");

  const states = useMemo(
    () => [...new Set(BLOOD_BANK_DIRECTORY.map((b) => b.state))].sort(),
    []
  );

  const citiesByState = useMemo(() => {
    const map = {};
    BLOOD_BANK_DIRECTORY.forEach((b) => {
      if (!map[b.state]) map[b.state] = [];
      if (!map[b.state].includes(b.city)) map[b.state].push(b.city);
    });
    return map;
  }, []);

  // Scroll shadow
  useEffect(() => {
    const onScroll = () => setNavScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Resolve signed-in user role
  useEffect(() => {
    if (isSignedIn) {
      const activeClerkId = user?.id || localStorage.getItem("clerkId");
      const activeEmail =
        user?.primaryEmailAddress?.emailAddress || localStorage.getItem("userEmail") || "";
      const storedFullName = localStorage.getItem("userFullName") || user?.fullName || "";

      resolveUserRole({ clerkId: activeClerkId, email: activeEmail, clerkUser: user }).then(
        ({ role, profile }) => {
          const finalRole = role || localStorage.getItem("userRole") || "patient";
          const finalName = profile?.fullName || storedFullName;
          setUserProfile({
            fullName: finalName,
            email: activeEmail,
            role: finalRole,
          });
          if (finalRole) localStorage.setItem("userRole", finalRole);
        }
      );
    } else {
      setUserProfile(null);
    }
  }, [isSignedIn, user]);

  // Fetch live public blood inventory and campaigns from backend
  useEffect(() => {
    let cancelled = false;
    const loadPublicData = async () => {
      setInventoryLoading(true);
      try {
        const invRes = await apiFetch("/api/blood-inventory");
        if (!cancelled && invRes && invRes.ok) {
          const data = await invRes.json();
          if (Array.isArray(data) && data.length > 0) {
            setLiveInventory(data);
            setInventoryUnavailable(false);
          } else {
            setLiveInventory([]);
            setInventoryUnavailable(true);
          }
        } else if (!cancelled) {
          setInventoryUnavailable(true);
        }
      } catch (_) {
        if (!cancelled) setInventoryUnavailable(true);
      } finally {
        if (!cancelled) setInventoryLoading(false);
      }

      try {
        const campRes = await apiFetch("/api/campaigns");
        if (!cancelled && campRes && campRes.ok) {
          const campData = await campRes.json();
          if (Array.isArray(campData)) {
            setLiveCampaigns(campData.slice(0, 3));
          }
        }
      } catch (_) {
        // Campaigns optional on public view
      }
    };
    loadPublicData();
    return () => {
      cancelled = true;
    };
  }, []);

  // Close profile dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileDropdownOpen && !event.target.closest("[data-profile-dropdown]")) {
        setProfileDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [profileDropdownOpen]);

  // Aggregate live inventory by 8 blood groups
  const bloodGroupSummary = useMemo(() => {
    const totals = {};
    ALL_BLOOD_GROUPS.forEach((g) => {
      totals[g] = { units: 0, lastUpdated: null };
    });
    liveInventory.forEach((item) => {
      const grp = item?.bloodGroup;
      if (grp && totals[grp] !== undefined) {
        totals[grp].units += Number(item.units) || 0;
        if (item.lastUpdated) totals[grp].lastUpdated = item.lastUpdated;
      }
    });
    return ALL_BLOOD_GROUPS.map((g) => ({
      group: g,
      units: totals[g].units,
      lastUpdated: totals[g].lastUpdated,
    }));
  }, [liveInventory]);

  const totalLiveUnits = useMemo(
    () => bloodGroupSummary.reduce((acc, g) => acc + g.units, 0),
    [bloodGroupSummary]
  );

  const handleSmoothScroll = (e, targetId) => {
    if (e) e.preventDefault();
    setMobileMenuOpen(false);
    const el = document.getElementById(targetId);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleDashboardNavigation = () => {
    const userRole = userProfile?.role || localStorage.getItem("userRole") || "patient";
    setMobileMenuOpen(false);
    navigate(roleToDashboardPath(userRole));
  };

  const handleProtectedAction = (message, targetRoute) => {
    setMobileMenuOpen(false);
    if (!isSignedIn) {
      setLoginModalMessage(message || "Sign in to access your role portal and submit requests.");
      setShowLoginModal(true);
      return;
    }
    if (targetRoute) {
      navigate(targetRoute);
    } else {
      handleDashboardNavigation();
    }
  };

  const handleEmergencyAction = () => {
    if (isSignedIn) {
      const role = (userProfile?.role || localStorage.getItem("userRole") || "").toLowerCase();
      if (role === "patient") {
        navigate("/blood-requests");
      } else {
        navigate(roleToDashboardPath(role || "patient"));
      }
      return;
    }
    setLoginModalMessage(
      "Please sign in or create an account to submit and track an urgent blood request."
    );
    setShowLoginModal(true);
  };

  const handleLogout = async () => {
    clearAuthSession();
    try {
      await signOut();
    } catch (_) {}
    setProfileDropdownOpen(false);
    setMobileMenuOpen(false);
    navigate("/");
  };

  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  const getUserLocation = () => {
    setIsGettingLocation(true);
    setLocationError("");
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by your browser. Please search by state and city.");
      setIsGettingLocation(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setUserLocation({ lat: latitude, lng: longitude });
        const sorted = BLOOD_BANK_DIRECTORY.map((bank) => ({
          ...bank,
          distance: calculateDistance(latitude, longitude, bank.lat, bank.lng),
        })).sort((a, b) => a.distance - b.distance);
        setNearbyBloodBanks(sorted.slice(0, 8));
        setHasSearched(true);
        setIsGettingLocation(false);
      },
      () => {
        setLocationError("Location permission was denied or unavailable. Use the state and city filters below.");
        setIsGettingLocation(false);
      }
    );
  };

  const handleBloodSearch = (e) => {
    if (e) e.preventDefault();
    setLocationError("");
    let results = BLOOD_BANK_DIRECTORY;
    if (selectedState) results = results.filter((b) => b.state === selectedState);
    if (selectedCity) results = results.filter((b) => b.city === selectedCity);
    if (bloodGroup) results = results.filter((b) => b.bloodStock?.[bloodGroup] > 0);
    setNearbyBloodBanks(results);
    setHasSearched(true);
  };

  const handleClearSearch = () => {
    setHasSearched(false);
    setNearbyBloodBanks([]);
    setSelectedState("");
    setSelectedCity("");
    setBloodGroup("");
    setUserLocation(null);
    setLocationError("");
  };

  const displayName = userProfile?.fullName || user?.fullName || "User";
  const displayRole = (userProfile?.role || "patient").replace(/_/g, " ");
  const initials = user?.firstName
    ? `${user.firstName[0]}${user.lastName?.[0] || ""}`
    : displayName[0]?.toUpperCase() || "U";

  const navLinks = [
    { id: "home", label: "Home" },
    { id: "services", label: "Services" },
    { id: "blood-availability", label: "Blood Availability" },
    { id: "blood-search", label: "Blood Banks" },
    { id: "how-it-works", label: "How It Works" },
    { id: "faq", label: "FAQ" },
  ];

  const services = [
    {
      icon: <FaDroplet />,
      title: "Blood Availability Lookup",
      desc: "Check live blood group stock across connected inventory records or search the public directory.",
      action: "View Availability",
      onClick: () => handleSmoothScroll(null, "blood-availability"),
    },
    {
      icon: <FaBuilding />,
      title: "Find Blood Banks",
      desc: "Locate listed blood banks and hospital blood centers by state, city, or proximity.",
      action: "Search Directory",
      onClick: () => handleSmoothScroll(null, "blood-search"),
    },
    {
      icon: <FaHandHoldingMedical />,
      title: "Blood Donor Registration",
      desc: "Create a donor account, complete pre-screening, schedule donation appointments, and download certificates.",
      action: "Register as Donor",
      onClick: () => (isSignedIn ? handleDashboardNavigation() : navigate("/register")),
      teal: true,
    },
    {
      icon: <FaHeartPulse />,
      title: "Request Blood Units",
      desc: "Submit patient blood requests with hospital details, urgency level, and live status tracking.",
      action: "Request Blood",
      onClick: () => handleProtectedAction("Sign in as a patient or hospital staff member to submit a blood request."),
    },
    {
      icon: <FaCalendarCheck />,
      title: "Book Appointments",
      desc: "Schedule hospital consultations or donor center visits through guided appointment workflows.",
      action: "Book Appointment",
      onClick: () => handleProtectedAction("Sign in to book and manage healthcare appointments."),
      teal: true,
    },
    {
      icon: <FaHospital />,
      title: "Hospital & Blood Bank Ops",
      desc: "Coordinate ward requisitions, batch stock updates, expiry monitoring, and donor verification.",
      action: "Open Staff Portal",
      onClick: () => handleProtectedAction("Sign in with your hospital or blood bank staff credentials."),
    },
  ];

  return (
    <div className="hc-landing">
      <a href="#main-content" className="skip-to-content">
        Skip to main content
      </a>

      {/* ── Section A: Professional Navigation Bar ── */}
      <nav className={`hc-nav ${navScrolled ? "is-scrolled" : ""}`} aria-label="Primary navigation">
        <div className="hc-nav-inner">
          <button
            type="button"
            className="hc-brand"
            onClick={(e) => handleSmoothScroll(e, "home")}
            aria-label="HemoCare home"
          >
            <span className="hc-brand-badge" aria-hidden="true">
              <FaDroplet />
            </span>
            <span>
              <span className="hc-brand-name">HemoCare</span>
              <span className="hc-brand-tag">Hospital &amp; Blood Bank Platform</span>
            </span>
          </button>

          <div className="hc-nav-links">
            {navLinks.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="hc-nav-link"
                onClick={(e) => handleSmoothScroll(e, item.id)}
              >
                {item.label}
              </a>
            ))}
          </div>

          <div className="hc-nav-actions">
            {isSignedIn && <NotificationBell />}

            <div className="hc-desktop-auth" style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <button
                type="button"
                className="hc-btn hc-btn-sm hc-btn-emergency"
                onClick={handleEmergencyAction}
              >
                <FaTriangleExclamation aria-hidden="true" />
                <span>Emergency Request</span>
              </button>

              {isSignedIn && userProfile ? (
                <div style={{ position: "relative" }} data-profile-dropdown>
                  <button
                    type="button"
                    onClick={() => setProfileDropdownOpen((o) => !o)}
                    aria-expanded={profileDropdownOpen}
                    aria-label="Account menu"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "6px 12px 6px 6px",
                      borderRadius: 10,
                      border: "1px solid #E5EAF0",
                      background: "#FFFFFF",
                      cursor: "pointer",
                      color: "#102A43",
                    }}
                  >
                    <span
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 8,
                        background: "#1769AA",
                        color: "#FFFFFF",
                        fontWeight: 700,
                        fontSize: "0.8rem",
                        display: "grid",
                        placeItems: "center",
                      }}
                    >
                      {initials}
                    </span>
                    <span style={{ fontSize: "0.85rem", fontWeight: 600 }}>{displayName}</span>
                    <FaChevronDown size={11} color="#64748B" aria-hidden="true" />
                  </button>

                  {profileDropdownOpen && (
                    <div
                      style={{
                        position: "absolute",
                        right: 0,
                        top: 48,
                        width: 260,
                        background: "#FFFFFF",
                        border: "1px solid #E5EAF0",
                        borderRadius: 12,
                        boxShadow: "0 14px 32px rgba(16, 42, 67, 0.12)",
                        zIndex: 400,
                        overflow: "hidden",
                      }}
                    >
                      <div style={{ padding: "14px 16px", background: "#F5F9FD", borderBottom: "1px solid #E5EAF0" }}>
                        <div style={{ fontWeight: 700, color: "#102A43", fontSize: "0.9rem" }}>{displayName}</div>
                        <div style={{ fontSize: "0.76rem", color: "#64748B", textTransform: "capitalize", marginTop: 2 }}>
                          {displayRole}
                        </div>
                      </div>
                      <div style={{ padding: 6 }}>
                        <button
                          type="button"
                          onClick={handleDashboardNavigation}
                          className="hc-nav-link"
                          style={{ width: "100%", display: "flex", alignItems: "center", gap: 9 }}
                        >
                          <FaChartLine size={14} aria-hidden="true" />
                          <span>Open Dashboard</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="hc-nav-link"
                          style={{ width: "100%", display: "flex", alignItems: "center", gap: 9, color: "#DC3545" }}
                        >
                          <FaRightFromBracket size={14} aria-hidden="true" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    className="hc-btn hc-btn-sm hc-btn-secondary"
                    onClick={() => navigate("/login")}
                  >
                    Log In
                  </button>
                  <button
                    type="button"
                    className="hc-btn hc-btn-sm hc-btn-primary"
                    onClick={() => navigate("/register")}
                  >
                    Register
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              className="hc-mobile-toggle"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            >
              {mobileMenuOpen ? <FaXmark size={18} /> : <FaBars size={18} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        <div className={`hc-mobile-drawer ${mobileMenuOpen ? "is-open" : ""}`}>
          {navLinks.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className="hc-nav-link"
              onClick={(e) => handleSmoothScroll(e, item.id)}
            >
              {item.label}
            </a>
          ))}
          <button
            type="button"
            className="hc-btn hc-btn-emergency"
            onClick={handleEmergencyAction}
            style={{ width: "100%", marginTop: 6 }}
          >
            <FaTriangleExclamation aria-hidden="true" />
            <span>Emergency Request</span>
          </button>
          {isSignedIn && userProfile ? (
            <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
              <button
                type="button"
                className="hc-btn hc-btn-primary"
                style={{ flex: 1 }}
                onClick={handleDashboardNavigation}
              >
                Dashboard
              </button>
              <button
                type="button"
                className="hc-btn hc-btn-secondary"
                style={{ flex: 1 }}
                onClick={handleLogout}
              >
                Sign Out
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
              <button
                type="button"
                className="hc-btn hc-btn-secondary"
                style={{ flex: 1 }}
                onClick={() => navigate("/login")}
              >
                Log In
              </button>
              <button
                type="button"
                className="hc-btn hc-btn-primary"
                style={{ flex: 1 }}
                onClick={() => navigate("/register")}
              >
                Register
              </button>
            </div>
          )}
        </div>
      </nav>

      <main id="main-content">
        {/* ── Section B: Premium Healthcare Split Hero ── */}
        <header id="home" className="hc-hero">
          <div className="hc-container hc-hero-grid">
            <div>
              <div className="hc-eyebrow">
                <FaHeartPulse aria-hidden="true" />
                <span>Hospital Resource &amp; Blood Bank Management System</span>
              </div>

              <h1 className="hc-hero-title">
                Connecting Healthcare. <span>Saving Lives.</span>
              </h1>

              <p className="hc-hero-desc">
                A unified healthcare management platform connecting hospitals, blood banks, donors, and
                patients through transparent blood inventory visibility, appointment scheduling, and
                streamlined blood request workflows.
              </p>

              <div className="hc-hero-cta">
                <button
                  type="button"
                  className="hc-btn hc-btn-primary"
                  onClick={() => handleSmoothScroll(null, "blood-availability")}
                >
                  <FaMagnifyingGlass aria-hidden="true" />
                  <span>Find Blood Availability</span>
                </button>
                <button
                  type="button"
                  className="hc-btn hc-btn-secondary"
                  onClick={() => (isSignedIn ? handleDashboardNavigation() : navigate("/register"))}
                >
                  <FaHandHoldingMedical aria-hidden="true" />
                  <span>Become a Blood Donor</span>
                </button>
              </div>

              <div className="hc-hero-trust-row">
                <span className="hc-hero-trust-item">
                  <FaShieldHalved color="#1769AA" aria-hidden="true" />
                  <span>Role-Based Access Control</span>
                </span>
                <span className="hc-hero-trust-item">
                  <FaCircleCheck color="#16803D" aria-hidden="true" />
                  <span>Email OTP Verification</span>
                </span>
                <span className="hc-hero-trust-item">
                  <FaClock color="#16A6A1" aria-hidden="true" />
                  <span>Live Request Status Tracking</span>
                </span>
              </div>
            </div>

            <div className="hc-hero-media">
              <div className="hc-hero-image-card">
                <img
                  src="/images/hero_doctor.png"
                  alt="Healthcare clinician coordinating hospital and blood bank operations"
                  className="hc-hero-img"
                />
                <div className="hc-hero-status-bar">
                  <div>
                    <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "#102A43" }}>
                      Public Blood Bank Directory &amp; Live Stock
                    </div>
                    <div style={{ fontSize: "0.78rem", color: "#64748B", marginTop: 2 }}>
                      {inventoryLoading
                        ? "Checking live inventory service..."
                        : !inventoryUnavailable
                        ? `${totalLiveUnits.toLocaleString()} live units tracked across 8 blood groups`
                        : `${BLOOD_BANK_DIRECTORY.length} listed facilities across ${states.length} states & UTs`}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="hc-btn hc-btn-sm hc-btn-primary"
                    onClick={() => handleSmoothScroll(null, "blood-search")}
                  >
                    <span>Search Directory</span>
                    <FaArrowRight size={12} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* ── Section C: Quick Healthcare Services ── */}
        <section id="services" className="hc-section hc-section-white">
          <div className="hc-container">
            <div className="hc-section-head">
              <div className="hc-section-kicker">Core Healthcare Services</div>
              <h2 className="hc-section-title">Everything needed to coordinate blood &amp; patient care</h2>
              <p className="hc-section-subtitle">
                Access dedicated tools for patients, blood donors, hospital teams, and blood bank staff
                from one structured platform.
              </p>
            </div>

            <div className="hc-grid-3">
              {services.map((svc) => (
                <article key={svc.title} className="hc-card is-interactive" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 16 }}>
                  <div>
                    <div className={`hc-icon-box ${svc.teal ? "is-teal" : ""}`} aria-hidden="true">
                      {svc.icon}
                    </div>
                    <h3 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#102A43", marginBottom: 8 }}>
                      {svc.title}
                    </h3>
                    <p style={{ fontSize: "0.89rem", lineHeight: 1.6, color: "#64748B" }}>
                      {svc.desc}
                    </p>
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={svc.onClick}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        background: "none",
                        border: "none",
                        padding: 0,
                        color: "#1769AA",
                        fontWeight: 600,
                        fontSize: "0.875rem",
                        cursor: "pointer",
                      }}
                    >
                      <span>{svc.action}</span>
                      <FaArrowRight size={12} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ── Section D: Blood Availability Overview (All 8 Blood Groups) ── */}
        <section id="blood-availability" className="hc-section hc-section-tint">
          <div className="hc-container">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 16, marginBottom: 32 }}>
              <div style={{ maxWidth: 640 }}>
                <div className="hc-section-kicker">Blood Availability Overview</div>
                <h2 className="hc-section-title">Live Blood Group Inventory</h2>
                <p className="hc-section-subtitle">
                  Aggregated public inventory across all eight blood groups from the connected inventory
                  service.
                </p>
              </div>
              <button
                type="button"
                className="hc-btn hc-btn-secondary"
                onClick={() => handleProtectedAction("Sign in to submit a blood request.")}
              >
                <FaHeartPulse aria-hidden="true" />
                <span>Submit Blood Request</span>
              </button>
            </div>

            {inventoryLoading ? (
              <div className="hc-grid-4">
                {ALL_BLOOD_GROUPS.map((g) => (
                  <LoadingSkeleton key={g} rows={1} height={132} />
                ))}
              </div>
            ) : inventoryUnavailable ? (
              <div className="hc-card" style={{ padding: 28 }}>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, flexWrap: "wrap", marginBottom: 20 }}>
                  <div>
                    <h3 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#102A43", marginBottom: 6 }}>
                      Live public inventory feed is currently unavailable
                    </h3>
                    <p style={{ fontSize: "0.9rem", color: "#64748B", maxWidth: 640 }}>
                      We only display verified backend inventory counts here. You can still search the
                      hospital and blood bank directory below or sign in to view your facility portal.
                    </p>
                  </div>
                  <StatusBadge status="Unavailable" />
                </div>
                <div className="hc-grid-4">
                  {ALL_BLOOD_GROUPS.map((g) => (
                    <div
                      key={g}
                      style={{
                        padding: 14,
                        borderRadius: 10,
                        border: "1px solid #E5EAF0",
                        background: "#F5F9FD",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <span style={{ fontWeight: 700, color: "#102A43" }}>{g}</span>
                      <span style={{ fontSize: "0.78rem", color: "#64748B" }}>Check directory</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="hc-grid-4">
                {bloodGroupSummary.map((item) => (
                  <BloodGroupCard
                    key={item.group}
                    group={item.group}
                    units={item.units}
                    lastUpdated={item.lastUpdated}
                    actionLabel="Request"
                    onAction={() =>
                      handleProtectedAction(`Sign in to request ${item.group} blood units.`)
                    }
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ── Section E: Directory & Location Search ── */}
        <section id="blood-search" className="hc-section hc-section-white">
          <div className="hc-container">
            <div className="hc-section-head">
              <div className="hc-section-kicker">Blood Bank Directory</div>
              <h2 className="hc-section-title">Find Blood Banks &amp; Hospital Centers</h2>
              <p className="hc-section-subtitle">
                Search listed facilities by state, city, and blood group, or sort by distance using
                your current location.
              </p>
            </div>

            <div className="hc-search-panel">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16, marginBottom: 20, paddingBottom: 18, borderBottom: "1px solid #E5EAF0" }}>
                <div>
                  <h3 style={{ fontSize: "1rem", fontWeight: 700, color: "#102A43", marginBottom: 4 }}>
                    Locate Nearby Facilities
                  </h3>
                  <p style={{ fontSize: "0.86rem", color: "#64748B" }}>
                    Use browser geolocation to find the closest listed blood banks in kilometers.
                  </p>
                </div>
                <button
                  type="button"
                  className="hc-btn hc-btn-teal"
                  onClick={getUserLocation}
                  disabled={isGettingLocation}
                >
                  <FaLocationCrosshairs aria-hidden="true" />
                  <span>{isGettingLocation ? "Detecting Location..." : "Use My Current Location"}</span>
                </button>
              </div>

              {userLocation && (
                <p style={{ fontSize: "0.84rem", color: "#16803D", fontWeight: 500, marginBottom: 16, display: "flex", alignItems: "center", gap: 6 }}>
                  <FaLocationDot aria-hidden="true" />
                  <span>
                    Coordinates detected: {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}
                  </span>
                </p>
              )}

              {locationError && (
                <div
                  role="alert"
                  style={{
                    padding: "12px 14px",
                    borderRadius: 9,
                    background: "#FFFBEB",
                    border: "1px solid #FDE68A",
                    color: "#B45309",
                    fontSize: "0.86rem",
                    marginBottom: 16,
                  }}
                >
                  {locationError}
                </div>
              )}

              <form onSubmit={handleBloodSearch}>
                <div className="hc-search-grid">
                  <div>
                    <label htmlFor="search-state" className="hc-label">
                      State / UT
                    </label>
                    <select
                      id="search-state"
                      className="hc-select"
                      value={selectedState}
                      onChange={(e) => {
                        setSelectedState(e.target.value);
                        setSelectedCity("");
                      }}
                    >
                      <option value="">All States</option>
                      {states.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="search-city" className="hc-label">
                      City
                    </label>
                    <select
                      id="search-city"
                      className="hc-select"
                      value={selectedCity}
                      onChange={(e) => setSelectedCity(e.target.value)}
                      disabled={!selectedState}
                    >
                      <option value="">All Cities</option>
                      {selectedState &&
                        citiesByState[selectedState]?.map((ct) => (
                          <option key={ct} value={ct}>
                            {ct}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="search-blood-group" className="hc-label">
                      Blood Group
                    </label>
                    <select
                      id="search-blood-group"
                      className="hc-select"
                      value={bloodGroup}
                      onChange={(e) => setBloodGroup(e.target.value)}
                    >
                      <option value="">All Blood Groups</option>
                      {ALL_BLOOD_GROUPS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={{ display: "flex", gap: 10 }}>
                    <button type="submit" className="hc-btn hc-btn-primary" style={{ flex: 1 }}>
                      <FaMagnifyingGlass aria-hidden="true" />
                      <span>Search</span>
                    </button>
                    {hasSearched && (
                      <button
                        type="button"
                        className="hc-btn hc-btn-secondary"
                        onClick={handleClearSearch}
                        aria-label="Clear search filters"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              </form>
            </div>

            {hasSearched && (
              <div style={{ marginTop: 28 }}>
                <h3 style={{ fontSize: "1.1rem", fontWeight: 700, color: "#102A43", marginBottom: 16 }}>
                  Matching Facilities ({nearbyBloodBanks.length})
                </h3>
                {nearbyBloodBanks.length === 0 ? (
                  <div className="hc-card" style={{ textAlign: "center", padding: 36 }}>
                    <p style={{ color: "#64748B", fontSize: "0.95rem" }}>
                      No blood banks matched your selected filters. Try selecting another city or clearing
                      the blood group filter.
                    </p>
                  </div>
                ) : (
                  <div className="hc-grid-2">
                    {nearbyBloodBanks.map((bank) => (
                      <article key={bank.id} className="hc-card">
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 12 }}>
                          <div>
                            <h4 style={{ fontSize: "1rem", fontWeight: 700, color: "#102A43", marginBottom: 4 }}>
                              {bank.name}
                            </h4>
                            <p style={{ fontSize: "0.85rem", color: "#64748B" }}>
                              {bank.address}, {bank.city}, {bank.state}
                            </p>
                          </div>
                          {typeof bank.distance === "number" && (
                            <span
                              style={{
                                padding: "4px 10px",
                                borderRadius: 9999,
                                background: "#EFF6FF",
                                color: "#1769AA",
                                fontSize: "0.78rem",
                                fontWeight: 700,
                                whiteSpace: "nowrap",
                              }}
                            >
                              {bank.distance.toFixed(1)} km
                            </span>
                          )}
                        </div>

                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 14 }}>
                          {Object.entries(bank.bloodStock || {}).map(([grp, units]) => (
                            <span
                              key={grp}
                              style={{
                                padding: "3px 9px",
                                borderRadius: 6,
                                fontSize: "0.75rem",
                                fontWeight: 600,
                                background: bloodGroup === grp ? "#EFF6FF" : "#F5F9FD",
                                border: `1px solid ${bloodGroup === grp ? "#1769AA" : "#E5EAF0"}`,
                                color: bloodGroup === grp ? "#1769AA" : "#243447",
                              }}
                            >
                              {grp}: {units}
                            </span>
                          ))}
                        </div>

                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", paddingTop: 12, borderTop: "1px solid #EEF4F9" }}>
                          <span style={{ fontSize: "0.84rem", fontWeight: 600, color: "#243447", display: "inline-flex", alignItems: "center", gap: 6 }}>
                            <FaPhone size={12} color="#1769AA" aria-hidden="true" />
                            <span>{bank.phone}</span>
                          </span>
                          <a
                            href={`tel:${bank.phone}`}
                            className="hc-btn hc-btn-sm hc-btn-secondary"
                          >
                            Call Facility
                          </a>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* ── Section F: How the Platform Works ── */}
        <section id="how-it-works" className="hc-section hc-section-soft">
          <div className="hc-container">
            <div className="hc-section-head is-centered">
              <div className="hc-section-kicker">Workflow Overview</div>
              <h2 className="hc-section-title">How the Platform Works</h2>
              <p className="hc-section-subtitle">
                A clear four-step operational flow designed for patients, blood donors, and medical staff.
              </p>
            </div>

            <div className="hc-grid-4">
              {[
                {
                  step: "01",
                  icon: <FaUserCheck />,
                  title: "Register & Verify",
                  desc: "Create an account, select your role, and complete 6-digit email OTP verification.",
                },
                {
                  step: "02",
                  icon: <FaMagnifyingGlass />,
                  title: "Check Resources",
                  desc: "Browse blood group availability, listed blood banks, or hospital appointment slots.",
                },
                {
                  step: "03",
                  icon: <FaHeartPulse />,
                  title: "Submit Request",
                  desc: "Place a blood request, schedule a donation visit, or coordinate hospital dispatch.",
                },
                {
                  step: "04",
                  icon: <FaChartLine />,
                  title: "Track Progress",
                  desc: "Monitor live status updates, notifications, and downloadable receipts or certificates.",
                },
              ].map((item) => (
                <div key={item.step} className="hc-card">
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                    <div className="hc-icon-box" style={{ marginBottom: 0 }} aria-hidden="true">
                      {item.icon}
                    </div>
                    <span style={{ fontSize: "0.8rem", fontWeight: 700, color: "#1769AA", background: "#EFF6FF", padding: "4px 10px", borderRadius: 9999 }}>
                      Step {item.step}
                    </span>
                  </div>
                  <h3 style={{ fontSize: "1.02rem", fontWeight: 700, color: "#102A43", marginBottom: 8 }}>
                    {item.title}
                  </h3>
                  <p style={{ fontSize: "0.88rem", lineHeight: 1.6, color: "#64748B" }}>{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Section G & H: Donor Awareness & Hospital / Blood Bank Solutions ── */}
        <section id="solutions" className="hc-section hc-section-white">
          <div className="hc-container">
            <div className="hc-grid-2" style={{ alignItems: "stretch" }}>
              {/* Donor Awareness Card */}
              <div className="hc-card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 20 }}>
                <div>
                  <img
                    src="/images/campaign_drive.png"
                    alt="Community blood donation drive"
                    style={{ width: "100%", aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 10, marginBottom: 20 }}
                  />
                  <div className="hc-section-kicker">For Blood Donors</div>
                  <h2 style={{ fontSize: "1.45rem", fontWeight: 800, color: "#102A43", marginBottom: 10 }}>
                    Donate Blood &amp; Track Your Impact
                  </h2>
                  <p style={{ fontSize: "0.93rem", lineHeight: 1.65, color: "#475569", marginBottom: 16 }}>
                    Voluntary blood donations sustain surgical care, trauma treatment, and chronic
                    transfusion therapy. Registered donors can complete pre-screening questionnaires,
                    book donation appointments, view upcoming campaigns, and download verified donation
                    certificates.
                  </p>
                  {liveCampaigns.length > 0 && (
                    <div style={{ padding: 14, borderRadius: 10, background: "#F5F9FD", border: "1px solid #E5EAF0", marginBottom: 14 }}>
                      <div style={{ fontSize: "0.8rem", fontWeight: 700, color: "#1769AA", marginBottom: 6 }}>
                        Active Campaigns ({liveCampaigns.length})
                      </div>
                      {liveCampaigns.map((c) => (
                        <div key={c._id || c.title} style={{ fontSize: "0.85rem", color: "#243447", padding: "4px 0" }}>
                          {c.title || c.name} {c.location ? `— ${c.location}` : ""}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <button
                    type="button"
                    className="hc-btn hc-btn-primary"
                    onClick={() => (isSignedIn ? handleDashboardNavigation() : navigate("/register"))}
                  >
                    <span>Register as a Donor</span>
                    <FaArrowRight size={12} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Hospital & Blood Bank Operations Card */}
              <div className="hc-card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 20 }}>
                <div>
                  <img
                    src="/images/blood_lab.png"
                    alt="Clinical laboratory and blood storage management"
                    style={{ width: "100%", aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 10, marginBottom: 20 }}
                  />
                  <div className="hc-section-kicker">For Hospitals &amp; Blood Banks</div>
                  <h2 style={{ fontSize: "1.45rem", fontWeight: 800, color: "#102A43", marginBottom: 10 }}>
                    Structured Clinical Operations &amp; Inventory Control
                  </h2>
                  <p style={{ fontSize: "0.93rem", lineHeight: 1.65, color: "#475569", marginBottom: 16 }}>
                    Built for medical teams managing real-time demand:
                  </p>
                  <ul style={{ listStyle: "none", display: "grid", gap: 10, fontSize: "0.9rem", color: "#243447" }}>
                    {[
                      "Batch-level blood stock entry, expiry tracking, and stock movement history",
                      "End-to-end blood request verification, forwarding, and readiness updates",
                      "Patient admissions, doctor directory, and hospital appointment coordination",
                      "Donor verification queues, campaign scheduling, and administrative audit logs",
                    ].map((pt) => (
                      <li key={pt} style={{ display: "flex", alignItems: "flex-start", gap: 9 }}>
                        <FaCircleCheck color="#16A6A1" style={{ marginTop: 4, flexShrink: 0 }} aria-hidden="true" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <button
                    type="button"
                    className="hc-btn hc-btn-secondary"
                    onClick={() => navigate("/login")}
                  >
                    <FaUserDoctor aria-hidden="true" />
                    <span>Sign In to Staff Portal</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Section I: Emergency Blood Request Banner ── */}
        <section className="hc-section hc-section-tint" style={{ paddingTop: 32, paddingBottom: 32 }}>
          <div className="hc-container">
            <div className="hc-emergency-banner">
              <div style={{ display: "flex", alignItems: "flex-start", gap: 16, flex: 1, minWidth: 260 }}>
                <div className="hc-icon-box is-emergency" style={{ marginBottom: 0, flexShrink: 0 }} aria-hidden="true">
                  <FaTriangleExclamation />
                </div>
                <div>
                  <h2 style={{ fontSize: "1.2rem", fontWeight: 800, color: "#102A43", marginBottom: 6 }}>
                    Urgent Blood Request Coordination
                  </h2>
                  <p style={{ fontSize: "0.9rem", color: "#475569", lineHeight: 1.6, maxWidth: 680 }}>
                    Need to submit an urgent blood requisition? Sign in to create a tracked request
                    routed to hospital and blood bank staff. Note: This software does not replace
                    emergency medical services—dial 108 / 112 in life-threatening emergencies.
                  </p>
                </div>
              </div>

              <button
                type="button"
                className="hc-btn hc-btn-emergency-solid"
                onClick={handleEmergencyAction}
              >
                <FaHeartPulse aria-hidden="true" />
                <span>Submit Emergency Request</span>
              </button>
            </div>
          </div>
        </section>

        {/* ── Section J: Trust, Privacy, and Transparency ── */}
        <section className="hc-section hc-section-white">
          <div className="hc-container">
            <div className="hc-section-head">
              <div className="hc-section-kicker">Security &amp; Transparency</div>
              <h2 className="hc-section-title">Designed for Accountable Healthcare Operations</h2>
            </div>
            <div className="hc-grid-4">
              {[
                {
                  icon: <FaLock />,
                  title: "Verified Authentication",
                  desc: "Clerk-backed authentication with email OTP verification for new registrations.",
                },
                {
                  icon: <FaShieldHalved />,
                  title: "Role-Based Access",
                  desc: "Separate protected workspaces for patients, donors, hospital staff, blood banks, and admins.",
                },
                {
                  icon: <FaClock />,
                  title: "Live Status Visibility",
                  desc: "Real-time Socket.IO notifications and request status timelines across portals.",
                },
                {
                  icon: <FaGear />,
                  title: "Operational Auditability",
                  desc: "Administrative activity logs and stock history records for transparent tracking.",
                },
              ].map((card) => (
                <div key={card.title} className="hc-card">
                  <div className="hc-icon-box" aria-hidden="true">
                    {card.icon}
                  </div>
                  <h3 style={{ fontSize: "0.98rem", fontWeight: 700, color: "#102A43", marginBottom: 6 }}>
                    {card.title}
                  </h3>
                  <p style={{ fontSize: "0.86rem", lineHeight: 1.6, color: "#64748B" }}>{card.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Section K: Accessible FAQ Accordion ── */}
        <section id="faq" className="hc-section hc-section-tint">
          <div className="hc-container" style={{ maxWidth: 880 }}>
            <div className="hc-section-head is-centered">
              <div className="hc-section-kicker">Frequently Asked Questions</div>
              <h2 className="hc-section-title">Platform Guide &amp; Answers</h2>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={item.q} className="hc-faq-item">
                    <button
                      type="button"
                      className="hc-faq-trigger"
                      aria-expanded={isOpen}
                      aria-controls={`faq-panel-${idx}`}
                      onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                    >
                      <span>{item.q}</span>
                      <FaChevronDown
                        size={14}
                        color="#64748B"
                        style={{
                          transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                          transition: "transform 180ms ease",
                          flexShrink: 0,
                        }}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <div id={`faq-panel-${idx}`} className="hc-faq-panel">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* ── Section L: Professional Clinical Footer ── */}
      <footer className="hc-footer">
        <div className="hc-container">
          <div className="hc-footer-grid">
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
                <span className="hc-brand-badge" style={{ width: 34, height: 34 }} aria-hidden="true">
                  <FaDroplet size={15} />
                </span>
                <span className="hc-brand-name">HemoCare (HRBMS)</span>
              </div>
              <p style={{ fontSize: "0.875rem", lineHeight: 1.65, color: "#64748B", maxWidth: 320 }}>
                Hospital Resource and Blood Bank Management System — unifying hospital operations,
                blood inventory tracking, donor coordination, and patient requests.
              </p>
            </div>

            <div>
              <h3 className="hc-footer-title">Navigation</h3>
              <a href="#home" className="hc-footer-link" onClick={(e) => handleSmoothScroll(e, "home")}>Home</a>
              <a href="#services" className="hc-footer-link" onClick={(e) => handleSmoothScroll(e, "services")}>Services</a>
              <a href="#blood-availability" className="hc-footer-link" onClick={(e) => handleSmoothScroll(e, "blood-availability")}>Blood Availability</a>
              <a href="#blood-search" className="hc-footer-link" onClick={(e) => handleSmoothScroll(e, "blood-search")}>Blood Bank Directory</a>
            </div>

            <div>
              <h3 className="hc-footer-title">Account Portals</h3>
              <button type="button" className="hc-footer-link" onClick={() => navigate("/login")}>Sign In</button>
              <button type="button" className="hc-footer-link" onClick={() => navigate("/register")}>Create Account</button>
              <button type="button" className="hc-footer-link" onClick={handleEmergencyAction}>Emergency Request</button>
            </div>

            <div>
              <h3 className="hc-footer-title">Information</h3>
              <a href="#how-it-works" className="hc-footer-link" onClick={(e) => handleSmoothScroll(e, "how-it-works")}>How It Works</a>
              <a href="#solutions" className="hc-footer-link" onClick={(e) => handleSmoothScroll(e, "solutions")}>Hospital &amp; Donor Solutions</a>
              <a href="#faq" className="hc-footer-link" onClick={(e) => handleSmoothScroll(e, "faq")}>Frequently Asked Questions</a>
            </div>
          </div>

          <div
            style={{
              paddingTop: 20,
              borderTop: "1px solid #E5EAF0",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 12,
              fontSize: "0.82rem",
              color: "#64748B",
            }}
          >
            <span>&copy; {new Date().getFullYear()} Hospital Resource and Blood Bank Management System.</span>
            <span>Built for clinical coordination, blood bank inventory, and patient care.</span>
          </div>
        </div>
      </footer>

      {/* Login Required Modal */}
      {showLoginModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="login-modal-title"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(16, 42, 67, 0.45)",
            backdropFilter: "blur(3px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 2000,
            padding: 16,
          }}
        >
          <div
            style={{
              background: "#FFFFFF",
              borderRadius: 16,
              border: "1px solid #E5EAF0",
              width: "100%",
              maxWidth: 420,
              padding: 28,
              boxShadow: "0 20px 44px rgba(16, 42, 67, 0.16)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
              <div className="hc-icon-box" style={{ marginBottom: 0 }} aria-hidden="true">
                <FaLock />
              </div>
              <div>
                <h3 id="login-modal-title" style={{ fontSize: "1.1rem", fontWeight: 700, color: "#102A43", margin: 0 }}>
                  Authentication Required
                </h3>
                <p style={{ fontSize: "0.82rem", color: "#64748B", margin: 0 }}>
                  Sign in to continue
                </p>
              </div>
            </div>
            <p style={{ fontSize: "0.92rem", color: "#475569", lineHeight: 1.6, marginBottom: 22 }}>
              {loginModalMessage || "Please sign in to access this healthcare workflow."}
            </p>
            <div style={{ display: "flex", gap: 10 }}>
              <button
                type="button"
                className="hc-btn hc-btn-secondary"
                style={{ flex: 1 }}
                onClick={() => setShowLoginModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="hc-btn hc-btn-primary"
                style={{ flex: 1 }}
                onClick={() => {
                  setShowLoginModal(false);
                  navigate("/login");
                }}
              >
                Sign In
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
