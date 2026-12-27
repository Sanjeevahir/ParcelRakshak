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

// ADVANCED ADMIN ANALYTICS

router.get('/overview', async (req, res) => {

  const days = Number(req.query.days || 90);

  if (![7, 30, 90, 180, 365].includes(days)) {
    return res.status(400).json({
      message: 'Invalid analytics date range.'
    });
  }

  try {

    const result = await pool.query(`

      WITH bounds AS (

        SELECT
          NOW() - ($1::integer * INTERVAL '1 day')
            AS start_at,
          NOW() AS end_at

      ),

      cohort AS (

        SELECT c.*

        FROM complaints c

        CROSS JOIN bounds b

        WHERE c.created_at >= b.start_at
          AND c.created_at <= b.end_at

      ),

      resolution_events AS (

        SELECT

          t.complaint_id,

          MIN(t.created_at) AS first_resolved_at

        FROM complaint_timeline t

        JOIN cohort c
          ON c.id = t.complaint_id

        WHERE t.event_type = 'Status Updated'

          AND t.status = 'Resolved'

          AND t.created_at >= c.created_at

          AND t.created_at <= NOW()

        GROUP BY t.complaint_id

      ),

      summary AS (

        SELECT

          COUNT(*)::INTEGER AS total,

          COUNT(*) FILTER (
            WHERE c.status = 'Resolved'
          )::INTEGER AS resolved,

          COUNT(*) FILTER (
            WHERE c.status = 'Closed'
          )::INTEGER AS closed,

          COUNT(*) FILTER (
            WHERE c.status = 'Rejected'
          )::INTEGER AS rejected,

          COUNT(*) FILTER (
            WHERE c.status NOT IN (
              'Resolved',
              'Closed',
              'Rejected'
            )
          )::INTEGER AS open,

          COUNT(*) FILTER (
            WHERE a.assignment_status = 'Escalated'

              AND co.is_test = TRUE

              AND c.status NOT IN (
                'Resolved',
                'Closed',
                'Rejected'
              )
          )::INTEGER AS escalated,

          COUNT(*) FILTER (
            WHERE a.assignment_status = 'Assigned'

              AND a.response_due_at <= NOW()

              AND co.is_test = TRUE

              AND c.status NOT IN (
                'Resolved',
                'Closed',
                'Rejected'
              )
          )::INTEGER AS overdue,

          COUNT(*) FILTER (

            WHERE c.status = 'Resolved'

              AND r.first_resolved_at IS NOT NULL

          )::INTEGER AS resolution_sample_size,

          ROUND(

            AVG(

              EXTRACT(
                EPOCH FROM (
                  r.first_resolved_at - c.created_at
                )
              ) / 3600

            ) FILTER (
              WHERE c.status = 'Resolved'
            ),

            2

          ) AS average_resolution_hours

        FROM cohort c

        LEFT JOIN resolution_events r
          ON r.complaint_id = c.id

        LEFT JOIN complaint_assignments a
          ON a.complaint_id = c.id

        LEFT JOIN companies co
          ON co.id = a.company_id

      ),

      status_distribution AS (

        SELECT
          status,
          COUNT(*)::INTEGER AS total

        FROM cohort

        GROUP BY status

      ),

      service_distribution AS (

        SELECT

          service_type,

          COUNT(*)::INTEGER AS total,

          COUNT(*) FILTER (
            WHERE status = 'Resolved'
          )::INTEGER AS resolved

        FROM cohort

        GROUP BY service_type

      ),

      company_distribution AS (

        SELECT

          COALESCE(
            NULLIF(LOWER(TRIM(company_name)), ''),
            'unknown'
          ) AS company_name,

          COUNT(*)::INTEGER AS total,

          COUNT(*) FILTER (
            WHERE status = 'Resolved'
          )::INTEGER AS resolved,

          COUNT(*) FILTER (
            WHERE status NOT IN (
              'Resolved',
              'Closed',
              'Rejected'
            )
          )::INTEGER AS open

        FROM cohort

        GROUP BY 1

        ORDER BY total DESC, company_name ASC

        LIMIT 10

      ),

      month_series AS (

        SELECT

          GENERATE_SERIES(

            DATE_TRUNC(
              'month',
              start_at AT TIME ZONE 'Asia/Kolkata'
            ),

            DATE_TRUNC(
              'month',
              end_at AT TIME ZONE 'Asia/Kolkata'
            ),

            INTERVAL '1 month'

          ) AS month

        FROM bounds

      ),

      monthly_counts AS (

        SELECT

          DATE_TRUNC(
            'month',
            created_at AT TIME ZONE 'Asia/Kolkata'
          ) AS month,

          COUNT(*)::INTEGER AS total,

          COUNT(*) FILTER (
            WHERE status = 'Resolved'
          )::INTEGER AS resolved

        FROM cohort

        GROUP BY 1

      ),

      monthly_trends AS (

        SELECT

          TO_CHAR(m.month, 'YYYY-MM') AS month,

          COALESCE(c.total, 0) AS total,

          COALESCE(c.resolved, 0) AS resolved

        FROM month_series m

        LEFT JOIN monthly_counts c
          ON c.month = m.month

      )

      SELECT JSONB_BUILD_OBJECT(

        'summary',

        (
          SELECT TO_JSONB(s)
          FROM summary s
        ),

        'statusDistribution',

        COALESCE(

          (
            SELECT JSONB_AGG(
              TO_JSONB(s)
              ORDER BY s.total DESC
            )

            FROM status_distribution s
          ),

          '[]'::JSONB

        ),

        'serviceDistribution',

        COALESCE(

          (
            SELECT JSONB_AGG(
              TO_JSONB(s)
              ORDER BY s.total DESC
            )

            FROM service_distribution s
          ),

          '[]'::JSONB

        ),

        'companyDistribution',

        COALESCE(

          (
            SELECT JSONB_AGG(
              TO_JSONB(c)
              ORDER BY c.total DESC, c.company_name
            )

            FROM company_distribution c
          ),

          '[]'::JSONB

        ),

        'monthlyTrends',

        COALESCE(

          (
            SELECT JSONB_AGG(
              TO_JSONB(m)
              ORDER BY m.month
            )

            FROM monthly_trends m
          ),

          '[]'::JSONB

        ),

        'period',

        (
          SELECT TO_JSONB(b)
          FROM bounds b
        )

      ) AS analytics

    `, [days]);

    const analytics = result.rows[0].analytics;

    const total = Number(
      analytics.summary.total || 0
    );

    const resolved = Number(
      analytics.summary.resolved || 0
    );

    analytics.summary.resolution_rate =
      total > 0
        ? Math.round((resolved / total) * 1000) / 10
        : null;

    return res.json(analytics);

  } catch (error) {

    console.error(
      'Analytics dashboard error:',
      error.message
    );

    return res.status(500).json({
      message: 'Could not load analytics dashboard.'
    });

  }

});
router.use(
  '/company-performance',
  require('./companyPerformance')
);
router.use(
  '/service-reliability',
  require('./serviceReliability')
);
module.exports = router;