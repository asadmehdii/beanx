import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Combines multiple class names using clsx and tailwind-merge
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Formats a number as currency
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount);
}

/**
 * Formats a large number with K/M/B suffix
 */
export function formatNumber(num: number): string {
  if (num >= 1000000000) {
    return `${(num / 1000000000).toFixed(1)}B`;
  }
  if (num >= 1000000) {
    return `${(num / 1000000).toFixed(1)}M`;
  }
  if (num >= 1000) {
    return `${(num / 1000).toFixed(1)}K`;
  }
  return num.toString();
}

/**
 * Generates a random post ID for mocked responses
 */
export function generatePostId(): string {
  return Math.random().toString(36).substring(2, 15) + 
         Math.random().toString(36).substring(2, 15);
}

/**
 * Creates a URL for a TikTok post using the provided ID
 */
export function createTikTokUrl(username: string, postId: string): string {
  return `https://tiktok.com/@${username}/video/${postId}`;
}

/**
 * Truncates text to a specified length
 */
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + '...';
}

/**
 * Checks if a user can access the upload functionality
 * @param user The user to check
 * @returns true if the user can access upload, false otherwise
 */
export function canAccessUpload(user: any): boolean {
  if (!user) return false;
  return user.approvalStatus === 'approved' || user.isApproved === true;
}

/**
 * Effectue une requête API avec gestion des erreurs
 * @param url URL de l'API
 * @param options Options fetch (méthode, corps, en-têtes)
 * @returns La réponse JSON de l'API
 */
export async function apiRequest(url: string, options: RequestInit = {}) {
  const defaultOptions: RequestInit = {
    method: 'GET',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
    ...options,
  };

  try {
    const response = await fetch(url, defaultOptions);
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({
        message: `HTTP error! Status: ${response.status}`,
      }));
      
      throw new Error(errorData.message || `HTTP error! Status: ${response.status}`);
    }
    
    return await response.json();
  } catch (error: any) {
    console.error('API request error:', error);
    throw new Error(error.message || 'Failed to fetch data');
  }
}
