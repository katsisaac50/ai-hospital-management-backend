const request = require('supertest');
const app = require('../server');
const Doctor = require('../models/doctor.model');

describe('Appointment endpoints', () => {
  let token;
  let patientId;
  let doctorId;

  beforeAll(async () => {
    await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Appt Admin', email: 'appt@hospital.com', password: 'password', role: 'admin' });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'appt@hospital.com', password: 'password' });

    token = res.body.token;

    // Create doctor directly
    const doc = await Doctor.create({
      firstName: 'Alice',
      lastName: 'Smith',
      specializations: ['general'],
      department: 'cardiology',
      licenseNumber: 'DOC-00001',
      phone: '1234567890',
      email: 'alice.smith@hospital.com',
      schedule: [{ day: 'monday', startTime: '09:00', endTime: '17:00' }]
    });
    doctorId = doc._id;

    // Create patient via API
    const patient = {
      name: 'Appt Patient',
      firstName: 'Appt',
      lastName: 'Patient',
      dateOfBirth: '1990-01-01',
      gender: 'female',
    };

    const pRes = await request(app)
      .post('/api/v1/patients')
      .set('Authorization', `Bearer ${token}`)
      .send(patient);

    patientId = pRes.body.data._id || pRes.body.data.id || pRes.body.data._id;
  });

  it('creates an appointment', async () => {
    const appointment = {
      patient: patientId,
      doctor: doctorId,
      scheduleSlot: { day: 'monday', startTime: '09:00', endTime: '09:30' },
      date: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      time: '09:00',
      duration: 30,
      reason: 'Consultation'
    };

    const res = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${token}`)
      .send(appointment);

    expect(res.statusCode).toBe(201);
    expect(res.body.data).toHaveProperty('_id');
  });
});
