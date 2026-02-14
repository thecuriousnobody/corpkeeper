const { v4: uuidv4 } = require('uuid');
const db = require('../models/db');
const {
  stateRules,
  federalRequirements,
  governanceRequirements,
} = require('../data/complianceRules');

/**
 * Calculate the actual due date for a compliance event based on the rule's dueDate format.
 *
 * Supported formats:
 *   "anniversary"   - use business.formationDate month/day in the target year
 *   "MM-DD"         - fixed date (e.g., "04-15" = April 15)
 *   "month-end:MM"  - last day of the given month
 *   "first-day:MM"  - first day of the given month
 *
 * If the calculated date has already passed this year, it returns the date for next year.
 */
function calculateDueDate(dueDateFormat, business) {
  const now = new Date();
  const currentYear = now.getFullYear();

  if (!dueDateFormat) {
    return null;
  }

  let dueDate;

  if (dueDateFormat === 'anniversary') {
    if (!business.formationDate) {
      // Default to end of current year if no formation date
      return new Date(currentYear, 11, 31);
    }
    const formation = new Date(business.formationDate);
    const month = formation.getMonth();
    const day = formation.getDate();
    dueDate = new Date(currentYear, month, day);
  } else if (dueDateFormat.startsWith('month-end:')) {
    const month = parseInt(dueDateFormat.split(':')[1], 10) - 1; // 0-indexed
    // Last day of the month: go to first day of next month, subtract 1 day
    dueDate = new Date(currentYear, month + 1, 0);
  } else if (dueDateFormat.startsWith('first-day:')) {
    const month = parseInt(dueDateFormat.split(':')[1], 10) - 1;
    dueDate = new Date(currentYear, month, 1);
  } else {
    // "MM-DD" format
    const parts = dueDateFormat.split('-');
    if (parts.length === 2) {
      const month = parseInt(parts[0], 10) - 1;
      const day = parseInt(parts[1], 10);
      dueDate = new Date(currentYear, month, day);
    } else {
      return null;
    }
  }

  // If the due date has already passed this year, schedule for next year
  if (dueDate < now) {
    dueDate.setFullYear(dueDate.getFullYear() + 1);
  }

  return dueDate;
}

/**
 * Generate all compliance events for a given business.
 * Looks up state rules, federal requirements, and governance requirements.
 * Returns an array of event objects ready to be inserted into the database.
 */
function generateComplianceEvents(business) {
  const events = [];
  const stateCode = business.stateOfFormation;
  const entityType = business.entityType;
  const stateRule = stateRules[stateCode];

  // --- State: Annual Report ---
  if (stateRule && stateRule.annualReport && stateRule.annualReport.required) {
    const ar = stateRule.annualReport;
    if (ar.entityTypes && ar.entityTypes.includes(entityType)) {
      const dueDate = calculateDueDate(ar.dueDate, business);
      const fee = ar.fee ? (ar.fee[entityType] || ar.fee.Corporation || 0) : 0;

      events.push({
        eventId: uuidv4(),
        businessId: business._id,
        title: `${stateRule.name} Annual Report`,
        description: `File ${ar.frequency} report with ${stateRule.name} Secretary of State. ${ar.notes || ''}`.trim(),
        dueDate: dueDate ? dueDate.toISOString() : null,
        category: 'state',
        status: 'pending',
        source: `${stateCode}-annual-report`,
        fee: fee,
        filingUrl: ar.filingUrl || null,
        notes: ar.notes || '',
        createdAt: new Date().toISOString(),
      });
    }
  }

  // --- State: Franchise Tax ---
  if (stateRule && stateRule.franchiseTax && stateRule.franchiseTax.required) {
    const ft = stateRule.franchiseTax;
    const dueDate = calculateDueDate(ft.dueDate, business);

    events.push({
      eventId: uuidv4(),
      businessId: business._id,
      title: `${stateRule.name} ${ft.name || 'Franchise Tax'}`,
      description: `${ft.feeStructure || ''} ${ft.notes || ''}`.trim(),
      dueDate: dueDate ? dueDate.toISOString() : null,
      category: 'state',
      status: 'pending',
      source: `${stateCode}-franchise-tax`,
      fee: ft.feeStructure || 'Varies',
      filingUrl: null,
      notes: ft.notes || '',
      createdAt: new Date().toISOString(),
    });
  }

  // --- State: Other requirements ---
  if (stateRule && stateRule.other && stateRule.other.length > 0) {
    for (const otherReq of stateRule.other) {
      // Only include if the entity type matches (or if no entityTypes filter)
      if (otherReq.entityTypes && !otherReq.entityTypes.includes(entityType)) {
        continue;
      }

      // Skip one-time requirements (they aren't recurring calendar events)
      if (otherReq.frequency === 'one-time') {
        continue;
      }
      // Skip decennial or non-standard frequencies
      if (otherReq.frequency === 'decennial' || otherReq.frequency === 'none') {
        continue;
      }

      const dueDate = otherReq.dueDate ? calculateDueDate(otherReq.dueDate, business) : null;

      events.push({
        eventId: uuidv4(),
        businessId: business._id,
        title: `${stateRule.name} - ${otherReq.name}`,
        description: otherReq.description || '',
        dueDate: dueDate ? dueDate.toISOString() : null,
        category: 'state',
        status: 'pending',
        source: `${stateCode}-other-${otherReq.name.toLowerCase().replace(/\s+/g, '-')}`,
        fee: otherReq.fee || 0,
        filingUrl: null,
        notes: otherReq.notes || '',
        createdAt: new Date().toISOString(),
      });
    }
  }

  // --- Federal Requirements ---
  for (const fedReq of federalRequirements) {
    if (fedReq.entityTypes && !fedReq.entityTypes.includes(entityType)) {
      continue;
    }

    // Skip one-time requirements (like BOI report) for recurring generation
    if (fedReq.frequency === 'one-time') {
      continue;
    }

    // Use entity-specific due date if available
    let dueDateStr = fedReq.dueDate;
    if (fedReq.dueDateByEntity && fedReq.dueDateByEntity[entityType]) {
      dueDateStr = fedReq.dueDateByEntity[entityType];
    }

    const dueDate = calculateDueDate(dueDateStr, business);

    events.push({
      eventId: uuidv4(),
      businessId: business._id,
      title: fedReq.name,
      description: `${fedReq.description} ${fedReq.notes || ''}`.trim(),
      dueDate: dueDate ? dueDate.toISOString() : null,
      category: 'federal',
      status: 'pending',
      source: fedReq.id,
      fee: 0,
      filingUrl: null,
      notes: fedReq.notes || '',
      createdAt: new Date().toISOString(),
    });
  }

  // --- Governance Requirements ---
  for (const govReq of governanceRequirements) {
    if (govReq.entityTypes && !govReq.entityTypes.includes(entityType)) {
      continue;
    }

    // Governance events don't have fixed due dates -- set to end of fiscal year
    // or default to December 31
    let dueDate;
    if (business.fiscalYearEnd) {
      const fyMonth = parseInt(business.fiscalYearEnd, 10) - 1; // 0-indexed
      const currentYear = new Date().getFullYear();
      // Last day of fiscal year-end month
      dueDate = new Date(currentYear, fyMonth + 1, 0);
      if (dueDate < new Date()) {
        dueDate.setFullYear(dueDate.getFullYear() + 1);
      }
    } else {
      const currentYear = new Date().getFullYear();
      dueDate = new Date(currentYear, 11, 31);
      if (dueDate < new Date()) {
        dueDate.setFullYear(dueDate.getFullYear() + 1);
      }
    }

    events.push({
      eventId: uuidv4(),
      businessId: business._id,
      title: govReq.name,
      description: `${govReq.description} ${govReq.notes || ''}`.trim(),
      dueDate: dueDate.toISOString(),
      category: 'governance',
      status: 'pending',
      source: govReq.id,
      fee: 0,
      filingUrl: null,
      notes: govReq.notes || '',
      createdAt: new Date().toISOString(),
    });
  }

  return events;
}

/**
 * Get all upcoming compliance events for a user across all their businesses.
 * @param {string} userId - The user's ID
 * @param {number} days - Number of days ahead to look (default 90)
 * @returns {Promise<Array>} Array of upcoming events
 */
async function getUpcomingEvents(userId, days = 90) {
  // Find all businesses owned by this user
  const userBusinesses = await db.businesses.find({ userId });

  if (userBusinesses.length === 0) {
    return [];
  }

  const businessIds = userBusinesses.map((b) => b._id);

  // Calculate the date range
  const now = new Date();
  const futureDate = new Date();
  futureDate.setDate(futureDate.getDate() + days);

  // Get all events for these businesses
  const allEvents = await db.complianceEvents.find({
    businessId: { $in: businessIds },
  });

  // Filter to upcoming events within the date range
  const upcomingEvents = allEvents.filter((event) => {
    if (!event.dueDate) return false;
    const eventDate = new Date(event.dueDate);
    return eventDate >= now && eventDate <= futureDate;
  });

  // Sort by due date ascending
  upcomingEvents.sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));

  // Attach business name to each event for display
  const businessMap = {};
  for (const biz of userBusinesses) {
    businessMap[biz._id] = biz.name;
  }

  return upcomingEvents.map((event) => ({
    ...event,
    businessName: businessMap[event.businessId] || 'Unknown Business',
  }));
}

/**
 * Check for overdue events and mark them as overdue.
 * Events that are past their due date and not completed will be marked overdue.
 * @returns {Promise<number>} Number of events marked as overdue
 */
async function checkOverdueEvents() {
  const now = new Date().toISOString();

  // Find all events that are pending and past due
  const overdueEvents = await db.complianceEvents.find({
    status: 'pending',
    dueDate: { $lt: now },
  });

  let count = 0;
  for (const event of overdueEvents) {
    await db.complianceEvents.update(
      { _id: event._id },
      { $set: { status: 'overdue', updatedAt: new Date().toISOString() } }
    );
    count++;
  }

  return count;
}

module.exports = {
  generateComplianceEvents,
  getUpcomingEvents,
  checkOverdueEvents,
  calculateDueDate,
};
