const request = require('supertest');
const app = require('../../server');
const Medication = require('../../models/medication.model');
const Doctor = require('../../models/doctor.model');
const Billing = require('../../models/billing.model');
const Payment = require('../../models/payment.model');

describe('End-to-end prescription -> billing -> mobile money payment', () => {
  let token;
  let patientId;

  beforeAll(async () => {
    await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Pay Admin', email: 'pay@hospital.com', password: 'password', role: 'admin' });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'pay@hospital.com', password: 'password' });

    token = res.body.token;

    const pRes = await request(app)
      .post('/api/v1/patients')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Pay Patient', firstName: 'Pay', lastName: 'Patient', dateOfBirth: '1988-08-08', gender: 'female' });

    patientId = pRes.body.data._id || pRes.body.data.id;
  });

  test('prescription generates bill and mobile money payment completes via webhook', async () => {
    const med = await Medication.create({ name: 'FlowMed', strength: '250mg', form: 'tablet', price: 5, quantity: 100 });

    const doc = await Doctor.create({
      firstName: 'Test',
      lastName: 'Doc',
      specializations: ['general'],
      department: 'clinic',
      licenseNumber: 'DOC-PAY-1',
      phone: '0700000000',
      email: 'doc.pay@hospital.com',
      schedule: []
    });

    // create prescription
    const payload = {
      patient: patientId,
      doctor: doc._id,
      medications: [ { medication: med._id, dosage: '250mg', quantity: 1, cost: 5 } ],
      notes: 'Payment test'
    };

    const pres = await request(app)
      .post('/api/v1/pharmacy/prescriptions')
      .set('Authorization', `Bearer ${token}`)
      .send(payload)
      .expect(201);

    const prescriptionId = pres.body.data._id;

    // find billing generated
    const bill = await Billing.findOne({ prescriptionId });
    expect(bill).toBeTruthy();

    // initiate mobile money payment equal to billing total
    const amount = bill.total; // currency units

    const initRes = await request(app)
      .post('/api/v1/payments/mobilemoney/initiate')
      .set('Authorization', `Bearer ${token}`)
      .send({ billingId: bill._id, amount, provider: 'mpesa', phoneNumber: '+254700000000' })
      .expect(200);

    const paymentId = initRes.body.data.paymentId;
    expect(paymentId).toBeTruthy();

    // Grab the payment from DB
    const payment = await Payment.findById(paymentId);
    expect(payment.status).toBe('pending');

    // Simulate M-Pesa webhook for checkoutRequestId
    const webhook = {
      Body: {
        stkCallback: {
          ResultCode: 0,
          CheckoutRequestID: payment.providerData.checkoutRequestId,
          CallbackMetadata: {
            Item: [ { Name: 'Amount', Value: amount }, { Name: 'MpesaReceiptNumber', Value: 'MPESA-9999' } ]
          }
        }
      }
    };

    // Call webhook
    await request(app)
      .post('/api/v1/payments/webhook/mpesa')
      .send(webhook)
      .expect(200);

    const updated = await Payment.findById(paymentId);
    expect(updated.status).toBe('completed');

    // Billing should now reflect paid status
    const finalBill = await Billing.findById(bill._id);
    expect(finalBill.paymentStatus === 'paid' || finalBill.paymentStatus === 'partial').toBe(true);
  });
});
