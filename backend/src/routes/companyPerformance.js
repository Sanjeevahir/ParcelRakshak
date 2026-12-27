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

function percentage(numerator, denominator) {
  return denominator > 0
    ? Math.round(
        (Number(numerator) / Number(denominator)) * 1000
      ) / 10
    : null;
}

router.get('/', async (req, res) => {

  const days = Number(req.query.days || 90);

  if (![7, 30, 90, 180, 365].includes(days)) {

    return res.status(400).json({
      message: 'Invalid analytics date range.'
    });

  }

  try {

    const result = await pool.query(`

      WITH assignment_cohort AS (

        SELECT
          a.id,
          a.company_id,
          a.assignment_status,
          a.assigned_at,
          a.response_due_at

        FROM complaint_assignments a

        JOIN companies co
          ON co.id = a.company_id

        WHERE co.is_test = TRUE

          AND a.assigned_at >=
            NOW() - ($1::integer * INTERVAL '1 day')

          AND a.assigned_at <= NOW()

      ),

      response_summary AS (

        SELECT

          a.id AS assignment_id,

          MIN(r.created_at) AS first_response_at,

          COUNT(r.id)::INTEGER AS total_responses,

          COUNT(r.id) FILTER (
            WHERE r.review_status = 'Approved'
          )::INTEGER AS approved,

          COUNT(r.id) FILTER (
            WHERE r.review_status = 'Rejected'
          )::INTEGER AS rejected,

          COUNT(r.id) FILTER (
            WHERE r.review_status = 'Pending'
          )::INTEGER AS pending

        FROM assignment_cohort a

        LEFT JOIN company_responses r

          ON r.assignment_id = a.id

          AND r.created_at >= a.assigned_at

          AND r.created_at <= NOW()

        GROUP BY a.id

      ),

      original_deadlines AS (

        SELECT DISTINCT ON (e.assignment_id)

          e.assignment_id,

          e.old_deadline

        FROM company_escalation_actions e

        JOIN assignment_cohort a
          ON a.id = e.assignment_id

        ORDER BY
          e.assignment_id,
          e.created_at ASC,
          e.id ASC

      ),

      performance_data AS (

        SELECT

          a.id,

          a.company_id,

          a.assignment_status,

          a.assigned_at,

          a.response_due_at,

          COALESCE(
            d.old_deadline,
            a.response_due_at
          ) AS first_recorded_deadline,

          r.first_response_at,

          r.total_responses,

          r.approved,

          r.rejected,

          r.pending,

          EXTRACT(
            EPOCH FROM (
              r.first_response_at - a.assigned_at
            )
          ) / 3600 AS response_hours

        FROM assignment_cohort a

        JOIN response_summary r
          ON r.assignment_id = a.id

        LEFT JOIN original_deadlines d
          ON d.assignment_id = a.id

      ),

      company_metrics AS (

        SELECT

          company_id,

          COUNT(*)::INTEGER AS assigned,

          COUNT(*) FILTER (

            WHERE first_response_at IS NOT NULL

          )::INTEGER AS responded,

          COUNT(*) FILTER (

            WHERE assignment_status = 'Resolved'

          )::INTEGER AS resolved,

          COUNT(*) FILTER (

            WHERE assignment_status = 'Escalated'

          )::INTEGER AS escalated,

          COUNT(*) FILTER (

            WHERE assignment_status = 'Assigned'

              AND response_due_at <= NOW()

          )::INTEGER AS currently_overdue,

          COUNT(*) FILTER (

            WHERE first_response_at IS NOT NULL

               OR first_recorded_deadline <= NOW()

          )::INTEGER AS assessed_deadlines,

          COUNT(*) FILTER (

            WHERE first_response_at IS NOT NULL

              AND first_response_at <= first_recorded_deadline

          )::INTEGER AS on_time,

          COUNT(*) FILTER (

            WHERE first_response_at > first_recorded_deadline

              OR (

                first_response_at IS NULL

                AND first_recorded_deadline <= NOW()

              )

          )::INTEGER AS missed_deadlines,

          COALESCE(SUM(total_responses), 0)::INTEGER
            AS total_responses,

          COALESCE(SUM(approved), 0)::INTEGER
            AS approved,

          COALESCE(SUM(rejected), 0)::INTEGER
            AS rejected,

          COALESCE(SUM(pending), 0)::INTEGER
            AS pending,

          COALESCE(SUM(response_hours), 0)
            AS total_response_hours,

          ROUND(AVG(response_hours), 2)
            AS average_response_hours

        FROM performance_data

        GROUP BY company_id

      ),

      company_rows AS (

        SELECT

          co.id,

          co.company_name,

          co.service_type,

          co.is_active,

          COALESCE(m.assigned, 0) AS assigned,

          COALESCE(m.responded, 0) AS responded,

          COALESCE(m.resolved, 0) AS resolved,

          COALESCE(m.escalated, 0) AS escalated,

          COALESCE(m.currently_overdue, 0)
            AS currently_overdue,

          COALESCE(m.assessed_deadlines, 0)
            AS assessed_deadlines,

          COALESCE(m.on_time, 0) AS on_time,

          COALESCE(m.missed_deadlines, 0)
            AS missed_deadlines,

          COALESCE(m.total_responses, 0)
            AS total_responses,

          COALESCE(m.approved, 0) AS approved,

          COALESCE(m.rejected, 0) AS rejected,

          COALESCE(m.pending, 0) AS pending,

          m.average_response_hours

        FROM companies co

        LEFT JOIN company_metrics m
          ON m.company_id = co.id

        WHERE co.is_test = TRUE

      ),

      overall AS (

        SELECT

          COALESCE(SUM(assigned), 0)::INTEGER
            AS assigned,

          COALESCE(SUM(responded), 0)::INTEGER
            AS responded,

          COALESCE(SUM(resolved), 0)::INTEGER
            AS resolved,

          COALESCE(SUM(escalated), 0)::INTEGER
            AS escalated,

          COALESCE(SUM(currently_overdue), 0)::INTEGER
            AS currently_overdue,

          COALESCE(SUM(assessed_deadlines), 0)::INTEGER
            AS assessed_deadlines,

          COALESCE(SUM(on_time), 0)::INTEGER
            AS on_time,

          COALESCE(SUM(missed_deadlines), 0)::INTEGER
            AS missed_deadlines,

          COALESCE(SUM(total_responses), 0)::INTEGER
            AS total_responses,

          COALESCE(SUM(approved), 0)::INTEGER
            AS approved,

          COALESCE(SUM(rejected), 0)::INTEGER
            AS rejected,

          COALESCE(SUM(pending), 0)::INTEGER
            AS pending,

          ROUND(

            SUM(total_response_hours) /
              NULLIF(SUM(responded), 0),

            2

          ) AS average_response_hours

        FROM company_metrics

      )

      SELECT JSONB_BUILD_OBJECT(

        'summary',

        (
          SELECT TO_JSONB(o)
          FROM overall o
        ),

        'totalCompanies',

        (
          SELECT COUNT(*)::INTEGER
          FROM company_rows
        ),

        'companies',

        COALESCE(

          (
            SELECT JSONB_AGG(
              TO_JSONB(c)
              ORDER BY c.assigned DESC, c.company_name
            )

            FROM (

              SELECT *

              FROM company_rows

              ORDER BY assigned DESC, company_name

              LIMIT 200

            ) c
          ),

          '[]'::JSONB

        )

      ) AS performance

    `, [days]);

    const data = result.rows[0].performance;

    function calculateRates(item) {

      return {

        ...item,

        response_rate: percentage(
          item.responded,
          item.assigned
        ),

        resolution_rate: percentage(
          item.resolved,
          item.assigned
        ),

        deadline_compliance: percentage(
          item.on_time,
          item.assessed_deadlines
        ),

        approval_rate: percentage(
          item.approved,
          Number(item.approved) + Number(item.rejected)
        )

      };

    }

    data.summary = calculateRates(data.summary);

    data.companies = data.companies.map(
      calculateRates
    );

    data.days = days;

    return res.json(data);

  } catch (error) {

    console.error(
      'Company performance error:',
      error.message
    );

    return res.status(500).json({
      message: 'Could not load company performance.'
    });

  }

});

module.exports = router;