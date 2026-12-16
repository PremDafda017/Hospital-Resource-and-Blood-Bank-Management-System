import React from "react";
import { useNavigate } from "react-router-dom";
import PatientAppointmentDashboard from "../../components/patient/PatientAppointmentDashboard";
import PatientLayout from "./PatientLayout";
import { FaPlus } from "react-icons/fa6";

function PatientAppointments() {
  const navigate = useNavigate();

  return (
    <PatientLayout
      active="my-appointments"
      title="My Appointments"
      subtitle="Manage your medical appointments"
      headerActions={
        <button
          className="pt-btn-primary"
          onClick={() => navigate("/book-appointment-wizard")}
        >
          <FaPlus />
          <span>Book with Payment</span>
        </button>
      }
    >
      <PatientAppointmentDashboard />
    </PatientLayout>
  );
}

export default PatientAppointments;

