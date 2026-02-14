const express = require('express');
const auth = require('../middleware/auth');
const db = require('../models/db');
const { generateComplianceEvents } = require('../services/complianceService');

const router = express.Router();

// All routes in this file require authentication
router.use(auth);

/**
 * POST /api/businesses
 * Create a new business.
 * Body: { name, ein, entityType, stateOfFormation, formationDate, registeredAgentName,
 *         registeredAgentAddress, fiscalYearEnd, members, notes }
 * Returns: { business, complianceEventsCount }
 */
router.post('/', async (req, res) => {
  try {
    const {
      name,
      ein,
      entityType,
      stateOfFormation,
      formationDate,
      registeredAgentName,
      registeredAgentAddress,
      fiscalYearEnd,
      members,
      notes,
    } = req.body;

    // Validate required fields
    if (!name || !entityType || !stateOfFormation) {
      return res.status(400).json({
        error: 'Name, entity type, and state of formation are required.',
      });
    }

    // Validate entity type
    const validEntityTypes = ['LLC', 'S-Corp', 'C-Corp', 'Corporation', 'Nonprofit'];
    if (!validEntityTypes.includes(entityType)) {
      return res.status(400).json({
        error: `Invalid entity type. Must be one of: ${validEntityTypes.join(', ')}`,
      });
    }

    // Validate state of formation (2-letter code)
    if (stateOfFormation.length !== 2) {
      return res.status(400).json({
        error: 'State of formation must be a 2-letter state code (e.g., CA, NY, TX).',
      });
    }

    // Create the business
    const business = await db.businesses.insert({
      userId: req.user._id,
      name,
      ein: ein || null,
      entityType,
      stateOfFormation: stateOfFormation.toUpperCase(),
      formationDate: formationDate || null,
      registeredAgentName: registeredAgentName || null,
      registeredAgentAddress: registeredAgentAddress || null,
      fiscalYearEnd: fiscalYearEnd || 12, // Default to December
      members: members || [],
      notes: notes || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Auto-generate compliance events
    const events = generateComplianceEvents(business);
    let complianceEventsCount = 0;

    if (events.length > 0) {
      for (const event of events) {
        await db.complianceEvents.insert(event);
      }
      complianceEventsCount = events.length;
    }

    return res.status(201).json({
      business,
      complianceEventsCount,
    });
  } catch (error) {
    console.error('Create business error:', error);
    return res.status(500).json({ error: 'Server error creating business.' });
  }
});

/**
 * GET /api/businesses
 * List all businesses for the current user.
 * Returns: { businesses }
 */
router.get('/', async (req, res) => {
  try {
    const businesses = await db.businesses.find({ userId: req.user._id });

    // Sort by name
    businesses.sort((a, b) => a.name.localeCompare(b.name));

    return res.json({ businesses });
  } catch (error) {
    console.error('List businesses error:', error);
    return res.status(500).json({ error: 'Server error fetching businesses.' });
  }
});

/**
 * GET /api/businesses/:id
 * Get a single business by ID.
 * Returns: { business }
 */
router.get('/:id', async (req, res) => {
  try {
    const business = await db.businesses.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!business) {
      return res.status(404).json({ error: 'Business not found.' });
    }

    return res.json({ business });
  } catch (error) {
    console.error('Get business error:', error);
    return res.status(500).json({ error: 'Server error fetching business.' });
  }
});

/**
 * PUT /api/businesses/:id
 * Update a business.
 * Body: any subset of business fields
 * Returns: { business }
 */
router.put('/:id', async (req, res) => {
  try {
    // Verify the business exists and belongs to the user
    const existing = await db.businesses.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!existing) {
      return res.status(404).json({ error: 'Business not found.' });
    }

    // Build update object from allowed fields
    const allowedFields = [
      'name', 'ein', 'entityType', 'stateOfFormation', 'formationDate',
      'registeredAgentName', 'registeredAgentAddress', 'fiscalYearEnd',
      'members', 'notes',
    ];

    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    // Validate entity type if being updated
    if (updates.entityType) {
      const validEntityTypes = ['LLC', 'S-Corp', 'C-Corp', 'Corporation', 'Nonprofit'];
      if (!validEntityTypes.includes(updates.entityType)) {
        return res.status(400).json({
          error: `Invalid entity type. Must be one of: ${validEntityTypes.join(', ')}`,
        });
      }
    }

    // Validate state if being updated
    if (updates.stateOfFormation) {
      if (updates.stateOfFormation.length !== 2) {
        return res.status(400).json({
          error: 'State of formation must be a 2-letter state code.',
        });
      }
      updates.stateOfFormation = updates.stateOfFormation.toUpperCase();
    }

    updates.updatedAt = new Date().toISOString();

    const numUpdated = await db.businesses.update(
      { _id: req.params.id },
      { $set: updates }
    );

    if (numUpdated === 0) {
      return res.status(500).json({ error: 'Failed to update business.' });
    }

    const updatedBusiness = await db.businesses.findOne({ _id: req.params.id });

    return res.json({ business: updatedBusiness });
  } catch (error) {
    console.error('Update business error:', error);
    return res.status(500).json({ error: 'Server error updating business.' });
  }
});

/**
 * DELETE /api/businesses/:id
 * Delete a business and its associated documents and compliance events.
 * Returns: { message, deletedDocuments, deletedEvents }
 */
router.delete('/:id', async (req, res) => {
  try {
    // Verify the business exists and belongs to the user
    const business = await db.businesses.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!business) {
      return res.status(404).json({ error: 'Business not found.' });
    }

    // Delete associated compliance events
    const deletedEvents = await db.complianceEvents.remove(
      { businessId: req.params.id },
      { multi: true }
    );

    // Delete associated documents (metadata only -- files on disk remain for safety)
    const deletedDocuments = await db.documents.remove(
      { businessId: req.params.id },
      { multi: true }
    );

    // Delete the business itself
    await db.businesses.remove({ _id: req.params.id });

    return res.json({
      message: 'Business and associated data deleted successfully.',
      deletedDocuments,
      deletedEvents,
    });
  } catch (error) {
    console.error('Delete business error:', error);
    return res.status(500).json({ error: 'Server error deleting business.' });
  }
});

module.exports = router;
