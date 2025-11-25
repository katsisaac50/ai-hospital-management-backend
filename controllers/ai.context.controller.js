const Patient = require("../models/patient.model.js");
const LabTest = require("../models/labTest.model.js");
const DoctorNote = require("../models/doctor.model.js");

exports.getPatientContext = async (req, res) => {
  try {
    const { patientId } = req.params;
    if (!patientId) return res.status(400).json({ error: "Missing patient ID" });

    const patient = await Patient.findById(patientId).select("fullName dateOfBirth gender");
    const labs = await LabTest.find({ patient: patientId })
      .sort({ createdAt: -1 })
      .limit(5)
      .select("testName result status createdAt");
    const notes = await DoctorNote.find({ patient: patientId })
      .sort({ createdAt: -1 })
      .limit(3)
      .select("note createdAt");

    res.json({
      patient,
      recentLabs: labs,
      doctorNotes: notes,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch patient context" });
  }
};
