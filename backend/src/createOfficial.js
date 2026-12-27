require('dotenv').config();
const bcrypt = require('bcryptjs');
const { randomBytes } = require('crypto');
const pool = require('./config/db');
(async () => {
  const name=String(process.env.OFFICIAL_NAME||'').trim();
  const email=String(process.env.OFFICIAL_EMAIL||'').trim().toLowerCase();
  const mobile=String(process.env.OFFICIAL_MOBILE||'').trim();
  const password=process.env.OFFICIAL_PASSWORD||'';
  if(!name||!email||!mobile||password.length<12) throw new Error('Set OFFICIAL_NAME, OFFICIAL_EMAIL, OFFICIAL_MOBILE and OFFICIAL_PASSWORD (minimum 12 characters) in backend/.env.');
  const hash=await bcrypt.hash(password,12);
  const userId=`PRO-${randomBytes(4).toString('hex').toUpperCase()}`;
  await pool.query(`INSERT INTO users(user_id,full_name,email,mobile,password_hash,role) VALUES($1,$2,$3,$4,$5,'official') ON CONFLICT(email) DO UPDATE SET full_name=EXCLUDED.full_name,mobile=EXCLUDED.mobile,password_hash=EXCLUDED.password_hash,role='official',is_active=true,updated_at=NOW()`,[userId,name,email,mobile,hash]);
  console.log('Official account created/updated for:',email);
})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>pool.end());
