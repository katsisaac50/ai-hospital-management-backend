# Hospital Management System — Data Models

This document describes the core data models for the Hospital Management System (MVP) and includes a canonical ER-style overview, recommended MongoDB collections and indices, plus an SQL schema (Postgres) suggestion for teams moving from Mongo -> SQL.

## Goals
- Provide a minimal yet complete model for: Users, Patients, Appointments, Encounters, Prescriptions, Medication / Pharmacy inventory, Billing/Payments, Dispense logs, Lab results, Operating Rooms, Audit logs.
- Capture relationships and indexes needed by the app to support fast queries and maintain integrity.

---

## Core Entities (high level)

- User (Admin, Doctor, Nurse, Pharmacist, Receptionist, Lab Technician, Finance Manager)
- Patient (demographic, MRN, contacts, insurance, medicalHistory)
- Appointment (patient, doctor, date/time/duration, status, reason)
- Encounter (patient, clinician, notes, vitals, diagnosis, prescriptions)
- Prescription (patient, doctor, medications[], totalCost, status, insurance)
- Medication (name, form, strength, price, quantityOnHand, reorderThreshold)
- Billing / Invoice (invoiceNumber, patient, items, total, payments[])
- Payment (invoice/billing, patient, method, providerData, status)
- DispenseLog (prescription, patient, items dispensed, dispensedBy)
- LabTest / TestOption (result, attachments, requestedBy)
- OperatingRoom (status, bookings)
- Audit (user, action, resourceType, resourceId, before, after, ip, userAgent, createdAt)

---

## ER Relationships (textual)

- User 1..* Appointment (doctor)
- User 1..* Encounters (clinician)
- Patient 1..* Appointment
- Patient 1..* Encounter
- Patient 1..* Prescription
- Patient 1..* Billing / Invoice
- Invoice 1..* Payment
- Prescription 1..1 Invoice (optional) — invoices created from prescriptions for billing
- Prescription *..* Medication (via embedded array of medication line items)
- DispenseLog points to Prescription and Patient and User (dispensedBy)
- Audit references User and resource via resourceType + resourceId

---

## MongoDB Collections / Mongoose Tips

- Use ObjectId references for relations where collections are large and use frequent lookups (Patient, User, Doctor).
- Embed small repeating arrays where it simplifies business logic (Prescription.medications as an array of { medication:ObjectId, dosage, qty, cost }).
- Add text indexes on commonly searched text fields (Patient.name, Patient.medicalRecordNumber, Medication.name).
- Add compound unique indexes for business constraints (Appointment: doctor+date+time prevented double-booking already present).

### Suggested Indices
- Patient: { isActive: 1 }, { status: 1 }, { name: 'text' }
- Appointment: unique index { doctor:1, date:1, time:1 } (present) + index doctor+status for queries
- Prescription: index patient, status, createdAt
- Billing: unique invoiceNumber, index patient, status
- Payment: index paymentIntentId, transactionId, status
- Medication: index name, quantity low-stock queries
- Audit: index createdAt, resourceType, user (support fast admin queries)

---

## Postgres (SQL) — Minimal relational schema

This SQL schema is a translation option if you want to move to a relational DB.

-- users
CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text UNIQUE NOT NULL,
  password_hash text NOT NULL,
  role text NOT NULL,
  department text,
  is_active boolean DEFAULT true,
  password_changed_at timestamptz,
  created_at timestamptz DEFAULT now()
);

-- patients
CREATE TABLE patients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  medical_record_number text UNIQUE,
  first_name text,
  last_name text,
  full_name text GENERATED ALWAYS AS (concat_ws(' ', first_name, last_name)) STORED,
  date_of_birth date,
  gender text,
  primary_phone text,
  email text UNIQUE,
  address jsonb,
  insurance jsonb,
  status text DEFAULT 'active',
  created_at timestamptz DEFAULT now()
);

-- appointments
CREATE TABLE appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid REFERENCES patients(id) ON DELETE CASCADE,
  doctor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  scheduled_at timestamptz NOT NULL,
  duration_minutes int DEFAULT 30,
  reason text,
  status text DEFAULT 'scheduled',
  created_at timestamptz DEFAULT now(),
  UNIQUE(doctor_id, scheduled_at)
);

-- prescriptions
CREATE TABLE prescriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid REFERENCES patients(id),
  doctor_id uuid REFERENCES users(id),
  medications jsonb, -- list of line items
  total_cost numeric(12,2),
  status text,
  created_at timestamptz DEFAULT now()
);

-- billing/invoices
CREATE TABLE invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number text UNIQUE,
  patient_id uuid REFERENCES patients(id),
  items jsonb,
  total numeric(12,2),
  currency text,
  due_date timestamptz,
  status text DEFAULT 'draft',
  created_at timestamptz DEFAULT now()
);

-- payments
CREATE TABLE payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid REFERENCES invoices(id) ON DELETE CASCADE,
  patient_id uuid REFERENCES patients(id),
  amount numeric(12, 2) NOT NULL,
  method text,
  provider_data jsonb,
  status text,
  created_at timestamptz DEFAULT now()
);

-- audits
CREATE TABLE audits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id),
  action text NOT NULL,
  resource_type text,
  resource_id uuid,
  before jsonb,
  after jsonb,
  ip text,
  user_agent text,
  meta jsonb,
  created_at timestamptz DEFAULT now()
);

---

## Next steps for implementation

1. Review current Mongoose models and reconcile fields to match the desired schema (IDs, indexes, required fields).
2. Add missing models (if any) like Audit (already added), Invoice/Billing indexing, and a consistent Payments schema.
3. Create migration scripts and/or seeders that populate core lookup tables (departments, testOptions, medication catalog).
4. Add schema-level validations and tests for edge cases.

If you'd like, I can: (A) update the Mongoose model files to align with this design, (B) produce a Postgres schema and Prisma models, or (C) generate ER diagrams and an OpenAPI spec next.
