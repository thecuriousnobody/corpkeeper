import React from 'react';
import { useNavigate } from 'react-router-dom';
import './BusinessCard.css';

const STATE_NAMES = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California',
  CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia',
  HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa',
  KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri',
  MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey',
  NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio',
  OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina',
  SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont',
  VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
  DC: 'District of Columbia',
};

const formatDate = (dateStr) => {
  if (!dateStr) return null;
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const getDaysUntil = (dateStr) => {
  if (!dateStr) return null;
  const now = new Date();
  const date = new Date(dateStr);
  const diff = Math.ceil((date - now) / (1000 * 60 * 60 * 24));
  return diff;
};

const BusinessCard = ({ business, nextDeadline }) => {
  const navigate = useNavigate();

  const daysUntil = nextDeadline ? getDaysUntil(nextDeadline.dueDate) : null;
  let deadlineClass = '';
  if (daysUntil !== null) {
    if (daysUntil < 0) deadlineClass = 'deadline-overdue';
    else if (daysUntil <= 30) deadlineClass = 'deadline-soon';
    else deadlineClass = 'deadline-ok';
  }

  return (
    <div
      className="business-card card"
      onClick={() => navigate(`/business/${business._id}`)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && navigate(`/business/${business._id}`)}
    >
      <div className="business-card-header">
        <h3 className="business-card-name">{business.name}</h3>
        <div className="business-card-badges">
          <span className="badge badge-primary">{business.entityType}</span>
          <span className="badge badge-gray">{STATE_NAMES[business.stateOfFormation] || business.stateOfFormation}</span>
        </div>
      </div>

      {nextDeadline ? (
        <div className={`business-card-deadline ${deadlineClass}`}>
          <div className="deadline-label">Next deadline</div>
          <div className="deadline-title">{nextDeadline.title}</div>
          <div className="deadline-date">
            {formatDate(nextDeadline.dueDate)}
            {daysUntil !== null && (
              <span className="deadline-days">
                {daysUntil < 0
                  ? `${Math.abs(daysUntil)} days overdue`
                  : daysUntil === 0
                  ? 'Due today'
                  : `${daysUntil} days`}
              </span>
            )}
          </div>
        </div>
      ) : (
        <div className="business-card-deadline deadline-ok">
          <div className="deadline-label">No upcoming deadlines</div>
        </div>
      )}

      <div className="business-card-footer">
        <span className="business-card-view">View details</span>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="M6 12l4-4-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </div>
    </div>
  );
};

export default BusinessCard;
