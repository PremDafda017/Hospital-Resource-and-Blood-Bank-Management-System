/**
 * HemoCare 2.0 Hospital Resource Concurrency & Scheduling Service
 *
 * Ensures atomic bed admission/transfer/discharge, equipment allocation,
 * ambulance dispatch, and double-booking prevention for doctor appointments.
 */

const { Bed, MedicalEquipment, Ambulance } = require("../models/HospitalOperations");

/**
 * Atomically admits a patient into an Available or Reserved bed.
 */
async function admitPatientToBedAtomic({
  bedId,
  patientId,
  patientName,
  doctorId = "",
  doctorName = "",
  performedBy = "Hospital Staff",
  notes = "",
}) {
  const updatedBed = await Bed.findOneAndUpdate(
    {
      _id: bedId,
      status: { $in: ["Available", "Reserved"] },
      $or: [{ status: "Available" }, { currentPatientId: patientId }],
    },
    {
      $set: {
        status: "Occupied",
        currentPatientId: patientId,
        currentPatientName: patientName,
        assignedDoctorId: doctorId,
        assignedDoctorName: doctorName,
        admittedAt: new Date(),
      },
      $push: {
        allocationHistory: {
          action: "Admitted",
          patientId,
          patientName,
          performedBy,
          notes,
          timestamp: new Date(),
        },
      },
    },
    { new: true }
  );

  if (!updatedBed) {
    return { success: false, message: "Bed is already occupied or under maintenance." };
  }
  return { success: true, bed: updatedBed };
}

/**
 * Atomically discharges a patient and marks the bed Available.
 */
async function dischargePatientFromBedAtomic({ bedId, performedBy = "Hospital Staff", notes = "" }) {
  const existing = await Bed.findById(bedId).lean();
  if (!existing) {
    return { success: false, message: "Bed not found." };
  }
  const updatedBed = await Bed.findOneAndUpdate(
    { _id: bedId, status: { $in: ["Occupied", "Reserved"] } },
    {
      $set: {
        status: "Available",
        currentPatientId: "",
        currentPatientName: "",
        assignedDoctorId: "",
        assignedDoctorName: "",
        admittedAt: null,
      },
      $push: {
        allocationHistory: {
          action: "Discharged",
          patientId: existing.currentPatientId || "",
          patientName: existing.currentPatientName || "",
          performedBy,
          notes,
          timestamp: new Date(),
        },
      },
    },
    { new: true }
  );
  if (!updatedBed) {
    return { success: false, message: "Bed is not currently occupied." };
  }
  return { success: true, bed: updatedBed };
}

/**
 * Atomically transfers a patient from one occupied bed to an available target bed.
 */
async function transferPatientBedAtomic({ fromBedId, toBedId, performedBy = "Hospital Staff", notes = "" }) {
  const fromBed = await Bed.findOne({ _id: fromBedId, status: "Occupied" }).lean();
  if (!fromBed) {
    return { success: false, message: "Source bed is not currently occupied." };
  }

  const admitResult = await admitPatientToBedAtomic({
    bedId: toBedId,
    patientId: fromBed.currentPatientId,
    patientName: fromBed.currentPatientName,
    doctorId: fromBed.assignedDoctorId,
    doctorName: fromBed.assignedDoctorName,
    performedBy,
    notes: `Transferred from bed ${fromBed.bedNumber}. ${notes}`.trim(),
  });

  if (!admitResult.success) return admitResult;

  await Bed.findByIdAndUpdate(fromBedId, {
    $set: {
      status: "Available",
      currentPatientId: "",
      currentPatientName: "",
      assignedDoctorId: "",
      assignedDoctorName: "",
      admittedAt: null,
    },
    $push: {
      allocationHistory: {
        action: "Transferred",
        patientId: fromBed.currentPatientId,
        patientName: fromBed.currentPatientName,
        performedBy,
        notes: `Transferred out to bed ${admitResult.bed.bedNumber}`,
        timestamp: new Date(),
      },
    },
  });

  return { success: true, toBed: admitResult.bed };
}

/**
 * Atomically allocates Available equipment to a ward/patient.
 */
async function allocateEquipmentAtomic({ equipmentId, ward, patientId = "", performedBy = "Staff" }) {
  const eq = await MedicalEquipment.findOneAndUpdate(
    { _id: equipmentId, status: "Available" },
    {
      $set: {
        status: "Allocated",
        allocatedToWard: ward || "",
        allocatedToPatientId: patientId || "",
      },
      $push: {
        history: {
          action: "Allocated",
          details: `Allocated to ${ward || "ward"}${patientId ? ` (Patient ${patientId})` : ""}`,
          performedBy,
          timestamp: new Date(),
        },
      },
    },
    { new: true }
  );

  if (!eq) return { success: false, message: "Equipment is currently unavailable or allocated." };
  return { success: true, equipment: eq };
}

/**
 * Atomically dispatches an Available ambulance.
 */
async function dispatchAmbulanceAtomic({ ambulanceId, requestId = "", destination, contactNumber = "", notes = "", dispatchedBy = "Staff" }) {
  const amb = await Ambulance.findOneAndUpdate(
    { _id: ambulanceId, status: "Available" },
    {
      $set: {
        status: "Dispatched",
        activeDispatch: {
          requestId,
          destination,
          dispatchedAt: new Date(),
          contactNumber,
          notes,
        },
      },
      $push: {
        tripHistory: {
          requestId,
          destination,
          status: "Dispatched",
          dispatchedAt: new Date(),
          dispatchedBy,
        },
      },
    },
    { new: true }
  );
  if (!amb) return { success: false, message: "Ambulance is not currently available." };
  return { success: true, ambulance: amb };
}

/**
 * Checks if a doctor + date + time slot is already booked by an active appointment.
 */
async function checkAppointmentSlotConflict({ PatientAppointment, doctorId, doctorName, appointmentDate, appointmentTime, excludeId = null }) {
  if (!PatientAppointment || !appointmentDate || !appointmentTime) return false;
  if (!doctorId && !doctorName) return false;

  const query = {
    appointmentDate,
    appointmentTime,
    status: { $nin: ["Cancelled", "Rejected"] },
  };
  if (doctorId) {
    query.doctorId = doctorId;
  } else {
    query.doctorName = doctorName;
  }
  if (excludeId) {
    query._id = { $ne: excludeId };
  }

  const existing = await PatientAppointment.findOne(query).lean();
  return Boolean(existing);
}

module.exports = {
  admitPatientToBedAtomic,
  dischargePatientFromBedAtomic,
  transferPatientBedAtomic,
  allocateEquipmentAtomic,
  dispatchAmbulanceAtomic,
  checkAppointmentSlotConflict,
};
