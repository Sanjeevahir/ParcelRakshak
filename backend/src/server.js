require('dotenv').config();

const express = require('express');
const cors = require('cors');
const pool = require('./config/db');
const complaintRoutes = require('./routes/complaints');
const authRoutes = require('./routes/auth');
const profileRoutes = require('./routes/profile');
const { applySecurity } = require('./middleware/security');
const app = express();
applySecurity(app);
const PORT = Number(process.env.PORT || 5000);
const {
  mountProductionFrontend
} = require('./config/productionFrontend');

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173'
}));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({
      status: 'ok',
      message: 'ParcelRakshak API and database are connected.'
    });
  } catch (error) {
    res.status(503).json({
      status: 'error',
      message: 'API is running, but database connection failed.'
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/complaints', complaintRoutes);
mountProductionFrontend(app);
app.use((_req, res) => {
  res.status(404).json({ message: 'API route not found.' });
});

app.listen(PORT, () => {
  console.log(`ParcelRakshak backend running at http://localhost:${PORT}`);
});
