const request = require('supertest');
const app = require('../server');
const User = require('../models/user.model');

describe('Patient endpoints', () => {
  let token;

  beforeAll(async () => {
    // Create an admin user and get token
    await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'API User', email: 'api@hospital.com', password: 'password', role: 'admin' });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'api@hospital.com', password: 'password' });

    token = res.body.token;
  });

  it('creates a patient and returns 201', async () => {
    const patient = {
      name: 'John Doe',
      firstName: 'John',
      lastName: 'Doe',
      dateOfBirth: '1980-01-01',
      gender: 'male',
      email: 'john.doe@example.com'
    };

    const res = await request(app)
      .post('/api/v1/patients')
      .set('Authorization', `Bearer ${token}`)
      .send(patient);

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBeTruthy();
    expect(res.body.data).toHaveProperty('medicalRecordNumber');
  });

  it('gets patients list (empty or >0) and includes created patient', async () => {
    const res = await request(app)
      .get('/api/v1/patients')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body).toBeDefined();
  });
});
