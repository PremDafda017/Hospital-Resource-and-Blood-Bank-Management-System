import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import React, { Suspense, lazy, useEffect } from "react";
import { useAuth, useUser } from "@clerk/clerk-react";
import { roleToDashboardPath } from "./utils/authUtils";
import { setAuthTokenProvider } from "./utils/apiConfig";
import { I18nProvider } from "./contexts/I18nContext";
import { BloodBankProvider } from "./contexts/BloodBankContext";
import { NotificationProvider } from "./contexts/NotificationContext";
import NotificationPopup from "./components/NotificationPopup";
import RequirePatientProfile from "./components/RequirePatientProfile";

import HomePage from "./pages/Home/HomePage";
import Login from "./pages/Home/Login";
import Register from "./pages/Home/Register";
import VerifyOTP from "./pages/Home/VerifyOTP";

// Patient Pages (lazy-loaded)
const PatientDashboard = lazy(() => import("./pages/Patient/PatientDashboard"));
const PatientBloodRequests = lazy(() => import("./pages/Patient/PatientBloodRequests"));
const PatientReports = lazy(() => import("./pages/Patient/PatientReports"));
const PatientAppointments = lazy(() => import("./pages/Patient/PatientAppointments"));
const AppointmentHome = lazy(() => import("./pages/Patient/AppointmentHome"));
const BookAppointment = lazy(() => import("./pages/Patient/BookAppointment"));
const MyAppointments = lazy(() => import("./pages/Patient/MyAppointments"));
const PatientBloodBanks = lazy(() => import("./pages/Patient/PatientBloodBanks"));
const PatientNotifications = lazy(() => import("./pages/Patient/PatientNotifications"));
const PatientProfile = lazy(() => import("./pages/Patient/PatientProfile"));
const CompleteProfile = lazy(() => import("./pages/Patient/CompleteProfile"));
const AppointmentWizard = lazy(() => import("./components/appointment/AppointmentWizard"));

// Donor Pages (lazy-loaded)
const DonorDashboard = lazy(() => import("./pages/Donor/DonorDashboard"));
const DonorProfile = lazy(() => import("./pages/Donor/DonorProfile"));
const DonorAppointmentManagement = lazy(() => import("./pages/Donor/AppointmentManagement"));
const DonorNotifications = lazy(() => import("./pages/Donor/Notifications"));

// Hospital Staff Pages (lazy-loaded)
const HospitalDashboard = lazy(() => import("./pages/HospitalStaff/HospitalDashboard"));
const HospitalPatients = lazy(() => import("./pages/HospitalStaff/HospitalPatients"));
const HospitalPatientDetails = lazy(() => import("./pages/HospitalStaff/HospitalPatientDetails"));
const HospitalDoctors = lazy(() => import("./pages/HospitalStaff/HospitalDoctors"));
const HospitalAppointments = lazy(() => import("./pages/HospitalStaff/HospitalAppointments"));
const HospitalBloodRequests = lazy(() => import("./pages/HospitalStaff/HospitalBloodRequests"));
const HospitalBloodInventory = lazy(() => import("./pages/HospitalStaff/HospitalBloodInventory"));
const HospitalReports = lazy(() => import("./pages/HospitalStaff/HospitalReports"));
const HospitalNotifications = lazy(() => import("./pages/HospitalStaff/HospitalNotifications"));

// Blood Bank Staff Pages (lazy-loaded)
const BloodBankDashboard = lazy(() => import("./pages/BloodBankStaff/BloodBankDashboard"));
const BloodBankInventory = lazy(() => import("./pages/BloodBankStaff/BloodBankInventory"));
const BloodBankAddStock = lazy(() => import("./pages/BloodBankStaff/BloodBankAddStock"));
const BloodBankStockHistory = lazy(() => import("./pages/BloodBankStaff/BloodBankStockHistory"));
const BloodBankRequests = lazy(() => import("./pages/BloodBankStaff/BloodBankRequests"));
const DonationRequests = lazy(() => import("./pages/BloodBankStaff/DonationRequests"));
const CampaignManagement = lazy(() => import("./pages/BloodBankStaff/CampaignManagement"));
const AppointmentManagement = lazy(() => import("./pages/BloodBankStaff/AppointmentManagement"));
const BloodBankDonors = lazy(() => import("./pages/BloodBankStaff/BloodBankDonors"));
const BloodBankDetails = lazy(() => import("./pages/BloodBankStaff/BloodBankDetails"));
const BloodBankReports = lazy(() => import("./pages/BloodBankStaff/BloodBankReports"));
const BloodBankNotifications = lazy(() => import("./pages/BloodBankStaff/BloodBankNotifications"));
const BloodBankProfile = lazy(() => import("./pages/BloodBankStaff/BloodBankProfile"));

// Admin Pages (lazy-loaded)
const AdminDashboard = lazy(() => import("./pages/Admin/Dashboard"));

// HemoCare 2.0 Enterprise Modules (lazy-loaded)
const MessagingHub = lazy(() => import("./pages/Messaging/MessagingHub"));
const HospitalOperations = lazy(() => import("./pages/HospitalStaff/HospitalOperations"));
const HospitalResources = lazy(() => import("./pages/HospitalStaff/HospitalResources"));
const BloodUnitManager = lazy(() => import("./pages/BloodBankStaff/BloodUnitManager"));
const LabManagement = lazy(() => import("./pages/Lab/LabManagement"));
const EmergencyCommandCenter = lazy(() => import("./pages/Emergency/EmergencyCommandCenter"));
const ClinicalAnalytics = lazy(() => import("./pages/Analytics/ClinicalAnalytics"));
const SupportCenter = lazy(() => import("./pages/Support/SupportCenter"));
const VerificationPortal = lazy(() => import("./pages/Public/VerificationPortal"));

// Modern Clinical Global Loader
const GlobalLoader = () => (
  <div
    role="status"
    aria-live="polite"
    style={{
      display: "flex",
      flexDirection: "column",
      justifyContent: "center",
      alignItems: "center",
      minHeight: "100vh",
      backgroundColor: "#F5F9FD",
      color: "#102A43",
      fontFamily: "'Inter', 'Plus Jakarta Sans', system-ui, sans-serif"
    }}
  >
    <div style={{
      position: "relative",
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      marginBottom: "20px"
    }}>
      <div style={{
        position: "absolute",
        width: "68px",
        height: "68px",
        borderRadius: "50%",
        border: "3px solid #1769AA",
        opacity: 0.2,
        animation: "pulseRing 1.8s cubic-bezier(0.215, 0.610, 0.355, 1) infinite"
      }} />
      <div style={{
        width: "44px",
        height: "44px",
        borderRadius: "50%",
        border: "3px solid #E5EAF0",
        borderTopColor: "#1769AA",
        borderRightColor: "#16A6A1",
        animation: "spin 0.9s linear infinite"
      }} />
      <div style={{
        position: "absolute",
        width: "12px",
        height: "12px",
        borderRadius: "50%",
        backgroundColor: "#1769AA"
      }} />
    </div>

    <h3 style={{
      fontSize: "14px",
      fontWeight: 700,
      letterSpacing: "0.06em",
      textTransform: "uppercase",
      color: "#102A43",
      margin: "0 0 6px 0"
    }}>
      HemoCare Clinical Platform
    </h3>
    <p style={{
      fontSize: "13px",
      color: "#64748B",
      margin: 0
    }}>
      Loading workspace...
    </p>

    <style>{`
      @keyframes pulseRing {
        0% { transform: scale(0.7); opacity: 0.65; }
        100% { transform: scale(1.25); opacity: 0; }
      }
      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
    `}</style>
  </div>
);

// Protected Route Component (Enforces authentication AND role-based authorization)
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { isSignedIn, isLoaded } = useAuth();
  const { user } = useUser();

  // Allow access if Clerk is still loading — don't flash-redirect
  if (!isLoaded) {
    return <GlobalLoader />;
  }

  const storedRole = (localStorage.getItem("userRole") || "").toLowerCase().trim();
  const clerkRole = (user?.unsafeMetadata?.role || user?.publicMetadata?.role || "").toLowerCase().trim();
  const activeRole = clerkRole || storedRole;

  if (!isSignedIn) {
    return <Navigate to="/login" replace />;
  }

  // Enforce role-based access control
  if (allowedRoles && allowedRoles.length > 0) {
    const isAdmin = ["administrator", "super_admin", "superadmin", "admin"].includes(activeRole);
    if (!isAdmin) {
      const normalizedSet = new Set(allowedRoles.map((r) => r.toLowerCase().trim()));
      if (normalizedSet.has("hospital_staff")) {
        ["hospital_admin", "doctor", "nurse", "receptionist"].forEach((r) => normalizedSet.add(r));
      }
      if (normalizedSet.has("blood_bank_staff")) {
        normalizedSet.add("blood_bank_admin");
      }
      if (normalizedSet.has("donor")) {
        normalizedSet.add("blood_donor");
      }
      if (!normalizedSet.has(activeRole)) {
        console.warn(`[HRBMS Auth] Access denied for role "${activeRole}" to route restricted to:`, allowedRoles);
        return <Navigate to={roleToDashboardPath(activeRole || "patient")} replace />;
      }
    }
  }

  return children;
};

function ClerkTokenBridge() {
  const { getToken } = useAuth();
  useEffect(() => {
    setAuthTokenProvider(() => getToken());
  }, [getToken]);
  return null;
}

function App() {
  return (
    <I18nProvider>
    <BloodBankProvider>
      <NotificationProvider>
        <ClerkTokenBridge />
        <Router>
          <NotificationPopup />
          <Suspense fallback={<GlobalLoader />}>
          <Routes>
        {/* Default Route - Home Page (Public) */}
        <Route path="/" element={<HomePage />} />

        {/* Login Page (Public) */}
        <Route path="/login" element={<Login />} />
        <Route path="/sign-in" element={<Login />} />

        {/* Public QR & Certificate Verification */}
        <Route path="/verify/:type/:code" element={<VerificationPortal />} />
        <Route path="/verify/:type" element={<VerificationPortal />} />
        <Route path="/verify" element={<VerificationPortal />} />

        {/* Register Page (Public) */}
        <Route path="/register" element={<Register />} />

        {/* Verify OTP Page (Public) */}
        <Route path="/verify-otp" element={<VerifyOTP />} />

        {/* Dashboard redirect (Admin was removed, redirect to home) */}
        <Route path="/dashboard" element={<Navigate to="/" replace />} />

        {/* Route Aliases for Uniform Role Navigation */}
        <Route path="/patient/dashboard" element={<Navigate to="/patient-dashboard" replace />} />
        <Route path="/donor/dashboard" element={<Navigate to="/donor-dashboard" replace />} />
        <Route path="/hospital/dashboard" element={<Navigate to="/hospital-dashboard" replace />} />
        <Route path="/bloodbank/dashboard" element={<Navigate to="/bloodbank-dashboard" replace />} />
        <Route path="/admin/dashboard" element={<Navigate to="/admin-dashboard" replace />} />

        {/* Mandatory Patient Profile Completion (auth required, exempt from gate) */}
        <Route
          path="/complete-profile"
          element={
            <ProtectedRoute allowedRoles={["patient"]}>
              <CompleteProfile />
            </ProtectedRoute>
          }
        />

        {/* Patient Dashboard */}
        <Route
          path="/patient-dashboard"
          element={
            <ProtectedRoute allowedRoles={["patient"]}>
              <RequirePatientProfile>
                <PatientDashboard />
              </RequirePatientProfile>
            </ProtectedRoute>
          }
        />

        {/* Patient Pages */}
        <Route
          path="/blood-requests"
          element={
            <ProtectedRoute allowedRoles={["patient"]}>
              <RequirePatientProfile>
                <PatientBloodRequests />
              </RequirePatientProfile>
            </ProtectedRoute>
          }
        />
        <Route
          path="/my-reports"
          element={
            <ProtectedRoute allowedRoles={["patient"]}>
              <RequirePatientProfile>
                <PatientReports />
              </RequirePatientProfile>
            </ProtectedRoute>
          }
        />
        <Route
          path="/my-appointments"
          element={
            <ProtectedRoute allowedRoles={["patient"]}>
              <RequirePatientProfile>
                <MyAppointments />
              </RequirePatientProfile>
            </ProtectedRoute>
          }
        />
        <Route
          path="/appointments"
          element={
            <ProtectedRoute allowedRoles={["patient"]}>
              <RequirePatientProfile>
                <AppointmentHome />
              </RequirePatientProfile>
            </ProtectedRoute>
          }
        />
        <Route
          path="/book-appointment"
          element={
            <ProtectedRoute allowedRoles={["patient"]}>
              <RequirePatientProfile>
                <BookAppointment />
              </RequirePatientProfile>
            </ProtectedRoute>
          }
        />
        <Route
          path="/book-appointment-wizard"
          element={
            <ProtectedRoute allowedRoles={["patient"]}>
              <RequirePatientProfile>
                <AppointmentWizard />
              </RequirePatientProfile>
            </ProtectedRoute>
          }
        />
        <Route
          path="/nearby-blood-banks"
          element={
            <ProtectedRoute allowedRoles={["patient"]}>
              <RequirePatientProfile>
                <PatientBloodBanks />
              </RequirePatientProfile>
            </ProtectedRoute>
          }
        />
        <Route
          path="/notifications"
          element={
            <ProtectedRoute allowedRoles={["patient"]}>
              <RequirePatientProfile>
                <PatientNotifications />
              </RequirePatientProfile>
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute allowedRoles={["patient"]}>
              <RequirePatientProfile>
                <PatientProfile />
              </RequirePatientProfile>
            </ProtectedRoute>
          }
        />

        {/* Donor Dashboard */}
        <Route
          path="/donor-dashboard"
          element={
            <ProtectedRoute allowedRoles={["donor"]}>
              <DonorDashboard />
            </ProtectedRoute>
          }
        />

        {/* Donor Pages */}
        <Route
          path="/donor-profile"
          element={
            <ProtectedRoute allowedRoles={["donor"]}>
              <DonorProfile />
            </ProtectedRoute>
          }
        />
        <Route
          path="/donor/appointments"
          element={
            <ProtectedRoute allowedRoles={["donor"]}>
              <DonorAppointmentManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/donor-notifications"
          element={
            <ProtectedRoute allowedRoles={["donor"]}>
              <DonorNotifications />
            </ProtectedRoute>
          }
        />

        {/* Hospital Staff Dashboard */}
        <Route
          path="/hospital-dashboard"
          element={
            <ProtectedRoute allowedRoles={["hospital_staff", "hospital", "doctor"]}>
              <HospitalDashboard />
            </ProtectedRoute>
          }
        />

        {/* Hospital Staff Pages */}
        <Route
          path="/hospital-patients"
          element={
            <ProtectedRoute allowedRoles={["hospital_staff", "hospital", "doctor"]}>
              <HospitalPatients />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hospital-patient-details/:patientId"
          element={
            <ProtectedRoute allowedRoles={["hospital_staff", "hospital", "doctor"]}>
              <HospitalPatientDetails />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hospital-doctors"
          element={
            <ProtectedRoute allowedRoles={["hospital_staff", "hospital", "doctor"]}>
              <HospitalDoctors />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hospital-appointments"
          element={
            <ProtectedRoute allowedRoles={["hospital_staff", "hospital", "doctor"]}>
              <HospitalAppointments />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hospital-blood-requests"
          element={
            <ProtectedRoute allowedRoles={["hospital_staff", "hospital", "doctor"]}>
              <HospitalBloodRequests />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hospital-blood-inventory"
          element={
            <ProtectedRoute allowedRoles={["hospital_staff", "hospital", "doctor"]}>
              <HospitalBloodInventory />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hospital-reports"
          element={
            <ProtectedRoute allowedRoles={["hospital_staff", "hospital", "doctor"]}>
              <HospitalReports />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hospital-notifications"
          element={
            <ProtectedRoute allowedRoles={["hospital_staff", "hospital", "doctor"]}>
              <HospitalNotifications />
            </ProtectedRoute>
          }
        />

        {/* Blood Bank Staff Routes */}
        <Route
          path="/bloodbank-dashboard"
          element={
            <ProtectedRoute allowedRoles={["blood_bank_staff", "blood_bank", "bloodbank"]}>
              <BloodBankDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/bloodbank-inventory"
          element={
            <ProtectedRoute allowedRoles={["blood_bank_staff", "blood_bank", "bloodbank"]}>
              <BloodBankInventory />
            </ProtectedRoute>
          }
        />
        <Route
          path="/bloodbank-add-stock"
          element={
            <ProtectedRoute allowedRoles={["blood_bank_staff", "blood_bank", "bloodbank"]}>
              <BloodBankAddStock />
            </ProtectedRoute>
          }
        />
        <Route
          path="/bloodbank-stock-history"
          element={
            <ProtectedRoute allowedRoles={["blood_bank_staff", "blood_bank", "bloodbank"]}>
              <BloodBankStockHistory />
            </ProtectedRoute>
          }
        />
        <Route
          path="/bloodbank-requests"
          element={
            <ProtectedRoute allowedRoles={["blood_bank_staff", "blood_bank", "bloodbank"]}>
              <BloodBankRequests />
            </ProtectedRoute>
          }
        />
        <Route
          path="/donation-requests"
          element={
            <ProtectedRoute allowedRoles={["blood_bank_staff", "blood_bank", "bloodbank"]}>
              <DonationRequests />
            </ProtectedRoute>
          }
        />
        <Route
          path="/campaign-management"
          element={
            <ProtectedRoute allowedRoles={["blood_bank_staff", "blood_bank", "bloodbank"]}>
              <CampaignManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/appointment-management"
          element={
            <ProtectedRoute allowedRoles={["blood_bank_staff", "blood_bank", "bloodbank"]}>
              <AppointmentManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/bloodbank-donors"
          element={
            <ProtectedRoute allowedRoles={["blood_bank_staff", "blood_bank", "bloodbank"]}>
              <BloodBankDonors />
            </ProtectedRoute>
          }
        />
        <Route
          path="/bloodbank-details"
          element={
            <ProtectedRoute allowedRoles={["blood_bank_staff", "blood_bank", "bloodbank"]}>
              <BloodBankDetails />
            </ProtectedRoute>
          }
        />
        <Route
          path="/bloodbank-reports"
          element={
            <ProtectedRoute allowedRoles={["blood_bank_staff", "blood_bank", "bloodbank"]}>
              <BloodBankReports />
            </ProtectedRoute>
          }
        />
        <Route
          path="/bloodbank-notifications"
          element={
            <ProtectedRoute allowedRoles={["blood_bank_staff", "blood_bank", "bloodbank"]}>
              <BloodBankNotifications />
            </ProtectedRoute>
          }
        />

        {/* Admin Dashboard */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={["administrator", "admin", "super_admin"]}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/*"
          element={
            <ProtectedRoute allowedRoles={["administrator", "admin", "super_admin"]}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin-dashboard"
          element={
            <ProtectedRoute allowedRoles={["administrator", "admin", "super_admin"]}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/bloodbank-profile"
          element={
            <ProtectedRoute allowedRoles={["blood_bank_staff", "blood_bank", "bloodbank"]}>
              <BloodBankProfile />
            </ProtectedRoute>
          }
        />

        {/* HemoCare 2.0 Enterprise Routes */}
        <Route
          path="/messages"
          element={
            <ProtectedRoute>
              <MessagingHub />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hospital-operations"
          element={
            <ProtectedRoute allowedRoles={["hospital_staff", "hospital_admin", "hospital", "doctor", "nurse", "receptionist"]}>
              <HospitalOperations />
            </ProtectedRoute>
          }
        />
        <Route
          path="/hospital-resources"
          element={
            <ProtectedRoute allowedRoles={["hospital_staff", "hospital_admin", "hospital", "doctor", "nurse", "receptionist"]}>
              <HospitalResources />
            </ProtectedRoute>
          }
        />
        <Route
          path="/bloodbank-units"
          element={
            <ProtectedRoute allowedRoles={["blood_bank_staff", "blood_bank_admin", "blood_bank", "bloodbank", "lab_technician", "hospital_admin", "hospital_staff"]}>
              <BloodUnitManager />
            </ProtectedRoute>
          }
        />
        <Route
          path="/lab-management"
          element={
            <ProtectedRoute allowedRoles={["lab_technician", "blood_bank_staff", "blood_bank_admin", "hospital_staff", "hospital_admin", "doctor"]}>
              <LabManagement />
            </ProtectedRoute>
          }
        />
        <Route
          path="/lab/dashboard"
          element={<Navigate to="/lab-management" replace />}
        />
        <Route
          path="/emergency-command"
          element={
            <ProtectedRoute>
              <EmergencyCommandCenter />
            </ProtectedRoute>
          }
        />
        <Route
          path="/analytics"
          element={
            <ProtectedRoute>
              <ClinicalAnalytics />
            </ProtectedRoute>
          }
        />
        <Route
          path="/support"
          element={
            <ProtectedRoute>
              <SupportCenter />
            </ProtectedRoute>
          }
        />

      </Routes>
          </Suspense>
    </Router>
    </NotificationProvider>
    </BloodBankProvider>
    </I18nProvider>
  );
}

export default App;