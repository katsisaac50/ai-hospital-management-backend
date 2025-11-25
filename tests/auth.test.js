const request = require('supertest');
const app = require('../server');

describe('Auth endpoints', () => {
  it('should register a user and return token', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Test Admin', email: 'admin@hospital.com', password: 'password', role: 'admin' });

    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty('token');
    expect(res.body.data).toHaveProperty('email', 'admin@hospital.com');
  });

  it('should login a user and return token', async () => {
    const resReg = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Login User', email: 'login@hospital.com', password: 'password', role: 'receptionist' });

    expect(resReg.statusCode).toBe(201);

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'login@hospital.com', password: 'password' });

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('token');
  });
});
