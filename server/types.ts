/**
 * Type definition for video overlay data
 */
export interface VideoOverlayData {
  customPositioning?: boolean;
  overlayX?: number;
  overlayY?: number;
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';
  brandId?: number;
}

/**
 * Type for platform API responses
 */
export interface PlatformApiResponse {
  success: boolean;
  postId?: string;
  postUrl?: string;
  error?: string;
}