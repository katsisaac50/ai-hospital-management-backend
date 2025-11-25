const request = require('supertest');
const app = require('../server');

describe('Audit endpoints', () => {
  let token;

  beforeAll(async () => {
    await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Audit Admin', email: 'audit@hospital.com', password: 'password', role: 'admin' });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'audit@hospital.com', password: 'password' });

    token = res.body.token;
  });

  it('returns audit logs for admin', async () => {
    // create a patient to generate an audit
    const pRes = await request(app)
      .post('/api/v1/patients')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Auditee', firstName: 'Audit', lastName: 'User', dateOfBirth: '1970-01-01', gender: 'male' });

    expect(pRes.statusCode).toBe(201);

    const res = await request(app)
      .get('/api/v1/audits')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('data');
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
  });
});
