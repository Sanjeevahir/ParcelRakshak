
const express = require('express');
const pool = require('../config/db');

const {
  requireAuth,
  requireOfficial
} = require('../middleware/auth');

const router = express.Router();

const allowedServices = [
  'ecommerce',
  'courier',
  'india_post'
];

// All routes in this module are official-only
router.use(requireAuth, requireOfficial);

router.use((req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store');
  next();
});

// Get company directory
router.get('/directory', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
          id,
          company_name,
          service_type,
          is_active,
          is_test,
          created_at
      FROM companies
      ORDER BY company_name ASC
      LIMIT 200
    `);

    return res.json({
      companies: result.rows
    });

  } catch (error) {
    console.error('Company list error:', error.message);

    return res.status(500).json({
      message: 'Could not load companies.'
    });
  }
});

// Register a test company
router.post('/directory', async (req, res) => {
  const companyName =
    String(req.body?.companyName || '').trim();

  const serviceType = req.body?.serviceType;

  if (
    companyName.length < 2 ||
    companyName.length > 150 ||
    !allowedServices.includes(serviceType)
  ) {
    return res.status(400).json({
      message: 'Enter valid company details.'
    });
  }

  try {
    const result = await pool.query(
      `INSERT INTO companies (
          company_name,
          service_type,
          is_test
       )
       VALUES ($1, $2, TRUE)
       ON CONFLICT DO NOTHING
       RETURNING *`,
      [companyName, serviceType]
    );

    if (!result.rowCount) {
      return res.status(409).json({
        message: 'Company already exists.'
      });
    }

    return res.status(201).json({
      message: 'Test company registered successfully.',
      company: result.rows[0]
    });

  } catch (error) {
    console.error('Company registration error:', error.message);

    return res.status(500).json({
      message: 'Could not register company.'
    });
  }
});

// Enable or disable a company
router.patch('/directory/:id/status', async (req, res) => {
  const companyId = req.params.id;
  const isActive = req.body?.isActive;

  if (
    !/^[0-9]{1,18}$/.test(companyId) ||
    typeof isActive !== 'boolean'
  ) {
    return res.status(400).json({
      message: 'Invalid company status request.'
    });
  }

  try {
    const result = await pool.query(
      `UPDATE companies
       SET is_active = $1
       WHERE id = $2
       RETURNING id, company_name, is_active`,
      [isActive, companyId]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        message: 'Company not found.'
      });
    }

    return res.json({
      message: 'Company status updated.',
      company: result.rows[0]
    });

  } catch (error) {
    console.error('Company status error:', error.message);

    return res.status(500).json({
      message: 'Could not update company.'
    });
  }
});

// Assign a test complaint to a test company
router.post('/assignments', async (req, res) => {
  const referenceId =
    String(req.body?.referenceId || '')
      .trim()
      .toUpperCase();

  const companyId =
    String(req.body?.companyId || '');

  const responseDays =
    Number(req.body?.responseDays ?? 7);

  if (
    !referenceId ||
    referenceId.length > 40 ||
    !/^[0-9]{1,18}$/.test(companyId) ||
    !Number.isInteger(responseDays) ||
    responseDays < 1 ||
    responseDays > 30 ||
    req.body?.confirmTest !== true
  ) {
    return res.status(400).json({
      message:
        'Enter valid assignment details and confirm test use.'
    });
  }

  try {
    const result = await pool.query(
      `WITH assigned AS (
          INSERT INTO complaint_assignments (
              complaint_id,
              company_id,
              assigned_by,
              response_due_at
          )
          SELECT
              c.id,
              co.id,
              $3,
              NOW() + ($4::integer * INTERVAL '1 day')
          FROM complaints c
          JOIN companies co
            ON co.id = $2
          WHERE c.reference_id = $1
            AND co.is_active = TRUE
            AND co.is_test = TRUE
            AND co.service_type = c.service_type
            AND c.status NOT IN ('Resolved', 'Closed', 'Rejected')

          ON CONFLICT (complaint_id) DO NOTHING

          RETURNING
              id,
              complaint_id,
              company_id,
              assignment_status,
              response_due_at
       ),
       logged AS (
          INSERT INTO complaint_timeline (
              complaint_id,
              event_type,
              message,
              status
          )
          SELECT
              complaint_id,
              'Test Company Assignment',
              'Internal test assignment created. No external company contacted.',
              assignment_status
          FROM assigned
          RETURNING id
       )
       SELECT * FROM assigned`,
      [
        referenceId,
        companyId,
        req.user.id,
        responseDays
      ]
    );

    if (!result.rowCount) {
      return res.status(409).json({
        message:
          'Assignment unavailable. Check company category, active status, complaint status or existing assignment.'
      });
    }

    return res.status(201).json({
      message: 'Test complaint assigned successfully.',
      assignment: result.rows[0]
    });

  } catch (error) {
    console.error('Complaint assignment error:', error.message);

    return res.status(500).json({
      message: 'Could not assign complaint.'
    });
  }
});

// View complaint assignment history
router.get('/assignments', async (req, res) => {
  const page = Number(req.query.page || 1);

  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 1000000
  ) {
    return res.status(400).json({
      message: 'Invalid page number.'
    });
  }

  try {
    const result = await pool.query(
      `SELECT
          a.id,
          c.reference_id,
          c.issue_type,
          c.service_type,
          c.status AS complaint_status,
          co.company_name,
          a.assignment_status,
          a.assigned_at,
          a.response_due_at,
          a.responded_at,

          (
            a.response_due_at < NOW()
            AND a.assignment_status = 'Assigned'
          ) AS is_overdue

       FROM complaint_assignments a

       JOIN complaints c
         ON c.id = a.complaint_id

       JOIN companies co
         ON co.id = a.company_id

       ORDER BY a.assigned_at DESC, a.id DESC

       LIMIT 51 OFFSET $1`,
      [(page - 1) * 50]
    );

    return res.json({
      assignments: result.rows.slice(0, 50),
      hasMore: result.rows.length > 50
    });

  } catch (error) {
    console.error('Assignment list error:', error.message);

    return res.status(500).json({
      message: 'Could not load assignments.'
    });
  }
});
router.use('/escalations', require('./escalations'));
module.exports = router;
