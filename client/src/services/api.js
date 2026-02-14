import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:5001/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('corpkeeper_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for handling auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('corpkeeper_token');
      // Only redirect if we're not already on the login page
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// ---- Auth ----

export const login = async (email, password) => {
  const response = await api.post('/auth/login', { email, password });
  return response.data;
};

export const register = async (name, email, password) => {
  const response = await api.post('/auth/register', { name, email, password });
  return response.data;
};

export const getMe = async () => {
  const response = await api.get('/auth/me');
  return response.data;
};

// ---- Businesses ----

export const getBusinesses = async () => {
  const response = await api.get('/businesses');
  return response.data;
};

export const createBusiness = async (businessData) => {
  const response = await api.post('/businesses', businessData);
  return response.data;
};

export const getBusiness = async (id) => {
  const response = await api.get(`/businesses/${id}`);
  return response.data;
};

export const updateBusiness = async (id, businessData) => {
  const response = await api.put(`/businesses/${id}`, businessData);
  return response.data;
};

export const deleteBusiness = async (id) => {
  const response = await api.delete(`/businesses/${id}`);
  return response.data;
};

// ---- Compliance Events ----

export const getComplianceEvents = async (businessId) => {
  const response = await api.get(`/compliance/business/${businessId}`);
  return response.data;
};

export const getUpcomingEvents = async (days = 90) => {
  const response = await api.get(`/compliance/upcoming?days=${days}`);
  return response.data;
};

export const updateComplianceEvent = async (eventId, data) => {
  const response = await api.put(`/compliance/${eventId}`, data);
  return response.data;
};

export const refreshCompliance = async (businessId) => {
  const response = await api.post(`/compliance/refresh/${businessId}`);
  return response.data;
};

// ---- Documents ----

export const uploadDocument = async (businessId, formData) => {
  formData.append('businessId', businessId);
  const response = await api.post('/documents/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data;
};

export const getDocuments = async (businessId) => {
  const response = await api.get(`/documents/business/${businessId}`);
  return response.data;
};

export const downloadDocument = (businessId, documentId) => {
  const token = localStorage.getItem('corpkeeper_token');
  return `http://localhost:5001/api/documents/${documentId}/download?token=${token}`;
};

export const deleteDocument = async (businessId, documentId) => {
  const response = await api.delete(`/documents/${documentId}`);
  return response.data;
};

export default api;
