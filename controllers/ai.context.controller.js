const Patient = require("../models/patient.model.js");
const LabTest = require("../models/labTest.model.js");
const DoctorNote = require("../models/doctor.model.js");

/**
 * Helper function to fetch patient context data
 * Returns null if no patientId or error occurs
 */
exports.getPatientContextData = async (patientId, userRole) => {
  try {
    if (!patientId) {
      return null;
    }

    const patient = await Patient.findById(patientId)
      .select("fullName dateOfBirth gender")
      .lean();

    if (!patient) {
      return null;
    }

    const labs = await LabTest.find({ patient: patientId })
      .sort({ createdAt: -1 })
      .limit(5)
      .select("testName result status createdAt")
      .lean();

    const notes = await DoctorNote.find({ patient: patientId })
      .sort({ createdAt: -1 })
      .limit(3)
      .select("note createdAt")
      .lean();

    return {
      patient,
      recentLabs: labs,
      doctorNotes: notes,
    };
  } catch (err) {
    console.error("Error fetching patient context data:", err);
    return null;
  }
};

/**
 * Route handler for HTTP requests (API endpoint)
 */
exports.getPatientContext = async (req, res) => {
  try {
    const { patientId } = req.params;
    
    if (!patientId) {
      return res.status(400).json({ error: "Missing patient ID" });
    }

    const userRole = req.user?.role;
    const contextData = await exports.getPatientContextData(patientId, userRole);

    if (!contextData) {
      return res.status(404).json({ error: "Patient not found or no data available" });
    }

    res.json(contextData);
  } catch (err) {
    console.error("Patient context route error:", err);
    res.status(500).json({ error: "Failed to fetch patient context" });
  }
};






// const Patient = require("../models/patient.model.js");
// const LabTest = require("../models/labTest.model.js");
// const DoctorNote = require("../models/doctor.model.js");

// exports.getPatientContext = async (req, res) => {
//   console.log(req)
//   try {
//     const { patientId } = req.params;
//     if (!patientId) return res.status(400).json({ error: "Missing patient ID" });

//     const patient = await Patient.findById(patientId).select("fullName dateOfBirth gender");
//     const labs = await LabTest.find({ patient: patientId })
//       .sort({ createdAt: -1 })
//       .limit(5)
//       .select("testName result status createdAt");
//     const notes = await DoctorNote.find({ patient: patientId })
//       .sort({ createdAt: -1 })
//       .limit(3)
//       .select("note createdAt");

//     res.json({
//       patient,
//       recentLabs: labs,
//       doctorNotes: notes,
//     });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ error: "Failed to fetch patient context" });
//   }
// };
