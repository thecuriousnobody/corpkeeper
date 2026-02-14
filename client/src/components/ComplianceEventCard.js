import React, { useState } from 'react';
import './ComplianceEventCard.css';

const formatDate = (dateStr) => {
  if (!dateStr) return 'No date set';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const getDaysUntil = (dateStr) => {
  if (!dateStr) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const date = new Date(dateStr);
  date.setHours(0, 0, 0, 0);
  return Math.ceil((date - now) / (1000 * 60 * 60 * 24));
};

const getCategoryLabel = (category) => {
  switch (category) {
    case 'state': return 'State';
    case 'federal': return 'Federal';
    case 'governance': return 'Governance';
    default: return category;
  }
};

const getStatusBadgeClass = (status) => {
  switch (status) {
    case 'completed': return 'badge-success';
    case 'overdue': return 'badge-danger';
    case 'pending': return 'badge-warning';
    default: return 'badge-gray';
  }
};

const ComplianceEventCard = ({ event, onMarkComplete, showBusinessName = false }) => {
  const [expanded, setExpanded] = useState(false);
  const [marking, setMarking] = useState(false);

  const daysUntil = getDaysUntil(event.dueDate);
  let urgencyClass = '';
  if (event.status === 'overdue' || (daysUntil !== null && daysUntil < 0)) {
    urgencyClass = 'event-overdue';
  } else if (daysUntil !== null && daysUntil <= 30) {
    urgencyClass = 'event-soon';
  }

  const handleMarkComplete = async () => {
    if (!onMarkComplete || marking) return;
    setMarking(true);
    try {
      await onMarkComplete(event._id || event.eventId);
    } catch (err) {
      console.error('Failed to mark complete:', err);
    } finally {
      setMarking(false);
    }
  };

  const formatFee = (fee) => {
    if (fee === null || fee === undefined || fee === 0) return null;
    if (typeof fee === 'string') return fee;
    return `$${Number(fee).toLocaleString()}`;
  };

  const daysLabel = () => {
    if (daysUntil === null) return null;
    if (daysUntil < 0) return `${Math.abs(daysUntil)} days overdue`;
    if (daysUntil === 0) return 'Due today';
    if (daysUntil === 1) return 'Due tomorrow';
    return `${daysUntil} days remaining`;
  };

  return (
    <div className={`compliance-event-card card ${urgencyClass} ${event.status === 'completed' ? 'event-completed' : ''}`}>
      <div className="event-card-main">
        <div className="event-card-left">
          <div className="event-card-header">
            <h4 className="event-card-title">{event.title}</h4>
            <div className="event-card-badges">
              <span className={`badge ${getStatusBadgeClass(event.status)}`}>
                {event.status}
              </span>
              <span className="badge badge-gray">
                {getCategoryLabel(event.category)}
              </span>
            </div>
          </div>

          {showBusinessName && event.businessName && (
            <div className="event-card-business">{event.businessName}</div>
          )}

          <div className="event-card-details">
            <div className="event-card-date">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                <path d="M12.667 2.667H3.333C2.597 2.667 2 3.264 2 4v9.333c0 .737.597 1.334 1.333 1.334h9.334c.736 0 1.333-.597 1.333-1.334V4c0-.736-.597-1.333-1.333-1.333zM10.667 1.333V4M5.333 1.333V4M2 6.667h12" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              <span>{formatDate(event.dueDate)}</span>
              {daysLabel() && (
                <span className="event-days-label">{daysLabel()}</span>
              )}
            </div>

            {formatFee(event.fee) && (
              <div className="event-card-fee">
                Fee: {formatFee(event.fee)}
              </div>
            )}
          </div>

          {event.filingUrl && (
            <a
              href={event.filingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="event-card-link"
              onClick={(e) => e.stopPropagation()}
            >
              Filing website
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
                <path d="M12 8.667V12.667A1.334 1.334 0 0110.667 14H3.333A1.334 1.334 0 012 12.667V5.333A1.334 1.334 0 013.333 4h4M10 2h4v4M6.667 9.333L14 2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </a>
          )}
        </div>

        <div className="event-card-right">
          {event.status !== 'completed' && onMarkComplete && (
            <button
              className="btn btn-success btn-sm"
              onClick={handleMarkComplete}
              disabled={marking}
            >
              {marking ? 'Saving...' : 'Mark Complete'}
            </button>
          )}
          <button
            className="event-expand-btn"
            onClick={() => setExpanded(!expanded)}
            aria-label={expanded ? 'Collapse' : 'Expand'}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              style={{ transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }}
            >
              <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        </div>
      </div>

      {expanded && (
        <div className="event-card-expanded">
          {event.description && (
            <div className="event-card-section">
              <div className="event-card-section-label">Description</div>
              <p>{event.description}</p>
            </div>
          )}
          {event.notes && (
            <div className="event-card-section">
              <div className="event-card-section-label">Notes</div>
              <p>{event.notes}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ComplianceEventCard;
