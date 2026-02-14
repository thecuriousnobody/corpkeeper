import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import ComplianceEventCard from '../components/ComplianceEventCard';
import DocumentUpload from '../components/DocumentUpload';
import * as api from '../services/api';
import './BusinessDetail.css';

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

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

const DOC_TYPE_LABELS = {
  'operating-agreement': 'Operating Agreement',
  'articles-of-incorporation': 'Articles of Incorporation',
  'bylaws': 'Bylaws',
  'meeting-minutes': 'Meeting Minutes',
  'tax-return': 'Tax Return',
  'annual-report': 'Annual Report',
  'formation-document': 'Formation Document',
  'other': 'Other',
};

const formatDate = (dateStr) => {
  if (!dateStr) return 'N/A';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const formatFullDate = (dateStr) => {
  if (!dateStr) return 'N/A';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
};

const BusinessDetail = ({ initialTab = 'overview' }) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [business, setBusiness] = useState(null);
  const [complianceEvents, setComplianceEvents] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [businessData, eventsData, docsData] = await Promise.allSettled([
        api.getBusiness(id),
        api.getComplianceEvents(id),
        api.getDocuments(id),
      ]);

      if (businessData.status === 'fulfilled') {
        setBusiness(businessData.value.business || businessData.value);
      } else {
        setError('Failed to load business details.');
        return;
      }

      if (eventsData.status === 'fulfilled') {
        setComplianceEvents(eventsData.value.events || eventsData.value || []);
      }

      if (docsData.status === 'fulfilled') {
        setDocuments(docsData.value.documents || docsData.value || []);
      }
    } catch (err) {
      setError('Failed to load business data.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleMarkComplete = async (eventId) => {
    try {
      await api.updateComplianceEvent(eventId, { status: 'completed' });
      setComplianceEvents((prev) =>
        prev.map((e) =>
          (e._id === eventId || e.eventId === eventId) ? { ...e, status: 'completed' } : e
        )
      );
    } catch (err) {
      console.error('Failed to mark complete:', err);
    }
  };

  const handleRefreshCompliance = async () => {
    setRefreshing(true);
    try {
      await api.refreshCompliance(id);
      const eventsData = await api.getComplianceEvents(id);
      setComplianceEvents(eventsData.events || eventsData || []);
    } catch (err) {
      console.error('Failed to refresh compliance:', err);
    } finally {
      setRefreshing(false);
    }
  };

  const handleDocumentUpload = async (formData) => {
    await api.uploadDocument(id, formData);
    const docsData = await api.getDocuments(id);
    setDocuments(docsData.documents || docsData || []);
  };

  const handleDeleteDocument = async (docId) => {
    if (!window.confirm('Are you sure you want to delete this document?')) return;
    try {
      await api.deleteDocument(id, docId);
      setDocuments((prev) => prev.filter((d) => d._id !== docId));
    } catch (err) {
      console.error('Failed to delete document:', err);
    }
  };

  const handleDeleteBusiness = async () => {
    if (!window.confirm(`Are you sure you want to delete "${business.name}"? This action cannot be undone.`)) return;
    try {
      await api.deleteBusiness(id);
      navigate('/');
    } catch (err) {
      console.error('Failed to delete business:', err);
    }
  };

  if (loading) {
    return (
      <div className="loading-spinner">
        <div className="spinner"></div>
      </div>
    );
  }

  if (error && !business) {
    return (
      <div className="container">
        <div className="error-message">{error}</div>
        <button className="btn btn-secondary" onClick={() => navigate('/')}>
          Back to Dashboard
        </button>
      </div>
    );
  }

  if (!business) return null;

  // Compute stats
  const now = new Date();
  const currentYear = now.getFullYear();
  const thisYearEvents = complianceEvents.filter((e) => {
    if (!e.dueDate) return false;
    return new Date(e.dueDate).getFullYear() === currentYear;
  });
  const completedCount = thisYearEvents.filter((e) => e.status === 'completed').length;
  const pendingCount = thisYearEvents.filter((e) => e.status === 'pending').length;
  const overdueCount = thisYearEvents.filter((e) => e.status === 'overdue').length;

  const nextDeadline = complianceEvents
    .filter((e) => e.status !== 'completed' && e.dueDate && new Date(e.dueDate) >= now)
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))[0];

  // Group events by category
  const stateEvents = complianceEvents.filter((e) => e.category === 'state');
  const federalEvents = complianceEvents.filter((e) => e.category === 'federal');
  const governanceEvents = complianceEvents.filter((e) => e.category === 'governance');

  // Recent events and documents for overview
  const recentEvents = [...complianceEvents]
    .filter((e) => e.dueDate)
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .slice(0, 5);
  const recentDocuments = [...documents]
    .sort((a, b) => new Date(b.createdAt || b.uploadedAt) - new Date(a.createdAt || a.uploadedAt))
    .slice(0, 5);

  const TABS = [
    { key: 'overview', label: 'Overview' },
    { key: 'compliance', label: 'Compliance Calendar' },
    { key: 'documents', label: 'Documents' },
    { key: 'members', label: 'Members' },
  ];

  return (
    <div className="business-detail container">
      {/* Header */}
      <div className="detail-header">
        <button className="btn btn-secondary btn-sm" onClick={() => navigate('/')}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M10 12L6 8l4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          Dashboard
        </button>

        <div className="detail-header-info">
          <h1>{business.name}</h1>
          <div className="detail-header-badges">
            <span className="badge badge-primary">{business.entityType}</span>
            <span className="badge badge-gray">
              {STATE_NAMES[business.stateOfFormation] || business.stateOfFormation}
            </span>
          </div>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="stats-grid">
        <div className="stat-card card">
          <div className="stat-label">Next Deadline</div>
          <div className="stat-value">
            {nextDeadline ? formatDate(nextDeadline.dueDate) : 'None'}
          </div>
          {nextDeadline && (
            <div className="stat-detail">{nextDeadline.title}</div>
          )}
        </div>
        <div className="stat-card card">
          <div className="stat-label">Total Deadlines ({currentYear})</div>
          <div className="stat-value">{thisYearEvents.length}</div>
        </div>
        <div className="stat-card card">
          <div className="stat-label">Completed</div>
          <div className="stat-value stat-success">{completedCount}</div>
        </div>
        <div className="stat-card card">
          <div className="stat-label">Pending / Overdue</div>
          <div className="stat-value">
            <span>{pendingCount}</span>
            {overdueCount > 0 && (
              <span className="stat-danger"> / {overdueCount}</span>
            )}
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="tab-nav">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            className={`tab-btn ${activeTab === tab.key ? 'tab-active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="tab-content">
        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="tab-panel">
            <div className="overview-grid">
              {/* Business Info */}
              <div className="overview-section card">
                <h3>Business Information</h3>
                <div className="info-grid">
                  <div className="info-item">
                    <span className="info-label">Entity Type</span>
                    <span className="info-value">{business.entityType}</span>
                  </div>
                  <div className="info-item">
                    <span className="info-label">State of Formation</span>
                    <span className="info-value">
                      {STATE_NAMES[business.stateOfFormation] || business.stateOfFormation}
                    </span>
                  </div>
                  {business.ein && (
                    <div className="info-item">
                      <span className="info-label">EIN</span>
                      <span className="info-value">{business.ein}</span>
                    </div>
                  )}
                  <div className="info-item">
                    <span className="info-label">Formation Date</span>
                    <span className="info-value">
                      {business.formationDate ? formatFullDate(business.formationDate) : 'Not set'}
                    </span>
                  </div>
                  <div className="info-item">
                    <span className="info-label">Fiscal Year End</span>
                    <span className="info-value">
                      {business.fiscalYearEnd
                        ? MONTH_NAMES[parseInt(business.fiscalYearEnd, 10) - 1] || business.fiscalYearEnd
                        : 'December'}
                    </span>
                  </div>
                  {business.registeredAgentName && (
                    <div className="info-item">
                      <span className="info-label">Registered Agent</span>
                      <span className="info-value">{business.registeredAgentName}</span>
                    </div>
                  )}
                  {business.registeredAgentAddress && (
                    <div className="info-item info-item-full">
                      <span className="info-label">Agent Address</span>
                      <span className="info-value">{business.registeredAgentAddress}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Recent Compliance Events */}
              <div className="overview-section card">
                <div className="overview-section-header">
                  <h3>Upcoming Compliance Events</h3>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => setActiveTab('compliance')}
                  >
                    View All
                  </button>
                </div>
                {recentEvents.length > 0 ? (
                  <div className="overview-events-list">
                    {recentEvents.map((event) => (
                      <div key={event._id || event.eventId} className="overview-event-item">
                        <div className="overview-event-left">
                          <span className={`overview-event-status badge ${
                            event.status === 'completed' ? 'badge-success' :
                            event.status === 'overdue' ? 'badge-danger' : 'badge-warning'
                          }`}>
                            {event.status}
                          </span>
                          <span className="overview-event-title">{event.title}</span>
                        </div>
                        <span className="overview-event-date">{formatDate(event.dueDate)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="overview-empty">No compliance events found.</p>
                )}
              </div>

              {/* Recent Documents */}
              <div className="overview-section card">
                <div className="overview-section-header">
                  <h3>Recent Documents</h3>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => setActiveTab('documents')}
                  >
                    View All
                  </button>
                </div>
                {recentDocuments.length > 0 ? (
                  <div className="overview-docs-list">
                    {recentDocuments.map((doc) => (
                      <div key={doc._id} className="overview-doc-item">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                          <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M14 2v6h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                        <span className="overview-doc-name">
                          {doc.originalName || doc.filename || 'Document'}
                        </span>
                        <span className="overview-doc-type badge badge-gray">
                          {DOC_TYPE_LABELS[doc.docType] || doc.docType}
                        </span>
                        <span className="overview-doc-date">
                          {formatDate(doc.createdAt || doc.uploadedAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="overview-empty">No documents uploaded yet.</p>
                )}
              </div>
            </div>

            <div className="danger-zone card">
              <h3>Danger Zone</h3>
              <p>Permanently delete this business and all its data.</p>
              <button className="btn btn-danger btn-sm" onClick={handleDeleteBusiness}>
                Delete Business
              </button>
            </div>
          </div>
        )}

        {/* Compliance Tab */}
        {activeTab === 'compliance' && (
          <div className="tab-panel">
            <div className="compliance-header">
              <button
                className="btn btn-secondary btn-sm"
                onClick={handleRefreshCompliance}
                disabled={refreshing}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className={refreshing ? 'spin-icon' : ''}>
                  <path d="M13.65 2.35A8 8 0 102.35 13.65M13.65 2.35V6h-3.65M13.65 2.35L10 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                {refreshing ? 'Refreshing...' : 'Refresh Calendar'}
              </button>
            </div>

            {complianceEvents.length === 0 ? (
              <div className="empty-state-small card">
                <p>No compliance events found. Click "Refresh Calendar" to generate events based on your business details.</p>
              </div>
            ) : (
              <div className="compliance-groups">
                {stateEvents.length > 0 && (
                  <div className="compliance-group">
                    <h3 className="compliance-group-title">
                      <span className="badge badge-primary">State</span>
                      State Requirements ({stateEvents.length})
                    </h3>
                    <div className="events-list">
                      {stateEvents.map((event) => (
                        <ComplianceEventCard
                          key={event._id || event.eventId}
                          event={event}
                          onMarkComplete={handleMarkComplete}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {federalEvents.length > 0 && (
                  <div className="compliance-group">
                    <h3 className="compliance-group-title">
                      <span className="badge badge-danger">Federal</span>
                      Federal Requirements ({federalEvents.length})
                    </h3>
                    <div className="events-list">
                      {federalEvents.map((event) => (
                        <ComplianceEventCard
                          key={event._id || event.eventId}
                          event={event}
                          onMarkComplete={handleMarkComplete}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {governanceEvents.length > 0 && (
                  <div className="compliance-group">
                    <h3 className="compliance-group-title">
                      <span className="badge badge-warning">Governance</span>
                      Governance Requirements ({governanceEvents.length})
                    </h3>
                    <div className="events-list">
                      {governanceEvents.map((event) => (
                        <ComplianceEventCard
                          key={event._id || event.eventId}
                          event={event}
                          onMarkComplete={handleMarkComplete}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Documents Tab */}
        {activeTab === 'documents' && (
          <div className="tab-panel">
            <DocumentUpload onUpload={handleDocumentUpload} />

            {documents.length > 0 ? (
              <div className="documents-table-wrapper">
                <table className="documents-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Type</th>
                      <th>Description</th>
                      <th>Uploaded</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {documents.map((doc) => (
                      <tr key={doc._id}>
                        <td className="doc-name-cell">
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                            <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                            <path d="M14 2v6h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                          <span>{doc.originalName || doc.filename || 'Document'}</span>
                        </td>
                        <td>
                          <span className="badge badge-gray">
                            {DOC_TYPE_LABELS[doc.type] || doc.type || 'Other'}
                          </span>
                        </td>
                        <td className="doc-desc-cell">
                          {doc.description || '-'}
                        </td>
                        <td>{formatDate(doc.createdAt || doc.uploadedAt)}</td>
                        <td className="doc-actions-cell">
                          <a
                            href={api.downloadDocument(id, doc._id)}
                            className="btn btn-secondary btn-sm"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Download
                          </a>
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDeleteDocument(doc._id)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state-small card">
                <p>No documents uploaded yet. Use the upload area above to add your first document.</p>
              </div>
            )}
          </div>
        )}

        {/* Members Tab */}
        {activeTab === 'members' && (
          <div className="tab-panel">
            {business.members && business.members.length > 0 ? (
              <div className="members-grid">
                {business.members.map((member, index) => (
                  <div key={index} className="member-card card">
                    <div className="member-card-avatar">
                      {member.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="member-card-info">
                      <h4>{member.name}</h4>
                      <span className="badge badge-primary">{member.role}</span>
                      {member.email && (
                        <a href={`mailto:${member.email}`} className="member-card-email">
                          {member.email}
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state-small card">
                <p>No members have been added to this business.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default BusinessDetail;
