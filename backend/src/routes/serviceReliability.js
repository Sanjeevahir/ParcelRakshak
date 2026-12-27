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

router.get('/', async (req, res) => {

  const days = Number(req.query.days || 90);

  if (![7, 30, 90, 180, 365].includes(days)) {

    return res.status(400).json({
      message: 'Invalid date range.'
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

      services(service_type) AS (

        VALUES

          ('ecommerce'),

          ('courier'),

          ('india_post')

      ),

      issue_map(english, hindi, issue_key) AS (

        VALUES

          (
            'delivery delayed',
            'डिलीवरी में देरी',
            'Delivery Delayed'
          ),

          (
            'wrong delivery address / location',
            'गलत डिलीवरी पता / जगह',
            'Wrong Delivery'
          ),

          (
            'address or phone correction request',
            'पता या मोबाइल सुधार का अनुरोध',
            'Contact Correction'
          ),

          (
            'order cancellation problem',
            'ऑर्डर कैंसिल करने में समस्या',
            'Cancellation'
          ),

          (
            'parcel lost',
            'पार्सल खो गया',
            'Parcel Lost'
          ),

          (
            'parcel damaged or tampered',
            'पार्सल खराब या छेड़छाड़ हुआ',
            'Parcel Damaged'
          ),

          (
            'wrong or missing item',
            'गलत या सामान गायब',
            'Wrong or Missing Item'
          ),

          (
            'delivery agent behaviour',
            'डिलीवरी एजेंट का व्यवहार',
            'Agent Behaviour'
          ),

          (
            'false delivery attempt',
            'बिना आए डिलीवरी प्रयास दिखाना',
            'False Delivery Attempt'
          ),

          (
            'other',
            'अन्य',
            'Other'
          )

      ),

      classified AS (

        SELECT

          c.id,

          c.service_type,

          c.status,

          c.created_at,

          COALESCE(
            m.issue_key,
            'Unclassified'
          ) AS issue_category

        FROM complaints c

        CROSS JOIN bounds b

        LEFT JOIN issue_map m

          ON LOWER(TRIM(c.issue_type)) = m.english

          OR TRIM(c.issue_type) = m.hindi

        WHERE c.created_at >= b.start_at

          AND c.created_at <= b.end_at

          AND c.service_type IN (
            'ecommerce',
            'courier',
            'india_post'
          )

      ),

      service_stats AS (

        SELECT

          s.service_type,

          COUNT(c.id)::INTEGER AS total,

          COUNT(c.id) FILTER (

            WHERE c.status = 'Resolved'

          )::INTEGER AS resolved,

          COUNT(c.id) FILTER (

            WHERE c.status NOT IN (
              'Resolved',
              'Closed',
              'Rejected'
            )

          )::INTEGER AS open,

          COUNT(c.id) FILTER (

            WHERE c.status = 'Closed'

          )::INTEGER AS closed,

          COUNT(c.id) FILTER (

            WHERE c.status = 'Rejected'

          )::INTEGER AS rejected,

          COUNT(c.id) FILTER (

            WHERE c.issue_category = 'Delivery Delayed'

          )::INTEGER AS delayed,

          COUNT(c.id) FILTER (

            WHERE c.issue_category = 'Parcel Lost'

          )::INTEGER AS lost,

          COUNT(c.id) FILTER (

            WHERE c.issue_category = 'Parcel Damaged'

          )::INTEGER AS damaged,

          COUNT(c.id) FILTER (

            WHERE c.issue_category = 'Wrong Delivery'

          )::INTEGER AS wrong_delivery,

          COUNT(c.id) FILTER (

            WHERE c.issue_category = 'False Delivery Attempt'

          )::INTEGER AS false_attempt,

          COUNT(c.id) FILTER (

            WHERE c.issue_category = 'Agent Behaviour'

          )::INTEGER AS agent_behaviour

        FROM services s

        LEFT JOIN classified c
          ON c.service_type = s.service_type

        GROUP BY s.service_type

      ),

      issue_frequency AS (

        SELECT

          service_type,

          issue_category,

          COUNT(*)::INTEGER AS total

        FROM classified

        GROUP BY
          service_type,
          issue_category

      ),

      monthly_counts AS (

        SELECT

          service_type,

          DATE_TRUNC(
            'month',
            created_at AT TIME ZONE 'Asia/Kolkata'
          ) AS month,

          COUNT(*)::INTEGER AS total,

          COUNT(*) FILTER (

            WHERE status = 'Resolved'

          )::INTEGER AS resolved

        FROM classified

        GROUP BY 1, 2

      ),

      month_series AS (

        SELECT GENERATE_SERIES(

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

      monthly_trends AS (

        SELECT

          s.service_type,

          TO_CHAR(m.month, 'YYYY-MM') AS month,

          COALESCE(c.total, 0) AS total,

          COALESCE(c.resolved, 0) AS resolved

        FROM services s

        CROSS JOIN month_series m

        LEFT JOIN monthly_counts c

          ON c.service_type = s.service_type

          AND c.month = m.month

      )

      SELECT JSONB_BUILD_OBJECT(

        'services',

        (
          SELECT JSONB_AGG(
            TO_JSONB(s)
            ORDER BY s.service_type
          )

          FROM service_stats s
        ),

        'issueFrequency',

        COALESCE(

          (
            SELECT JSONB_AGG(
              TO_JSONB(i)
              ORDER BY i.total DESC
            )

            FROM issue_frequency i
          ),

          '[]'::JSONB

        ),

        'monthlyTrends',

        COALESCE(

          (
            SELECT JSONB_AGG(
              TO_JSONB(m)
              ORDER BY m.month, m.service_type
            )

            FROM monthly_trends m
          ),

          '[]'::JSONB

        )

      ) AS reliability

    `, [days]);

    const data = result.rows[0].reliability;

    data.services = data.services.map(service => ({

      ...service,

      resolution_rate:

        service.total > 0

          ? Math.round(
              service.resolved /
              service.total * 1000
            ) / 10

          : null

    }));

    data.days = days;

    return res.json(data);

  } catch (error) {

    console.error(
      'Service reliability error:',
      error.message
    );

    return res.status(500).json({
      message: 'Could not load service reliability reports.'
    });

  }

});

module.exports = router;