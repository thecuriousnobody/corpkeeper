const express = require('express');
const auth = require('../middleware/auth');
const db = require('../models/db');
const {
  generateComplianceEvents,
  getUpcomingEvents,
} = require('../services/complianceService');

const router = express.Router();

// All routes in this file require authentication
router.use(auth);

/**
 * GET /api/compliance/business/:businessId
 * Get all compliance events for a specific business.
 * Returns: { events }
 */
router.get('/business/:businessId', async (req, res) => {
  try {
    // Verify the business belongs to the user
    const business = await db.businesses.findOne({
      _id: req.params.businessId,
      userId: req.user._id,
    });

    if (!business) {
      return res.status(404).json({ error: 'Business not found.' });
    }

    const events = await db.complianceEvents.find({
      businessId: req.params.businessId,
    });

    // Sort by due date ascending
    events.sort((a, b) => {
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return new Date(a.dueDate) - new Date(b.dueDate);
    });

    return res.json({ events });
  } catch (error) {
    console.error('Get compliance events error:', error);
    return res.status(500).json({ error: 'Server error fetching compliance events.' });
  }
});

/**
 * GET /api/compliance/upcoming
 * Get all upcoming compliance events across all of the user's businesses.
 * Query params: days (default 90)
 * Returns: { events }
 */
router.get('/upcoming', async (req, res) => {
  try {
    const days = parseInt(req.query.days, 10) || 90;

    // Clamp to reasonable range
    const clampedDays = Math.min(Math.max(days, 1), 365);

    const events = await getUpcomingEvents(req.user._id, clampedDays);

    return res.json({ events, days: clampedDays });
  } catch (error) {
    console.error('Get upcoming events error:', error);
    return res.status(500).json({ error: 'Server error fetching upcoming events.' });
  }
});

/**
 * PUT /api/compliance/:id
 * Update a compliance event (mark as completed, add notes, snooze).
 * Body: { status, notes, snoozeDays }
 * Returns: { event }
 */
router.put('/:id', async (req, res) => {
  try {
    // Find the event
    const event = await db.complianceEvents.findOne({ _id: req.params.id });

    if (!event) {
      return res.status(404).json({ error: 'Compliance event not found.' });
    }

    // Verify the event's business belongs to the user
    const business = await db.businesses.findOne({
      _id: event.businessId,
      userId: req.user._id,
    });

    if (!business) {
      return res.status(404).json({ error: 'Compliance event not found.' });
    }

    const updates = {};

    // Update status if provided
    if (req.body.status) {
      const validStatuses = ['pending', 'completed', 'overdue'];
      if (!validStatuses.includes(req.body.status)) {
        return res.status(400).json({
          error: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
        });
      }
      updates.status = req.body.status;

      if (req.body.status === 'completed') {
        updates.completedAt = new Date().toISOString();
      }
    }

    // Update notes if provided
    if (req.body.notes !== undefined) {
      updates.notes = req.body.notes;
    }

    // Handle snooze: push the due date forward by N days
    if (req.body.snoozeDays) {
      const snoozeDays = parseInt(req.body.snoozeDays, 10);
      if (isNaN(snoozeDays) || snoozeDays < 1 || snoozeDays > 365) {
        return res.status(400).json({
          error: 'Snooze days must be a number between 1 and 365.',
        });
      }

      const currentDueDate = event.dueDate ? new Date(event.dueDate) : new Date();
      currentDueDate.setDate(currentDueDate.getDate() + snoozeDays);
      updates.dueDate = currentDueDate.toISOString();
      updates.status = 'pending'; // Reset to pending when snoozed
    }

    updates.updatedAt = new Date().toISOString();

    await db.complianceEvents.update(
      { _id: req.params.id },
      { $set: updates }
    );

    const updatedEvent = await db.complianceEvents.findOne({ _id: req.params.id });

    return res.json({ event: updatedEvent });
  } catch (error) {
    console.error('Update compliance event error:', error);
    return res.status(500).json({ error: 'Server error updating compliance event.' });
  }
});

/**
 * POST /api/compliance/refresh/:businessId
 * Re-generate compliance events for a business.
 * Useful after editing business info (entity type, state, formation date).
 * Deletes existing non-completed events and generates fresh ones.
 * Returns: { message, eventsGenerated }
 */
router.post('/refresh/:businessId', async (req, res) => {
  try {
    // Verify the business belongs to the user
    const business = await db.businesses.findOne({
      _id: req.params.businessId,
      userId: req.user._id,
    });

    if (!business) {
      return res.status(404).json({ error: 'Business not found.' });
    }

    // Remove existing non-completed events for this business
    // Keep completed events as historical records
    const deletedCount = await db.complianceEvents.remove(
      {
        businessId: req.params.businessId,
        status: { $ne: 'completed' },
      },
      { multi: true }
    );

    // Generate fresh compliance events
    const events = generateComplianceEvents(business);

    let insertedCount = 0;
    for (const event of events) {
      await db.complianceEvents.insert(event);
      insertedCount++;
    }

    return res.json({
      message: `Compliance events refreshed. Removed ${deletedCount} old events, generated ${insertedCount} new events.`,
      eventsRemoved: deletedCount,
      eventsGenerated: insertedCount,
    });
  } catch (error) {
    console.error('Refresh compliance events error:', error);
    return res.status(500).json({ error: 'Server error refreshing compliance events.' });
  }
});

module.exports = router;
