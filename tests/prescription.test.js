const request = require('supertest');
const app = require('../server');
const Medication = require('../models/medication.model');
const Doctor = require('../models/doctor.model');
const Billing = require('../models/billing.model');

describe('Prescription -> Billing integration', () => {
  let token;
  let patientId;

  beforeAll(async () => {
    await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Pres Admin', email: 'pres@hospital.com', password: 'password', role: 'admin' });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'pres@hospital.com', password: 'password' });

    token = res.body.token;

    // Create a patient
    const pRes = await request(app)
      .post('/api/v1/patients')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Bill Patient', firstName: 'Bill', lastName: 'Patient', dateOfBirth: '1985-05-05', gender: 'male' });

    patientId = pRes.body.data._id || pRes.body.data.id;

  });

  it('creates a prescription and auto-generates a bill', async () => {
    // create a medication in DB
    const med = await Medication.create({ name: 'TestMed', strength: '500mg', form: 'tablet', price: 10, quantity: 100 });

    // create a doctor directly
    const doc = await Doctor.create({
      firstName: 'Dr',
      lastName: 'Who',
      specializations: ['general'],
      department: 'pediatrics',
      licenseNumber: 'DOC-99999',
      phone: '0987654321',
      email: 'dr.who@hospital.com',
      schedule: [{ day: 'monday', startTime: '09:00', endTime: '17:00' }]
    });

    const payload = {
      patient: patientId,
      doctor: doc._id,
      medications: [
        { medication: med._id, dosage: '100mg', quantity: 2, cost: 20 }
      ],
      notes: 'Test prescription'
    };

    const res = await request(app)
      .post('/api/v1/pharmacy/prescriptions')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);

    expect(res.statusCode).toBe(201);
    expect(res.body.data).toHaveProperty('_id');

    // Ensure there is a billing created referencing this prescription
    const prescriptionId = res.body.data._id;
    const bill = await Billing.findOne({ prescriptionId });
    expect(bill).toBeTruthy();
    expect(bill.patient.toString()).toBe(patientId);
  });
});
