const express = require('express');
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();
router.use(requireAuth);
router.get('/', async (req,res) => {
  try { const r = await pool.query('SELECT id,user_id,full_name,email,mobile,role,created_at FROM users WHERE id=$1 AND is_active=true',[req.user.id]); if(!r.rowCount) return res.status(404).json({message:'Account not found.'}); const u=r.rows[0]; res.json({user:{id:u.id,userId:u.user_id,name:u.full_name,email:u.email,mobile:u.mobile,role:u.role,createdAt:u.created_at}}); }
  catch(e){ console.error(e.message); res.status(500).json({message:'Could not load profile.'}); }
});
router.patch('/', async (req,res) => {
  const name=String(req.body?.fullName||'').trim(), mobile=String(req.body?.mobile||'').trim();
  if(name.length<2||name.length>100||!/^\+?[0-9\s-]{10,16}$/.test(mobile)) return res.status(400).json({message:'Enter a valid name and mobile number.'});
  try { const r=await pool.query('UPDATE users SET full_name=$1,mobile=$2,updated_at=NOW() WHERE id=$3 RETURNING id,user_id,full_name,email,mobile,role',[name,mobile,req.user.id]); const u=r.rows[0]; res.json({message:'Profile updated.',user:{id:u.id,userId:u.user_id,name:u.full_name,email:u.email,mobile:u.mobile,role:u.role}}); }
  catch(e){ if(e.code==='23505') return res.status(409).json({message:'Mobile number is already registered.'}); console.error(e.message); res.status(500).json({message:'Could not update profile.'}); }
});
module.exports=router;
