const express = require('express');
const pool = require('../config/db');

const {
  requireAuth
} = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

router.use((req, res, next) => {

  res.setHeader('Cache-Control', 'private, no-store');

  if (req.user?.role !== 'user') {

    return res.status(403).json({
      message: 'User access only.'
    });

  }

  next();

});

const allowedChannels = ['NCH', 'EJAGRITI'];

const allowedStatuses = [
  'Submitted',
  'Under Review',
  'Resolved',
  'Closed'
];

function clean(value) {

  return typeof value === 'string'
    ? value.trim()
    : '';

}

async function getComplaint(referenceId, userId) {

  const result = await pool.query(`
    SELECT

      c.id,
      c.reference_id,
      c.company_name,
      c.service_type,
      c.issue_type,
      c.order_reference,
      c.description,
      c.status,
      c.created_at,

      a.assignment_status,
      a.response_due_at,

      (
        SELECT COUNT(*)::INTEGER

        FROM complaint_evidence e

        WHERE e.complaint_id = c.id

      ) AS evidence_count

    FROM complaints c

    LEFT JOIN complaint_assignments a
      ON a.complaint_id = c.id

    WHERE c.reference_id = $1
      AND c.user_id = $2

  `, [referenceId, userId]);

  return result.rows[0];

}

// COMPLAINT DETAILS AND ESCALATION GUIDANCE

router.get('/case/:referenceId', async (req, res) => {

  try {

    const referenceId =
      clean(req.params.referenceId).toUpperCase();

    if (!referenceId || referenceId.length > 40) {

      return res.status(400).json({
        message: 'Invalid complaint reference.'
      });

    }

    const complaint = await getComplaint(
      referenceId,
      req.user.id
    );

    if (!complaint) {

      return res.status(404).json({
        message: 'Complaint not found.'
      });

    }

    const grievances = await pool.query(`
      SELECT *

      FROM government_grievances

      WHERE complaint_id = $1
        AND user_id = $2

      ORDER BY created_at DESC

    `, [
      complaint.id,
      req.user.id
    ]);

    const unresolved =
      !['Resolved', 'Closed'].includes(complaint.status);

    const internallyEscalated =
      complaint.assignment_status === 'Escalated';

    return res.json({

      complaint,

      guidance: {

        unresolved,

        internallyEscalated,

        evidenceAvailable:
          complaint.evidence_count > 0,

        message: internallyEscalated
          ? 'Internal escalation recorded. Review external grievance options.'
          : unresolved
            ? 'Complaint remains unresolved. You may prepare a grievance draft.'
            : 'Complaint is marked resolved or closed. Review your circumstances before proceeding.'

      },

      grievances: grievances.rows

    });

  } catch (error) {

    console.error(
      'Government grievance details error:',
      error.message
    );

    return res.status(500).json({
      message: 'Could not load complaint details.'
    });

  }

});

// GENERATE GOVERNMENT GRIEVANCE DRAFT

router.post('/drafts', async (req, res) => {

  const referenceId =
    clean(req.body?.referenceId).toUpperCase();

  const channel = req.body?.channel;

  const previousActions =
    clean(req.body?.previousActions);

  const requestedRelief =
    clean(req.body?.requestedRelief);

  if (

    !referenceId ||
    referenceId.length > 40 ||

    !allowedChannels.includes(channel) ||

    previousActions.length > 4000 ||

    requestedRelief.length < 10 ||

    requestedRelief.length > 3000

  ) {

    return res.status(400).json({
      message: 'Enter valid grievance details.'
    });

  }

  try {

    const complaint = await getComplaint(
      referenceId,
      req.user.id
    );

    if (!complaint) {

      return res.status(404).json({
        message: 'Complaint not found.'
      });

    }

    const channelName =
      channel === 'NCH'
        ? 'National Consumer Helpline'
        : 'e-Jagriti Consumer Complaint Preparation';

    const applicationText = [

      'CONSUMER GRIEVANCE PREPARATION DRAFT',

      `Intended Channel: ${channelName}`,

      `ParcelRakshak Complaint Reference: ${complaint.reference_id}`,

      `Service Provider: ${complaint.company_name}`,

      `Service Category: ${complaint.service_type}`,

      `Issue: ${complaint.issue_type}`,

      `Order / Tracking Reference: ${complaint.order_reference || 'Not provided'}`,

      '',

      'DESCRIPTION OF COMPLAINT',

      complaint.description,

      '',

      'PREVIOUS ACTIONS TAKEN',

      previousActions || 'Not provided. Please complete before filing.',

      '',

      'REQUESTED RELIEF',

      requestedRelief,

      '',

      'SUPPORTING EVIDENCE',

      `Evidence files stored in ParcelRakshak: ${complaint.evidence_count}`,

      'Review and attach relevant supporting documents separately.',

      '',

      'DECLARATION',

      'This is a preparation draft based on information supplied by the consumer.',

      'The consumer must verify all facts, required details and filing requirements before submission.',

      'This document has not been submitted to any government portal.'

    ].join('\n');

    const result = await pool.query(`

      INSERT INTO government_grievances (

        complaint_id,
        user_id,
        grievance_channel,
        previous_actions,
        requested_relief,
        application_text

      )

      VALUES ($1, $2, $3, $4, $5, $6)

      ON CONFLICT (
        complaint_id,
        grievance_channel
      )

      DO UPDATE SET

        previous_actions = EXCLUDED.previous_actions,

        requested_relief = EXCLUDED.requested_relief,

        application_text = EXCLUDED.application_text,

        updated_at = NOW()

      WHERE government_grievances.user_id = EXCLUDED.user_id

        AND government_grievances.grievance_status = 'Draft'

      RETURNING *

    `, [

      complaint.id,
      req.user.id,
      channel,
      previousActions || null,
      requestedRelief,
      applicationText

    ]);

    if (!result.rowCount) {

      return res.status(409).json({
        message: 'This grievance is already recorded as submitted.'
      });

    }

    return res.json({

      message: 'Government grievance draft prepared successfully.',

      grievance: result.rows[0]

    });

  } catch (error) {

    console.error(
      'Grievance draft error:',
      error.message
    );

    return res.status(500).json({
      message: 'Could not generate grievance draft.'
    });

  }

});

// RECORD USER-REPORTED GOVERNMENT REFERENCE AND STATUS

router.patch('/records/:id/tracking', async (req, res) => {

  const id = req.params.id;

  const governmentReference =
    clean(req.body?.governmentReference);

  const status = req.body?.status;

  if (

    !/^[1-9][0-9]{0,17}$/.test(id) ||

    !governmentReference ||

    governmentReference.length > 150 ||

    !allowedStatuses.includes(status)

  ) {

    return res.status(400).json({
      message: 'Enter valid government reference and status.'
    });

  }

  try {

    const result = await pool.query(`

      UPDATE government_grievances g

      SET

        government_reference = $1,

        grievance_status = $2,

        reported_at = NOW(),

        updated_at = NOW()

      FROM complaints c

      WHERE g.id = $3

        AND g.user_id = $4

        AND c.id = g.complaint_id

        AND c.user_id = $4

      RETURNING g.*

    `, [

      governmentReference,
      status,
      id,
      req.user.id

    ]);

    if (!result.rowCount) {

      return res.status(404).json({
        message: 'Grievance record not found.'
      });

    }

    return res.json({

      message: 'Self-reported tracking details saved successfully.',

      grievance: result.rows[0]

    });

  } catch (error) {

    console.error(
      'Government tracking error:',
      error.message
    );

    return res.status(500).json({
      message: 'Could not save tracking details.'
    });

  }

});

module.exports = router;