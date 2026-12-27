
const express = require('express');
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/:referenceId', requireAuth, async (req, res) => {
  try {
    const referenceId = req.params.referenceId
      .trim()
      .toUpperCase();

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

    // Verify complaint ownership or official access
    const complaint = await pool.query(
      `SELECT id
       FROM complaints
       WHERE reference_id = $1
       AND (user_id = $2 OR $3::boolean = TRUE)`,
      [
        referenceId,
        req.user.id,
        req.user.role === 'official'
      ]
    );

    if (!complaint.rowCount) {
      return res.status(404).json({
        message: 'Complaint not found or access denied.'
      });
    }

    const result = await pool.query(
      `SELECT
          id,
          event_type,
          message,
          status,
          created_at
       FROM complaint_timeline
       WHERE complaint_id = $1
       ORDER BY created_at DESC, id DESC
       LIMIT 101 OFFSET $2`,
      [
        complaint.rows[0].id,
        (page - 1) * 100
      ]
    );

    return res.json({
      referenceId,
      events: result.rows.slice(0, 100),
      hasMore: result.rows.length > 100
    });

  } catch (error) {
    console.error('Complaint history error:', error.message);

    return res.status(500).json({
      message: 'Could not load complaint history.'
    });
  }
});

module.exports = router;
