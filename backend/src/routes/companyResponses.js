const express = require('express');
const pool = require('../config/db');

const {
  requireAuth,
  requireOfficial
} = require('../middleware/auth');

module.exports = function createResponseRouter(requireCompanySession) {
  const router = express.Router();

  router.use((req, res, next) => {
    res.setHeader('Cache-Control', 'private, no-store');
    next();
  });

  const validId = id => /^[1-9][0-9]{0,17}$/.test(String(id));

  const cleanText = value =>
    typeof value === 'string' ? value.trim() : '';

  const allowedTypes = [
    'Progress Update',
    'Resolution Proposed'
  ];

  function getPage(req) {
    const page = Number(req.query.page || 1);

    return Number.isSafeInteger(page) &&
      page >= 1 &&
      page <= 1000000
      ? page
      : null;
  }

  // COMPANY SUBMITS RESPONSE

  router.post(
    '/responses/:assignmentId',
    requireCompanySession,
    async (req, res) => {
      const assignmentId = req.params.assignmentId;

      const responseType = req.body?.responseType;

      const responseMessage =
        cleanText(req.body?.responseMessage);

      const resolutionDetails =
        cleanText(req.body?.resolutionDetails);

      if (
        !validId(assignmentId) ||
        !allowedTypes.includes(responseType) ||
        responseMessage.length < 10 ||
        responseMessage.length > 4000 ||
        resolutionDetails.length > 4000 ||
        (
          responseType === 'Resolution Proposed' &&
          resolutionDetails.length < 10
        )
      ) {
        return res.status(400).json({
          message: 'Enter valid response and resolution details.'
        });
      }

      let client;

      try {
        client = await pool.connect();

        await client.query('BEGIN');

        const assignment = await client.query(
          `SELECT
              a.id,
              a.complaint_id,
              a.assignment_status,
              c.status AS complaint_status

           FROM complaint_assignments a

           JOIN complaints c
             ON c.id = a.complaint_id

           WHERE a.id = $1
             AND a.company_id = $2

           FOR UPDATE OF a, c`,
          [
            assignmentId,
            req.company.company_id
          ]
        );

        if (!assignment.rowCount) {
          await client.query('ROLLBACK');

          return res.status(404).json({
            message: 'Assignment not found.'
          });
        }

        const item = assignment.rows[0];

        if (
          !['Assigned', 'Responded'].includes(
            item.assignment_status
          ) ||
          ['Resolved', 'Closed', 'Rejected'].includes(
            item.complaint_status
          )
        ) {
          await client.query('ROLLBACK');

          return res.status(409).json({
            message: 'This assignment cannot accept responses.'
          });
        }

        const pending = await client.query(
          `SELECT id
           FROM company_responses
           WHERE assignment_id = $1
             AND review_status = 'Pending'`,
          [assignmentId]
        );

        if (pending.rowCount) {
          await client.query('ROLLBACK');

          return res.status(409).json({
            message: 'A response is already awaiting admin review.'
          });
        }

        const result = await client.query(
          `INSERT INTO company_responses (
              assignment_id,
              company_account_id,
              response_type,
              response_message,
              resolution_details
           )
           VALUES ($1, $2, $3, $4, $5)
           RETURNING *`,
          [
            assignmentId,
            req.company.account_id,
            responseType,
            responseMessage,
            resolutionDetails || null
          ]
        );

        await client.query(
          `UPDATE complaint_assignments
           SET assignment_status = 'Responded',
               responded_at = NOW(),
               updated_at = NOW()
           WHERE id = $1`,
          [assignmentId]
        );

        await client.query(
          `INSERT INTO complaint_timeline (
              complaint_id,
              event_type,
              message,
              status
           )
           VALUES ($1, $2, $3, $4)`,
          [
            item.complaint_id,
            'Test Company Response Submitted',
            'A test company response is awaiting admin review.',
            'Pending'
          ]
        );

        await client.query('COMMIT');

        return res.status(201).json({
          message: 'Response submitted successfully.',
          response: result.rows[0]
        });

      } catch (error) {
        if (client) {
          await client.query('ROLLBACK').catch(() => {});
        }

        console.error(
          'Company response error:',
          error.message
        );

        if (error.code === '23505') {
          return res.status(409).json({
            message: 'A pending response already exists.'
          });
        }

        return res.status(500).json({
          message: 'Could not submit company response.'
        });

      } finally {
        if (client) client.release();
      }
    }
  );

  // COMPANY RESPONSE HISTORY

  router.get(
    '/responses/:assignmentId',
    requireCompanySession,
    async (req, res) => {
      const assignmentId = req.params.assignmentId;
      const page = getPage(req);

      if (!validId(assignmentId) || !page) {
        return res.status(400).json({
          message: 'Invalid request.'
        });
      }

      try {
        const result = await pool.query(
          `SELECT
              r.id,
              r.response_type,
              r.response_message,
              r.resolution_details,
              r.review_status,
              r.admin_remarks,
              r.created_at,
              r.reviewed_at

           FROM company_responses r

           JOIN complaint_assignments a
             ON a.id = r.assignment_id

           WHERE a.id = $1
             AND a.company_id = $2

           ORDER BY r.created_at DESC, r.id DESC
           LIMIT 51 OFFSET $3`,
          [
            assignmentId,
            req.company.company_id,
            (page - 1) * 50
          ]
        );

        return res.json({
          responses: result.rows.slice(0, 50),
          hasMore: result.rows.length > 50
        });

      } catch (error) {
        console.error(error.message);

        return res.status(500).json({
          message: 'Could not load response history.'
        });
      }
    }
  );

  // ADMIN VIEWS ALL TEST COMPANY RESPONSES

  router.get(
    '/admin/responses',
    requireAuth,
    requireOfficial,
    async (req, res) => {
      const page = getPage(req);

      const status = req.query.status || 'All';

      if (
        !page ||
        !['All', 'Pending', 'Approved', 'Rejected']
          .includes(status)
      ) {
        return res.status(400).json({
          message: 'Invalid filter.'
        });
      }

      try {
        const result = await pool.query(
          `SELECT
              r.id,
              r.assignment_id,
              r.response_type,
              r.response_message,
              r.resolution_details,
              r.review_status,
              r.admin_remarks,
              r.created_at,
              r.reviewed_at,
              c.reference_id,
              c.issue_type,
              c.status AS complaint_status,
              co.company_name,
              ca.representative_name,
              a.assignment_status

           FROM company_responses r

           JOIN complaint_assignments a
             ON a.id = r.assignment_id

           JOIN complaints c
             ON c.id = a.complaint_id

           JOIN companies co
             ON co.id = a.company_id

           JOIN company_accounts ca
             ON ca.id = r.company_account_id

           WHERE co.is_test = TRUE
             AND ($1 = 'All' OR r.review_status = $1)

           ORDER BY r.created_at DESC, r.id DESC
           LIMIT 51 OFFSET $2`,
          [
            status,
            (page - 1) * 50
          ]
        );

        return res.json({
          responses: result.rows.slice(0, 50),
          hasMore: result.rows.length > 50
        });

      } catch (error) {
        console.error(error.message);

        return res.status(500).json({
          message: 'Could not load company responses.'
        });
      }
    }
  );

  // ADMIN APPROVES OR REJECTS RESPONSE

  router.patch(
    '/admin/responses/:id',
    requireAuth,
    requireOfficial,
    async (req, res) => {
      const responseId = req.params.id;
      const decision = req.body?.decision;

      const remarks = cleanText(
        req.body?.adminRemarks
      );

      if (
        !validId(responseId) ||
        !['Approved', 'Rejected'].includes(decision) ||
        remarks.length > 2000 ||
        (
          decision === 'Rejected' &&
          remarks.length < 5
        )
      ) {
        return res.status(400).json({
          message: 'Enter a valid review decision and remarks.'
        });
      }

      let client;

      try {
        client = await pool.connect();

        await client.query('BEGIN');

        const result = await client.query(
          `SELECT
              r.id,
              r.response_type,
              r.review_status,
              a.id AS assignment_id,
              a.complaint_id,
              a.assignment_status,
              c.status AS complaint_status

           FROM company_responses r

           JOIN complaint_assignments a
             ON a.id = r.assignment_id

           JOIN complaints c
             ON c.id = a.complaint_id

           JOIN companies co
             ON co.id = a.company_id

           WHERE r.id = $1
             AND co.is_test = TRUE

           FOR UPDATE OF r, a, c`,
          [responseId]
        );

        if (!result.rowCount) {
          await client.query('ROLLBACK');

          return res.status(404).json({
            message: 'Response not found.'
          });
        }

        const item = result.rows[0];

        if (
          item.review_status !== 'Pending' ||
          item.assignment_status !== 'Responded' ||
          ['Resolved', 'Closed', 'Rejected'].includes(
            item.complaint_status
          )
        ) {
          await client.query('ROLLBACK');

          return res.status(409).json({
            message: 'This response cannot be reviewed now.'
          });
        }

        const updated = await client.query(
          `UPDATE company_responses

           SET review_status = $1,
               admin_remarks = $2,
               reviewed_by = $3,
               reviewed_at = NOW()

           WHERE id = $4
           RETURNING *`,
          [
            decision,
            remarks || null,
            req.user.id,
            responseId
          ]
        );

        // Rejected response requires revision

        if (decision === 'Rejected') {
          await client.query(
            `UPDATE complaint_assignments
             SET assignment_status = 'Assigned',
                 responded_at = NULL,
                 updated_at = NOW()
             WHERE id = $1`,
            [item.assignment_id]
          );
        }

        // Only approved resolution closes the assignment

        if (
          decision === 'Approved' &&
          item.response_type === 'Resolution Proposed'
        ) {
          await client.query(
            `UPDATE complaint_assignments
             SET assignment_status = 'Resolved',
                 updated_at = NOW()
             WHERE id = $1`,
            [item.assignment_id]
          );

          await client.query(
            `UPDATE complaints
             SET status = 'Resolved',
                 updated_at = NOW()
             WHERE id = $1`,
            [item.complaint_id]
          );
        }

        await client.query(
          `INSERT INTO complaint_timeline (
              complaint_id,
              event_type,
              message,
              status
           )
           VALUES ($1, $2, $3, $4)`,
          [
            item.complaint_id,
            `Test Company Response ${decision}`,
            decision === 'Approved'
              ? 'A test company response was approved by admin.'
              : 'A test company response requires revision.',
            decision
          ]
        );

        await client.query('COMMIT');

        return res.json({
          message: `Company response ${decision.toLowerCase()} successfully.`,
          response: updated.rows[0]
        });

      } catch (error) {
        if (client) {
          await client.query('ROLLBACK').catch(() => {});
        }

        console.error(
          'Response review error:',
          error.message
        );

        return res.status(500).json({
          message: 'Could not review company response.'
        });

      } finally {
        if (client) client.release();
      }
    }
  );

  // USER VIEWS APPROVED RESPONSES FOR OWN COMPLAINT

  router.get(
    '/user/responses/:referenceId',
    requireAuth,
    async (req, res) => {
      const referenceId = String(
        req.params.referenceId || ''
      ).trim().toUpperCase();

      const page = getPage(req);

      if (req.user.role !== 'user') {
        return res.status(403).json({
          message: 'User access only.'
        });
      }

      if (
        !referenceId ||
        referenceId.length > 40 ||
        !page
      ) {
        return res.status(400).json({
          message: 'Invalid complaint reference.'
        });
      }

      try {
        const result = await pool.query(
          `SELECT
              r.id,
              r.response_type,
              r.response_message,
              r.resolution_details,
              r.review_status,
              r.created_at,
              r.reviewed_at,
              co.company_name,
              c.reference_id

           FROM company_responses r

           JOIN complaint_assignments a
             ON a.id = r.assignment_id

           JOIN complaints c
             ON c.id = a.complaint_id

           JOIN companies co
             ON co.id = a.company_id

           WHERE c.reference_id = $1
             AND c.user_id = $2
             AND co.is_test = TRUE
             AND r.review_status = 'Approved'

           ORDER BY r.created_at DESC, r.id DESC
           LIMIT 51 OFFSET $3`,
          [
            referenceId,
            req.user.id,
            (page - 1) * 50
          ]
        );

        return res.json({
          responses: result.rows.slice(0, 50),
          hasMore: result.rows.length > 50
        });

      } catch (error) {
        console.error(error.message);

        return res.status(500).json({
          message: 'Could not load complaint responses.'
        });
      }
    }
  );

  return router;
};