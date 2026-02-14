import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import BusinessCard from '../components/BusinessCard';
import ComplianceEventCard from '../components/ComplianceEventCard';
import * as api from '../services/api';
import './Dashboard.css';

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [businesses, setBusinesses] = useState([]);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [businessesData, eventsData] = await Promise.all([
        api.getBusinesses(),
        api.getUpcomingEvents(365),
      ]);
      setBusinesses(businessesData.businesses || businessesData || []);
      setUpcomingEvents(eventsData.events || eventsData || []);
    } catch (err) {
      console.error('Failed to fetch dashboard data:', err);
      setError('Failed to load dashboard data. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleMarkComplete = async (eventId) => {
    try {
      await api.updateComplianceEvent(eventId, { status: 'completed' });
      // Refresh data
      await fetchData();
    } catch (err) {
      console.error('Failed to mark event complete:', err);
    }
  };

  // Get next deadline for each business
  const getNextDeadline = (businessId) => {
    const now = new Date();
    const events = upcomingEvents.filter(
      (e) => e.businessId === businessId && e.status !== 'completed' && new Date(e.dueDate) >= now
    );
    events.sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
    return events[0] || null;
  };

  // Get top 10 upcoming events (non-completed)
  const topUpcoming = upcomingEvents
    .filter((e) => e.status !== 'completed')
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .slice(0, 10);

  if (loading) {
    return (
      <div className="loading-spinner">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div className="dashboard container">
      {error && <div className="error-message">{error}</div>}

      {/* Your Businesses Section */}
      <section className="dashboard-section">
        <div className="section-header">
          <h2>Your Businesses</h2>
          <button
            className="btn btn-primary"
            onClick={() => navigate('/business/new')}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M8 3.333v9.334M3.333 8h9.334" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            </svg>
            Add Business
          </button>
        </div>

        {businesses.length === 0 ? (
          <div className="empty-state card">
            <div className="empty-state-icon">
              <svg width="64" height="64" viewBox="0 0 24 24" fill="none">
                <path d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <h3>No businesses yet</h3>
            <p>Add your first business to start tracking compliance deadlines, documents, and governance requirements.</p>
            <button
              className="btn btn-primary btn-lg"
              onClick={() => navigate('/business/new')}
            >
              Add Your First Business
            </button>
          </div>
        ) : (
          <div className="business-grid">
            {businesses.map((business) => (
              <BusinessCard
                key={business._id}
                business={business}
                nextDeadline={getNextDeadline(business._id)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Upcoming Deadlines Section */}
      {businesses.length > 0 && (
        <section className="dashboard-section">
          <div className="section-header">
            <h2>Upcoming Deadlines</h2>
          </div>

          {topUpcoming.length === 0 ? (
            <div className="empty-state-small card">
              <p>No upcoming deadlines. You are all caught up!</p>
            </div>
          ) : (
            <div className="events-list">
              {topUpcoming.map((event) => (
                <ComplianceEventCard
                  key={event._id || event.eventId}
                  event={event}
                  onMarkComplete={handleMarkComplete}
                  showBusinessName={true}
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

export default Dashboard;
