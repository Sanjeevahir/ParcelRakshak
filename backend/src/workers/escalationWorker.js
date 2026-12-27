require('dotenv').config();

const pool = require('../config/db');

const CHECK_INTERVAL = 60 * 1000;

let stopping = false;
let timer = null;

async function checkOverdueAssignments() {

  if (stopping) return;

  try {

    const result = await pool.query(`
      SELECT
        public.pr_escalate_overdue_test_assignments()
          AS escalated_count
    `);

    const count = Number(
      result.rows[0].escalated_count || 0
    );

    console.log(
      `[${new Date().toLocaleString('en-IN')}] ` +
      `Escalation check completed. ` +
      `Escalated assignments: ${count}`
    );

  } catch (error) {

    console.error(
      'Escalation worker error:',
      error.message
    );

  } finally {

    if (!stopping) {

      timer = setTimeout(
        checkOverdueAssignments,
        CHECK_INTERVAL
      );

    }

  }

}

async function shutdown() {

  if (stopping) return;

  stopping = true;

  if (timer) {
    clearTimeout(timer);
  }

  console.log('Stopping escalation worker...');

  try {
    await pool.end();
  } catch (error) {
    console.error(error.message);
  }

  process.exit(0);

}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

console.log(
  'ParcelRakshak automatic escalation worker started.'
);

console.log(
  'Checking overdue test assignments every 60 seconds.'
);

checkOverdueAssignments();