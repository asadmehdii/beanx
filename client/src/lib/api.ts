/**
 * API configuration for the BeanX application
 * This file centralizes all API-related configuration and utilities
 */

// Get the API base URL from environment variables or use a default
const API_URL = import.meta.env.VITE_API_URL || window.location.origin;

// Create a consistent API path builder
export const apiPath = (path: string): string => {
  // Make sure path starts with a slash
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  
  // For local development, keep the /api prefix
  // For production with separate API, remove the /api prefix if it's already in the API_URL
  if (API_URL.includes('/api') && normalizedPath.startsWith('/api')) {
    return `${API_URL}${normalizedPath.substring(4)}`;
  }
  
  return `${API_URL}${normalizedPath}`;
};

// Default fetch options with credentials
const defaultOptions: RequestInit = {
  credentials: 'include',
  headers: {
    'Content-Type': 'application/json',
  },
};

// Helper for GET requests
export const fetchApi = async <T>(path: string, options: RequestInit = {}): Promise<T> => {
  const response = await fetch(apiPath(path), {
    ...defaultOptions,
    ...options,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Unknown error' }));
    throw new Error(error.message || `API error: ${response.status}`);
  }

  return response.json();
};

// Helper for POST requests
export const postApi = async <T>(path: string, data: any, options: RequestInit = {}): Promise<T> => {
  return fetchApi<T>(path, {
    method: 'POST',
    body: JSON.stringify(data),
    ...options,
  });
};

// Helper for PUT requests
export const putApi = async <T>(path: string, data: any, options: RequestInit = {}): Promise<T> => {
  return fetchApi<T>(path, {
    method: 'PUT',
    body: JSON.stringify(data),
    ...options,
  });
};

// Helper for DELETE requests
export const deleteApi = async <T>(path: string, options: RequestInit = {}): Promise<T> => {
  return fetchApi<T>(path, {
    method: 'DELETE',
    ...options,
  });
};

export default {
  fetch: fetchApi,
  post: postApi,
  put: putApi,
  delete: deleteApi,
}; 