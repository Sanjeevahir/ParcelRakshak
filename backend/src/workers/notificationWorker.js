
require('dotenv').config();

const nodemailer = require('nodemailer');
const pool = require('../config/db');

const MAX_ATTEMPTS = 3;
const CHECK_INTERVAL = 5000;

const requiredVariables = [
  'SMTP_HOST',
  'SMTP_USER',
  'SMTP_PASS'
];

if (requiredVariables.some(name => !process.env[name])) {
  console.error('SMTP configuration is incomplete.');
  process.exit(1);
}

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),

  secure:
    String(process.env.SMTP_SECURE).toLowerCase() === 'true',

  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  },

  connectionTimeout: 15000,
  greetingTimeout: 15000,
  socketTimeout: 30000
});

const sender =
  process.env.SMTP_FROM ||
  process.env.SMTP_FROM_EMAIL ||
  process.env.SMTP_USER;

let running = true;

const sleep = ms =>
  new Promise(resolve => setTimeout(resolve, ms));

// Recover notifications interrupted by a worker restart
async function recoverNotifications() {
  await pool.query(`
    UPDATE email_notifications
    SET status = 'Failed',
        error_message = 'Previous delivery attempt interrupted.'
    WHERE status = 'Processing'
      AND (
        last_attempt_at IS NULL
        OR last_attempt_at < NOW() - INTERVAL '10 minutes'
      )
  `);
}

// Claim one pending notification
async function getNextNotification() {
  const result = await pool.query(
    `WITH next_notification AS (
       SELECT id
       FROM email_notifications
       WHERE status IN ('Pending', 'Failed')
         AND attempts < $1
         AND (
           last_attempt_at IS NULL
           OR last_attempt_at < NOW() - INTERVAL '1 minute'
         )
       ORDER BY created_at ASC, id ASC
       FOR UPDATE SKIP LOCKED
       LIMIT 1
     )
     UPDATE email_notifications n
     SET status = 'Processing',
         attempts = n.attempts + 1,
         last_attempt_at = NOW()
     FROM next_notification
     WHERE n.id = next_notification.id
     RETURNING n.*`,
    [MAX_ATTEMPTS]
  );

  return result.rows[0] || null;
}

// Confirm that the notification still belongs to the account owner
async function validateRecipient(notification) {
  const result = await pool.query(
    `SELECT u.email
     FROM complaints c
     JOIN users u ON u.id = c.user_id
     WHERE c.id = $1`,
    [notification.complaint_id]
  );

  const currentEmail = result.rows[0]?.email?.trim();

  return Boolean(
    currentEmail &&
    currentEmail === notification.recipient_email &&
    /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(currentEmail)
  );
}

async function sendNotification(notification) {
  const valid = await validateRecipient(notification);

  if (!valid) {
    await pool.query(
      `UPDATE email_notifications
       SET status = 'Failed',
           attempts = $1,
           error_message = 'Recipient email is invalid or changed.'
       WHERE id = $2`,
      [MAX_ATTEMPTS, notification.id]
    );

    return;
  }

  try {
    const result = await transporter.sendMail({
      from: sender,
      to: notification.recipient_email,
      subject: notification.subject,
      text: notification.message
    });

    if (!result.accepted?.length) {
      throw new Error('SMTP did not accept recipient.');
    }

  } catch (error) {
    const errorCode = String(
      error.code || 'SMTP_SEND_FAILED'
    ).slice(0, 100);

    await pool.query(
      `UPDATE email_notifications
       SET status = 'Failed',
           error_message = $1
       WHERE id = $2`,
      [errorCode, notification.id]
    );

    console.error(
      `Notification ${notification.id} failed: ${errorCode}`
    );

    return;
  }

  await pool.query(
    `UPDATE email_notifications
     SET status = 'Sent',
         sent_at = NOW(),
         error_message = NULL
     WHERE id = $1`,
    [notification.id]
  );

  console.log(
    `Notification ${notification.id} accepted by SMTP.`
  );
}

async function startWorker() {
  try {
    await transporter.verify();

    console.log('ParcelRakshak SMTP connection successful.');
    console.log('ParcelRakshak email notification worker started.');

    while (running) {
      try {
        await recoverNotifications();

        const notification = await getNextNotification();

        if (notification) {
          await sendNotification(notification);
          await sleep(1000);
        } else {
          await sleep(CHECK_INTERVAL);
        }

      } catch (error) {
        console.error(
          'Notification worker error:',
          error.code || 'WORKER_ERROR'
        );

        await sleep(CHECK_INTERVAL);
      }
    }

  } catch (error) {
    console.error(
      'Could not start email worker:',
      error.code || 'SMTP_CONNECTION_FAILED'
    );

    process.exitCode = 1;

  } finally {
    await pool.end();
  }
}

process.on('SIGINT', () => {
  running = false;
});

process.on('SIGTERM', () => {
  running = false;
});

startWorker();
