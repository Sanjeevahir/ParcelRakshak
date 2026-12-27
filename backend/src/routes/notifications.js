
const express = require('express');
const pool = require('../config/db');

const {
  requireAuth,
  requireOfficial
} = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

router.use((req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store');
  next();
});

const PAGE_SIZE = 30;

function getPage(req) {
  const page = Number(req.query.page || 1);

  return Number.isSafeInteger(page) &&
    page >= 1 &&
    page <= 1000000
      ? page
      : null;
}

// Get logged-in user's notifications
router.get('/me', async (req, res) => {
  const page = getPage(req);

  if (!page) {
    return res.status(400).json({
      message: 'Invalid page number.'
    });
  }

  try {
    const result = await pool.query(
      `SELECT
          n.id,
          c.reference_id,
          n.subject,
          n.message,
          n.read_at,
          n.created_at
       FROM email_notifications n
       JOIN complaints c
         ON c.id = n.complaint_id
       WHERE c.user_id = $1
       ORDER BY n.created_at DESC, n.id DESC
       LIMIT $2 OFFSET $3`,
      [
        req.user.id,
        PAGE_SIZE + 1,
        (page - 1) * PAGE_SIZE
      ]
    );

    const unread = await pool.query(
      `SELECT COUNT(*)::integer AS total
       FROM email_notifications n
       JOIN complaints c
         ON c.id = n.complaint_id
       WHERE c.user_id = $1
       AND n.read_at IS NULL`,
      [req.user.id]
    );

    return res.json({
      notifications: result.rows.slice(0, PAGE_SIZE),
      unread: unread.rows[0].total,
      hasMore: result.rows.length > PAGE_SIZE
    });

  } catch (error) {
    console.error('Notification list error:', error.message);

    return res.status(500).json({
      message: 'Could not load notifications.'
    });
  }
});

// Mark all user notifications as read
router.patch('/me/read-all', async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE email_notifications n
       SET read_at = NOW()
       FROM complaints c
       WHERE c.id = n.complaint_id
         AND c.user_id = $1
         AND n.read_at IS NULL`,
      [req.user.id]
    );

    return res.json({
      message: 'All notifications marked as read.',
      updated: result.rowCount
    });

  } catch (error) {
    console.error('Read all error:', error.message);

    return res.status(500).json({
      message: 'Could not update notifications.'
    });
  }
});

// Mark one notification as read
router.patch('/me/:id/read', async (req, res) => {
  if (!/^[0-9]{1,18}$/.test(req.params.id)) {
    return res.status(400).json({
      message: 'Invalid notification ID.'
    });
  }

  try {
    const result = await pool.query(
      `UPDATE email_notifications n
       SET read_at = COALESCE(n.read_at, NOW())
       FROM complaints c
       WHERE c.id = n.complaint_id
         AND c.user_id = $1
         AND n.id = $2
       RETURNING n.id, n.read_at`,
      [req.user.id, req.params.id]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        message: 'Notification not found.'
      });
    }

    return res.json({
      message: 'Notification marked as read.',
      notification: result.rows[0]
    });

  } catch (error) {
    console.error('Mark read error:', error.message);

    return res.status(500).json({
      message: 'Could not update notification.'
    });
  }
});

// Official email delivery dashboard
router.get('/official/list', requireOfficial, async (req, res) => {
  const page = getPage(req);

  if (!page) {
    return res.status(400).json({
      message: 'Invalid page number.'
    });
  }

  try {
    const stats = await pool.query(`
      SELECT
        COUNT(*)::integer AS total,

        COUNT(*) FILTER (
          WHERE status = 'Sent'
        )::integer AS sent,

        COUNT(*) FILTER (
          WHERE status = 'Pending'
        )::integer AS pending,

        COUNT(*) FILTER (
          WHERE status = 'Processing'
        )::integer AS processing,

        COUNT(*) FILTER (
          WHERE status = 'Failed'
        )::integer AS failed

      FROM email_notifications
    `);

    const result = await pool.query(
      `SELECT
          n.id,
          c.reference_id,
          n.subject,
          n.status,
          n.attempts,
          n.error_message,
          n.created_at,
          n.sent_at
       FROM email_notifications n
       JOIN complaints c
         ON c.id = n.complaint_id
       ORDER BY n.created_at DESC, n.id DESC
       LIMIT $1 OFFSET $2`,
      [
        PAGE_SIZE + 1,
        (page - 1) * PAGE_SIZE
      ]
    );

    return res.json({
      stats: stats.rows[0],
      notifications: result.rows.slice(0, PAGE_SIZE),
      hasMore: result.rows.length > PAGE_SIZE
    });

  } catch (error) {
    console.error('Official notification error:', error.message);

    return res.status(500).json({
      message: 'Could not load email delivery history.'
    });
  }
});

module.exports = router;
