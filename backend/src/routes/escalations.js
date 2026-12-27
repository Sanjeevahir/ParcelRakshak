const express = require('express');
const pool = require('../config/db');

const {
  requireAuth,
  requireOfficial
} = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth, requireOfficial);

router.use((req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store');
  next();
});

// ESCALATION DASHBOARD

router.get('/', async (req, res) => {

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

    const stats = await pool.query(`
      SELECT

        COUNT(*) FILTER (
          WHERE a.assignment_status = 'Escalated'
        )::INTEGER AS escalated,

        COUNT(*) FILTER (
          WHERE a.assignment_status = 'Assigned'
          AND a.response_due_at <= NOW()
        )::INTEGER AS overdue,

        COUNT(*) FILTER (
          WHERE a.assignment_status = 'Assigned'
          AND a.response_due_at > NOW()
        )::INTEGER AS awaiting

      FROM complaint_assignments a

      JOIN companies co
        ON co.id = a.company_id

      JOIN complaints c
        ON c.id = a.complaint_id

      WHERE co.is_test = TRUE
        AND c.status NOT IN (
          'Resolved', 'Closed', 'Rejected'
        )
    `);

    const result = await pool.query(`
      SELECT
        a.id,
        a.assignment_status,
        a.assigned_at,
        a.response_due_at,
        a.responded_at,
        c.reference_id,
        c.issue_type,
        c.status AS complaint_status,
        co.company_name,
        co.is_active,

        (
          a.assignment_status = 'Assigned'
          AND a.response_due_at <= NOW()
        ) AS is_overdue

      FROM complaint_assignments a

      JOIN complaints c
        ON c.id = a.complaint_id

      JOIN companies co
        ON co.id = a.company_id

      WHERE co.is_test = TRUE

      ORDER BY
        CASE
          WHEN a.assignment_status = 'Escalated'
          THEN 0

          WHEN a.assignment_status = 'Assigned'
               AND a.response_due_at <= NOW()
          THEN 1

          ELSE 2
        END,

        a.updated_at DESC,
        a.id DESC

      LIMIT 51 OFFSET $1
    `, [(page - 1) * 50]);

    return res.json({
      stats: stats.rows[0],
      assignments: result.rows.slice(0, 50),
      hasMore: result.rows.length > 50
    });

  } catch (error) {

    console.error(
      'Escalation dashboard error:',
      error.message
    );

    return res.status(500).json({
      message: 'Could not load escalation dashboard.'
    });

  }

});

// EXTEND DEADLINE OR REOPEN ASSIGNMENT

router.patch('/:id/action', async (req, res) => {

  const assignmentId = req.params.id;

  const action = req.body?.action;

  const days = Number(req.body?.days);

  const remarks =
    typeof req.body?.remarks === 'string'
      ? req.body.remarks.trim()
      : '';

  if (
    !/^[1-9][0-9]{0,17}$/.test(assignmentId) ||
    !['extend', 'reopen'].includes(action) ||
    !Number.isInteger(days) ||
    days < 1 ||
    days > 30 ||
    remarks.length < 5 ||
    remarks.length > 2000
  ) {
    return res.status(400).json({
      message: 'Enter valid deadline and admin remarks.'
    });
  }

  let client;

  try {

    client = await pool.connect();

    await client.query('BEGIN');

    const result = await client.query(`
      SELECT
        a.*,
        co.is_active,
        c.status AS complaint_status

      FROM complaint_assignments a

      JOIN companies co
        ON co.id = a.company_id

      JOIN complaints c
        ON c.id = a.complaint_id

      WHERE a.id = $1
        AND co.is_test = TRUE

      FOR UPDATE OF a, c, co
    `, [assignmentId]);

    if (!result.rowCount) {

      await client.query('ROLLBACK');

      return res.status(404).json({
        message: 'Assignment not found.'
      });

    }

    const item = result.rows[0];

    if (
      !item.is_active ||
      ['Resolved', 'Closed', 'Rejected']
        .includes(item.complaint_status)
    ) {

      await client.query('ROLLBACK');

      return res.status(409).json({
        message: 'This assignment cannot be modified.'
      });

    }

    if (
      (action === 'reopen' &&
       item.assignment_status !== 'Escalated') ||

      (action === 'extend' &&
       item.assignment_status !== 'Assigned')
    ) {

      await client.query('ROLLBACK');

      return res.status(409).json({
        message: 'Action unavailable for this assignment status.'
      });

    }

    const pending = await client.query(`
      SELECT id
      FROM company_responses
      WHERE assignment_id = $1
        AND review_status = 'Pending'
    `, [assignmentId]);

    if (pending.rowCount) {

      await client.query('ROLLBACK');

      return res.status(409).json({
        message: 'A company response is awaiting review.'
      });

    }

    const updated = await client.query(`
      UPDATE complaint_assignments

      SET assignment_status = 'Assigned',

          response_due_at = (
            CASE
              WHEN $2::text = 'reopen'
              THEN NOW()

              ELSE GREATEST(response_due_at, NOW())
            END
          ) + ($3::integer * INTERVAL '1 day'),

          responded_at = NULL,

          updated_at = NOW()

      WHERE id = $1

      RETURNING *
    `, [
      assignmentId,
      action,
      days
    ]);

    const actionType =
      action === 'reopen'
        ? 'Assignment Reopened'
        : 'Deadline Extended';

    await client.query(`
      INSERT INTO company_escalation_actions (
        assignment_id,
        admin_id,
        action_type,
        old_deadline,
        new_deadline,
        remarks
      )
      VALUES ($1, $2, $3, $4, $5, $6)
    `, [
      assignmentId,
      req.user.id,
      actionType,
      item.response_due_at,
      updated.rows[0].response_due_at,
      remarks
    ]);

    await client.query(`
      INSERT INTO complaint_timeline (
        complaint_id,
        event_type,
        message,
        status
      )
      VALUES ($1, $2, $3, $4)
    `, [
      item.complaint_id,
      actionType,
      action === 'reopen'
        ? 'Test assignment reopened for further response.'
        : 'Test company response deadline extended.',
      'Assigned'
    ]);

    await client.query('COMMIT');

    return res.json({
      message: `${actionType} successfully.`,
      assignment: updated.rows[0]
    });

  } catch (error) {

    if (client) {
      await client.query('ROLLBACK').catch(() => {});
    }

    console.error(
      'Escalation action error:',
      error.message
    );

    return res.status(500).json({
      message: 'Could not update escalation.'
    });

  } finally {

    if (client) client.release();

  }

});

// ESCALATION HISTORY

router.get('/:id/history', async (req, res) => {

  const assignmentId = req.params.id;

  if (!/^[1-9][0-9]{0,17}$/.test(assignmentId)) {

    return res.status(400).json({
      message: 'Invalid assignment.'
    });

  }

  try {

    const actions = await pool.query(`
      SELECT e.*

      FROM company_escalation_actions e

      JOIN complaint_assignments a
        ON a.id = e.assignment_id

      JOIN companies co
        ON co.id = a.company_id

      WHERE e.assignment_id = $1
        AND co.is_test = TRUE

      ORDER BY e.created_at DESC

      LIMIT 50
    `, [assignmentId]);

    const events = await pool.query(`
      SELECT
        t.id,
        t.event_type,
        t.message,
        t.status,
        t.created_at

      FROM complaint_timeline t

      JOIN complaint_assignments a
        ON a.complaint_id = t.complaint_id

      JOIN companies co
        ON co.id = a.company_id

      WHERE a.id = $1
        AND co.is_test = TRUE

        AND t.event_type IN (
          'Test Company Assignment Escalated',
          'Deadline Extended',
          'Assignment Reopened'
        )

      ORDER BY t.created_at DESC

      LIMIT 50
    `, [assignmentId]);

    return res.json({
      actions: actions.rows,
      events: events.rows
    });

  } catch (error) {

    console.error(error.message);

    return res.status(500).json({
      message: 'Could not load escalation history.'
    });

  }

});

module.exports = router;