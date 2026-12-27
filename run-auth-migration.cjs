require('dotenv').config();
const fs = require('fs');
const path = require('path');
const pool = require('./src/config/db');
async function run() {
  const sqlPath = path.resolve(__dirname, '..', 'database', 'auth-migration.sql');
  if (!fs.existsSync(sqlPath)) {
    throw new Error('Migration SQL file nahi mili: ' + sqlPath);
  }
  try {
    const sql = fs.readFileSync(sqlPath, 'utf8');
    await pool.query(sql);
    console.log('SUCCESS: ParcelRakshak authentication migration complete!');
  } finally {
    await pool.end();
  }
}
run().catch(error => {
  console.error('MIGRATION FAILED:', error.message);
  process.exitCode = 1;
});
