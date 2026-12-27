
const express = require('express');
const { randomBytes } = require('crypto');
const pool = require('../config/db');
const { requireAuth, optionalAuth, requireOfficial } = require('../middleware/auth');

const router = express.Router();

const allowedServices = ['ecommerce', 'courier', 'india_post'];

// Get complaints belonging to the logged-in user
router.get('/', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, reference_id, service_type, company_name,
              issue_type, status, created_at, updated_at
       FROM complaints
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 100`,
      [req.user.id]
    );

    return res.json({ complaints: result.rows });
  } catch (error) {
    console.error('List complaints error:', error.message);
    return res.status(500).json({
      message: 'Could not load complaints.'
    });
  }
});

// Register a complaint (guest or logged-in user)
router.post('/', optionalAuth, async (req, res) => {
  const {
    serviceType,
    companyName,
    issueType,
    orderReference,
    description,
    contact
  } = req.body || {};

  if (!allowedServices.includes(serviceType)) {
    return res.status(400).json({
      message: 'Please choose a valid service type.'
    });
  }

  if (!companyName || !issueType || !description || !contact) {
    return res.status(400).json({
      message: 'Please complete all required fields.'
    });
  }

  const cleanCompany = String(companyName).trim();
  const cleanIssue = String(issueType).trim();
  const cleanDescription = String(description).trim();
  const cleanContact = String(contact).trim();
  const cleanOrderReference = orderReference
    ? String(orderReference).trim()
    : null;

  if (
    !cleanCompany ||
    cleanCompany.length > 100 ||
    !cleanIssue ||
    cleanIssue.length > 150
  ) {
    return res.status(400).json({
      message: 'Please enter valid company and issue details.'
    });
  }

  if (
    cleanDescription.length < 10 ||
    cleanDescription.length > 3000
  ) {
    return res.status(400).json({
      message: 'Description must contain between 10 and 3000 characters.'
    });
  }

  if (!cleanContact || cleanContact.length > 150) {
    return res.status(400).json({
      message: 'Please enter a valid contact detail.'
    });
  }

  if (cleanOrderReference && cleanOrderReference.length > 100) {
    return res.status(400).json({
      message: 'Order reference cannot exceed 100 characters.'
    });
  }

  const referenceId =
    `PR-${Date.now().toString(36).toUpperCase()}-${randomBytes(3)
      .toString('hex')
      .toUpperCase()}`;

  try {
    const result = await pool.query(
      `INSERT INTO complaints
        (
          reference_id,
          service_type,
          company_name,
          issue_type,
          order_reference,
          description,
          contact,
          user_id
        )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, reference_id, service_type, company_name,
                 issue_type, status, created_at, updated_at`,
      [
        referenceId,
        serviceType,
        cleanCompany,
        cleanIssue,
        cleanOrderReference,
        cleanDescription,
        cleanContact,
        req.user?.id || null
      ]
    );

    return res.status(201).json({
      message: 'Complaint registered successfully.',
      complaint: result.rows[0]
    });
  } catch (error) {
    console.error('Create complaint error:', error.message);
    return res.status(500).json({
      message: 'Could not save complaint. Check database setup.'
    });
  }
});

// Track complaint using its public reference ID
router.get('/:referenceId', async (req, res) => {
  const referenceId = String(req.params.referenceId || '')
    .trim()
    .toUpperCase();

  if (!/^PR-[A-Z0-9]+-[A-F0-9]{6}$/.test(referenceId)) {
    return res.status(400).json({
      message: 'Please enter a valid ParcelRakshak reference ID.'
    });
  }

  try {
    const result = await pool.query(
      `SELECT reference_id, service_type, company_name,
              issue_type, status, created_at, updated_at
       FROM complaints
       WHERE reference_id = $1
       LIMIT 1`,
      [referenceId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        message: 'Complaint reference was not found.'
      });
    }

    return res.json({
      complaint: result.rows[0]
    });
  } catch (error) {
    console.error('Track complaint error:', error.message);
    return res.status(500).json({
      message: 'Could not track complaint.'
    });
  }
});

const officialStatuses = [
  'Registered',
  'Under Review',
  'In Progress',
  'Company Contacted',
  'Resolved',
  'Rejected',
  'Closed'
];

// Official: view all complaints
router.get('/official/all', requireAuth, requireOfficial, async (req, res) => {
  const page = Number(req.query.page || 1);

  if (!Number.isSafeInteger(page) || page < 1 || page > 1000000) {
    return res.status(400).json({
      message: 'Invalid page number.'
    });
  }

  try {
    const result = await pool.query(
      `SELECT id, reference_id, company_name, service_type,
              issue_type, order_reference, description,
              status, created_at, updated_at
       FROM complaints
       ORDER BY created_at DESC, id DESC
       LIMIT 51 OFFSET $1`,
      [(page - 1) * 50]
    );

    return res.json({
      complaints: result.rows.slice(0, 50),
      hasMore: result.rows.length > 50
    });

  } catch (error) {
    console.error('Official list error:', error.message);

    return res.status(500).json({
      message: 'Could not load complaints.'
    });
  }
});

// Official: update complaint status
router.patch('/official/:referenceId/status',
  requireAuth,
  requireOfficial,
  async (req, res) => {

    const referenceId = req.params.referenceId
      .trim()
      .toUpperCase();

    const status = req.body?.status;

    if (!officialStatuses.includes(status)) {
      return res.status(400).json({
        message: 'Invalid complaint status.'
      });
    }

    try {
      const result = await pool.query(
        `UPDATE complaints
         SET status = $1, updated_at = NOW()
         WHERE reference_id = $2
         RETURNING reference_id, status, updated_at`,
        [status, referenceId]
      );

      if (!result.rowCount) {
        return res.status(404).json({
          message: 'Complaint not found.'
        });
      }

      return res.json({
        complaint: result.rows[0]
      });

    } catch (error) {
      console.error('Status update error:', error.message);

      return res.status(500).json({
        message: 'Could not update status.'
      });
    }
  }
);
router.use('/evidence', require('./evidence'));
router.use('/history', require('./history'));
router.use('/notifications', require('./notifications'));
router.use('/companies', require('./companies'));
router.use('/company-portal', require('./companyPortal'));
router.use(
  '/grievances',
  require('./governmentGrievances')
);
router.use(
  '/reports',
  require('./complaintReports')
);
router.use('/analytics', require('./analytics'));
router.use(
  '/company-performance',
  require('./companyPerformance')
);
module.exports = router;
