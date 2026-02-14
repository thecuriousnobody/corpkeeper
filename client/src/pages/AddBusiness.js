import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as api from '../services/api';
import './AddBusiness.css';

const US_STATES = [
  { code: 'AL', name: 'Alabama' }, { code: 'AK', name: 'Alaska' },
  { code: 'AZ', name: 'Arizona' }, { code: 'AR', name: 'Arkansas' },
  { code: 'CA', name: 'California' }, { code: 'CO', name: 'Colorado' },
  { code: 'CT', name: 'Connecticut' }, { code: 'DE', name: 'Delaware' },
  { code: 'FL', name: 'Florida' }, { code: 'GA', name: 'Georgia' },
  { code: 'HI', name: 'Hawaii' }, { code: 'ID', name: 'Idaho' },
  { code: 'IL', name: 'Illinois' }, { code: 'IN', name: 'Indiana' },
  { code: 'IA', name: 'Iowa' }, { code: 'KS', name: 'Kansas' },
  { code: 'KY', name: 'Kentucky' }, { code: 'LA', name: 'Louisiana' },
  { code: 'ME', name: 'Maine' }, { code: 'MD', name: 'Maryland' },
  { code: 'MA', name: 'Massachusetts' }, { code: 'MI', name: 'Michigan' },
  { code: 'MN', name: 'Minnesota' }, { code: 'MS', name: 'Mississippi' },
  { code: 'MO', name: 'Missouri' }, { code: 'MT', name: 'Montana' },
  { code: 'NE', name: 'Nebraska' }, { code: 'NV', name: 'Nevada' },
  { code: 'NH', name: 'New Hampshire' }, { code: 'NJ', name: 'New Jersey' },
  { code: 'NM', name: 'New Mexico' }, { code: 'NY', name: 'New York' },
  { code: 'NC', name: 'North Carolina' }, { code: 'ND', name: 'North Dakota' },
  { code: 'OH', name: 'Ohio' }, { code: 'OK', name: 'Oklahoma' },
  { code: 'OR', name: 'Oregon' }, { code: 'PA', name: 'Pennsylvania' },
  { code: 'RI', name: 'Rhode Island' }, { code: 'SC', name: 'South Carolina' },
  { code: 'SD', name: 'South Dakota' }, { code: 'TN', name: 'Tennessee' },
  { code: 'TX', name: 'Texas' }, { code: 'UT', name: 'Utah' },
  { code: 'VT', name: 'Vermont' }, { code: 'VA', name: 'Virginia' },
  { code: 'WA', name: 'Washington' }, { code: 'WV', name: 'West Virginia' },
  { code: 'WI', name: 'Wisconsin' }, { code: 'WY', name: 'Wyoming' },
  { code: 'DC', name: 'District of Columbia' },
];

const ENTITY_TYPES = ['LLC', 'S-Corp', 'C-Corp', 'Corporation', 'Nonprofit'];

const MONTHS = [
  { value: '1', name: 'January' }, { value: '2', name: 'February' },
  { value: '3', name: 'March' }, { value: '4', name: 'April' },
  { value: '5', name: 'May' }, { value: '6', name: 'June' },
  { value: '7', name: 'July' }, { value: '8', name: 'August' },
  { value: '9', name: 'September' }, { value: '10', name: 'October' },
  { value: '11', name: 'November' }, { value: '12', name: 'December' },
];

const STEPS = [
  { number: 1, title: 'Basic Info' },
  { number: 2, title: 'Details' },
  { number: 3, title: 'Members' },
  { number: 4, title: 'Review' },
];

const AddBusiness = () => {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Step 1: Basic Info
  const [name, setName] = useState('');
  const [ein, setEin] = useState('');
  const [entityType, setEntityType] = useState('');
  const [stateOfFormation, setStateOfFormation] = useState('');

  // Step 2: Details
  const [formationDate, setFormationDate] = useState('');
  const [registeredAgentName, setRegisteredAgentName] = useState('');
  const [registeredAgentAddress, setRegisteredAgentAddress] = useState('');
  const [fiscalYearEnd, setFiscalYearEnd] = useState('12');

  // Step 3: Members
  const [members, setMembers] = useState([{ name: '', email: '', role: 'Member' }]);

  const formatEin = (value) => {
    const digits = value.replace(/\D/g, '').slice(0, 9);
    if (digits.length <= 2) return digits;
    return `${digits.slice(0, 2)}-${digits.slice(2)}`;
  };

  const handleEinChange = (e) => {
    setEin(formatEin(e.target.value));
  };

  const addMember = () => {
    setMembers([...members, { name: '', email: '', role: 'Member' }]);
  };

  const removeMember = (index) => {
    if (members.length <= 1) return;
    setMembers(members.filter((_, i) => i !== index));
  };

  const updateMember = (index, field, value) => {
    const updated = [...members];
    updated[index] = { ...updated[index], [field]: value };
    setMembers(updated);
  };

  const validateStep1 = () => {
    if (!name.trim()) return 'Business name is required.';
    if (!entityType) return 'Please select an entity type.';
    if (!stateOfFormation) return 'Please select a state of formation.';
    return null;
  };

  const validateStep2 = () => {
    // Step 2 fields are optional
    return null;
  };

  const validateStep3 = () => {
    const validMembers = members.filter((m) => m.name.trim());
    if (validMembers.length === 0) return 'At least one member is required.';
    for (const m of validMembers) {
      if (m.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email)) {
        return `Invalid email for member "${m.name}".`;
      }
    }
    return null;
  };

  const goNext = () => {
    setError('');
    let validationError = null;

    switch (currentStep) {
      case 1:
        validationError = validateStep1();
        break;
      case 2:
        validationError = validateStep2();
        break;
      case 3:
        validationError = validateStep3();
        break;
      default:
        break;
    }

    if (validationError) {
      setError(validationError);
      return;
    }

    setCurrentStep((prev) => Math.min(prev + 1, 4));
  };

  const goBack = () => {
    setError('');
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  };

  const handleSubmit = async () => {
    setError('');
    setSubmitting(true);

    const validMembers = members
      .filter((m) => m.name.trim())
      .map((m) => ({
        name: m.name.trim(),
        email: m.email.trim(),
        role: m.role,
      }));

    const businessData = {
      name: name.trim(),
      ein: ein.trim(),
      entityType,
      stateOfFormation,
      formationDate: formationDate || null,
      registeredAgentName: registeredAgentName.trim(),
      registeredAgentAddress: registeredAgentAddress.trim(),
      fiscalYearEnd,
      members: validMembers,
    };

    try {
      const result = await api.createBusiness(businessData);
      const businessId = result.business?._id || result._id;
      navigate(`/business/${businessId}`);
    } catch (err) {
      const message = err.response?.data?.error || 'Failed to create business. Please try again.';
      setError(message);
      setSubmitting(false);
    }
  };

  const getStateName = (code) => {
    const state = US_STATES.find((s) => s.code === code);
    return state ? state.name : code;
  };

  const getMonthName = (val) => {
    const month = MONTHS.find((m) => m.value === val);
    return month ? month.name : val;
  };

  return (
    <div className="add-business container">
      <div className="add-business-header">
        <button className="btn btn-secondary btn-sm" onClick={() => navigate('/')}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M10 12L6 8l4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          Back
        </button>
        <h1>Add New Business</h1>
      </div>

      {/* Progress Indicator */}
      <div className="steps-progress">
        {STEPS.map((step) => (
          <div
            key={step.number}
            className={`step-item ${currentStep === step.number ? 'step-active' : ''} ${currentStep > step.number ? 'step-completed' : ''}`}
          >
            <div className="step-circle">
              {currentStep > step.number ? (
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                  <path d="M13.333 4L6 11.333 2.667 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              ) : (
                step.number
              )}
            </div>
            <span className="step-label">{step.title}</span>
          </div>
        ))}
      </div>

      <div className="add-business-form card">
        {error && <div className="error-message">{error}</div>}

        {/* Step 1: Basic Info */}
        {currentStep === 1 && (
          <div className="step-content">
            <h2 className="step-title">Basic Information</h2>
            <p className="step-description">Enter the basic details of your business entity.</p>

            <div className="form-group">
              <label htmlFor="businessName">Business name *</label>
              <input
                id="businessName"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Acme Holdings LLC"
                autoFocus
              />
            </div>

            <div className="form-group">
              <label htmlFor="ein">EIN (Employer Identification Number)</label>
              <input
                id="ein"
                type="text"
                value={ein}
                onChange={handleEinChange}
                placeholder="XX-XXXXXXX"
                maxLength={10}
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="entityType">Entity type *</label>
                <select
                  id="entityType"
                  value={entityType}
                  onChange={(e) => setEntityType(e.target.value)}
                >
                  <option value="">Select entity type</option>
                  {ENTITY_TYPES.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="stateOfFormation">State of formation *</label>
                <select
                  id="stateOfFormation"
                  value={stateOfFormation}
                  onChange={(e) => setStateOfFormation(e.target.value)}
                >
                  <option value="">Select state</option>
                  {US_STATES.map((state) => (
                    <option key={state.code} value={state.code}>{state.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Details */}
        {currentStep === 2 && (
          <div className="step-content">
            <h2 className="step-title">Business Details</h2>
            <p className="step-description">Additional details help us generate accurate compliance calendars.</p>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="formationDate">Formation date</label>
                <input
                  id="formationDate"
                  type="date"
                  value={formationDate}
                  onChange={(e) => setFormationDate(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label htmlFor="fiscalYearEnd">Fiscal year end</label>
                <select
                  id="fiscalYearEnd"
                  value={fiscalYearEnd}
                  onChange={(e) => setFiscalYearEnd(e.target.value)}
                >
                  {MONTHS.map((month) => (
                    <option key={month.value} value={month.value}>{month.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="registeredAgentName">Registered agent name</label>
              <input
                id="registeredAgentName"
                type="text"
                value={registeredAgentName}
                onChange={(e) => setRegisteredAgentName(e.target.value)}
                placeholder="Name of registered agent"
              />
            </div>

            <div className="form-group">
              <label htmlFor="registeredAgentAddress">Registered agent address</label>
              <textarea
                id="registeredAgentAddress"
                value={registeredAgentAddress}
                onChange={(e) => setRegisteredAgentAddress(e.target.value)}
                placeholder="Full address of registered agent"
                rows={3}
              />
            </div>
          </div>
        )}

        {/* Step 3: Members */}
        {currentStep === 3 && (
          <div className="step-content">
            <h2 className="step-title">Members / Officers</h2>
            <p className="step-description">Add the members, managers, or officers of this entity. At least one is required.</p>

            <div className="members-list">
              {members.map((member, index) => (
                <div key={index} className="member-row">
                  <div className="member-fields">
                    <div className="form-group">
                      <label>Name *</label>
                      <input
                        type="text"
                        value={member.name}
                        onChange={(e) => updateMember(index, 'name', e.target.value)}
                        placeholder="Full name"
                      />
                    </div>
                    <div className="form-group">
                      <label>Email</label>
                      <input
                        type="email"
                        value={member.email}
                        onChange={(e) => updateMember(index, 'email', e.target.value)}
                        placeholder="email@example.com"
                      />
                    </div>
                    <div className="form-group">
                      <label>Role</label>
                      <select
                        value={member.role}
                        onChange={(e) => updateMember(index, 'role', e.target.value)}
                      >
                        <option value="Member">Member</option>
                        <option value="Manager">Manager</option>
                        <option value="President">President</option>
                        <option value="Vice President">Vice President</option>
                        <option value="Secretary">Secretary</option>
                        <option value="Treasurer">Treasurer</option>
                        <option value="Director">Director</option>
                        <option value="Officer">Officer</option>
                        <option value="Shareholder">Shareholder</option>
                      </select>
                    </div>
                  </div>
                  {members.length > 1 && (
                    <button
                      type="button"
                      className="member-remove-btn"
                      onClick={() => removeMember(index)}
                      aria-label="Remove member"
                    >
                      <svg width="18" height="18" viewBox="0 0 16 16" fill="none">
                        <path d="M12 4L4 12M4 4l8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                      </svg>
                    </button>
                  )}
                </div>
              ))}
            </div>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={addMember}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M8 3.333v9.334M3.333 8h9.334" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
              </svg>
              Add Another Member
            </button>
          </div>
        )}

        {/* Step 4: Review */}
        {currentStep === 4 && (
          <div className="step-content">
            <h2 className="step-title">Review & Submit</h2>
            <p className="step-description">Please review all the information before creating this business.</p>

            <div className="review-sections">
              <div className="review-section">
                <h3>Basic Information</h3>
                <div className="review-grid">
                  <div className="review-item">
                    <span className="review-label">Business Name</span>
                    <span className="review-value">{name}</span>
                  </div>
                  {ein && (
                    <div className="review-item">
                      <span className="review-label">EIN</span>
                      <span className="review-value">{ein}</span>
                    </div>
                  )}
                  <div className="review-item">
                    <span className="review-label">Entity Type</span>
                    <span className="review-value">{entityType}</span>
                  </div>
                  <div className="review-item">
                    <span className="review-label">State of Formation</span>
                    <span className="review-value">{getStateName(stateOfFormation)}</span>
                  </div>
                </div>
              </div>

              <div className="review-section">
                <h3>Details</h3>
                <div className="review-grid">
                  <div className="review-item">
                    <span className="review-label">Formation Date</span>
                    <span className="review-value">{formationDate || 'Not set'}</span>
                  </div>
                  <div className="review-item">
                    <span className="review-label">Fiscal Year End</span>
                    <span className="review-value">{getMonthName(fiscalYearEnd)}</span>
                  </div>
                  <div className="review-item">
                    <span className="review-label">Registered Agent</span>
                    <span className="review-value">{registeredAgentName || 'Not set'}</span>
                  </div>
                  {registeredAgentAddress && (
                    <div className="review-item">
                      <span className="review-label">Agent Address</span>
                      <span className="review-value">{registeredAgentAddress}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="review-section">
                <h3>Members / Officers</h3>
                <div className="review-members">
                  {members.filter((m) => m.name.trim()).map((member, index) => (
                    <div key={index} className="review-member">
                      <span className="review-member-name">{member.name}</span>
                      <span className="review-member-role badge badge-gray">{member.role}</span>
                      {member.email && <span className="review-member-email">{member.email}</span>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="step-actions">
          {currentStep > 1 && (
            <button className="btn btn-secondary" onClick={goBack}>
              Back
            </button>
          )}
          <div className="step-actions-right">
            {currentStep < 4 ? (
              <button className="btn btn-primary" onClick={goNext}>
                Continue
              </button>
            ) : (
              <button
                className="btn btn-primary btn-lg"
                onClick={handleSubmit}
                disabled={submitting}
              >
                {submitting ? 'Creating Business...' : 'Create Business'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AddBusiness;
