/**
 * @swagger
 * components:
 *   schemas:
 *     User:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *         name:
 *           type: string
 *         email:
 *           type: string
 *         role:
 *           type: string
 *     Patient:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *         medicalRecordNumber:
 *           type: string
 *         firstName:
 *           type: string
 *         lastName:
 *           type: string
 *         dateOfBirth:
 *           type: string
 *           format: date
 *         gender:
 *           type: string
 *     Appointment:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *         patient:
 *           $ref: '#/components/schemas/Patient'
 *         doctor:
 *           $ref: '#/components/schemas/User'
 *         date:
 *           type: string
 *           format: date-time
 *         time:
 *           type: string
 *         duration:
 *           type: integer
 *     Audit:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *         user:
 *           $ref: '#/components/schemas/User'
 *         action:
 *           type: string
 *         resourceType:
 *           type: string
 *         resourceId:
 *           type: string
 *         createdAt:
 *           type: string
 *           format: date-time
 *
 * /api/v1/auth/register:
 *   post:
 *     summary: Register a new user
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, password]
 *             properties:
 *               name: { type: string }
 *               email: { type: string }
 *               password: { type: string }
 *               role: { type: string }
 *     responses:
 *       201:
 *         description: Created
 *
 * /api/v1/auth/login:
 *   post:
 *     summary: Login user and return JWT
 *     tags: [Auth]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email: { type: string }
 *               password: { type: string }
 *     responses:
 *       200:
 *         description: Success
 *
 * /api/v1/patients:
 *   get:
 *     summary: Get all patients (supports pagination / search)
 *     tags: [Patients]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: q
 *         schema: { type: string }
 *       - in: query
 *         name: page
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: List of patients
 *
 *   post:
 *     summary: Create a new patient
 *     tags: [Patients]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Patient'
 *     responses:
 *       201:
 *         description: Created patient
 *
 * /api/v1/patients/{id}:
 *   get:
 *     summary: Get a patient by id
 *     tags: [Patients]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Patient
 *   put:
 *     summary: Update patient
 *     tags: [Patients]
 *     security:
 *       - bearerAuth: []
 *     requestBody: { content: { application/json: { schema: { $ref: '#/components/schemas/Patient' } } } }
 *     responses:
 *       200:
 *         description: Updated
 *   delete:
 *     summary: Delete patient
 *     tags: [Patients]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Deleted
 *
 * /api/v1/appointments:
 *   get:
 *     summary: List appointments
 *     security:
 *       - bearerAuth: []
 *   post:
 *     summary: Create appointment
 *     security:
 *       - bearerAuth: []
 *
 * /api/v1/audits:
 *   get:
 *     summary: Admin — list audit logs (paginated)
 *     tags: [Audit]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer }
 *       - in: query
 *         name: limit
 *         schema: { type: integer }
 *       - in: query
 *         name: resourceType
 *         schema: { type: string }
 *       - in: query
 *         name: user
 *         schema: { type: string }
 *       - in: query
 *         name: start
 *         schema: { type: string, format: date }
 *       - in: query
 *         name: end
 *         schema: { type: string, format: date }
 *     responses:
 *       200:
 *         description: paginated audit logs
 */
