require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const cron = require('node-cron');

const authRoutes = require('./routes/auth');
const businessRoutes = require('./routes/businesses');
const complianceRoutes = require('./routes/compliance');
const documentRoutes = require('./routes/documents');
const { checkOverdueEvents, getUpcomingEvents } = require('./services/complianceService');
const db = require('./models/db');

const app = express();
const PORT = process.env.PORT || 5001;

// ---------------------
// Middleware
// ---------------------

// Enable CORS for all origins (tighten in production)
app.use(cors());

// Parse JSON request bodies
app.use(express.json());

// Parse URL-encoded request bodies
app.use(express.urlencoded({ extended: true }));

// ---------------------
// Routes
// ---------------------

app.use('/api/auth', authRoutes);
app.use('/api/businesses', businessRoutes);
app.use('/api/compliance', complianceRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/calendar', complianceRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// ---------------------
// Cron Jobs
// ---------------------

// Run daily at 8:00 AM to check for upcoming deadlines and overdue events
cron.schedule('0 8 * * *', async () => {
  console.log(`[${new Date().toISOString()}] Running daily compliance check...`);

  try {
    // Mark overdue events
    const overdueCount = await checkOverdueEvents();
    if (overdueCount > 0) {
      console.log(`  Marked ${overdueCount} event(s) as overdue.`);
    }

    // Log upcoming deadlines across all users
    const allUsers = await db.users.find({});
    for (const user of allUsers) {
      const upcoming = await getUpcomingEvents(user._id, 30);
      if (upcoming.length > 0) {
        console.log(`  User "${user.name}" (${user.email}) has ${upcoming.length} event(s) due in the next 30 days:`);
        for (const event of upcoming) {
          const dueDate = new Date(event.dueDate).toLocaleDateString();
          console.log(`    - [${dueDate}] ${event.title} (${event.businessName}) - ${event.status}`);
        }
      }
    }

    console.log(`[${new Date().toISOString()}] Daily compliance check complete.`);
  } catch (error) {
    console.error('Cron job error:', error);
  }
});

// ---------------------
// Error Handling
// ---------------------

// Handle multer errors
app.use((err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'File size exceeds the 50MB limit.' });
  }
  if (err.message && err.message.includes('File type')) {
    return res.status(400).json({ error: err.message });
  }
  console.error('Unhandled error:', err);
  return res.status(500).json({ error: 'Internal server error.' });
});

// Handle 404 for unmatched routes
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found.' });
});

// ---------------------
// Start Server
// ---------------------

app.listen(PORT, () => {
  console.log(`CorpKeeper API server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/api/health`);
});

module.exports = app;
