// Position types for overlay placement
export type Position = 
  | 'top-left' 
  | 'top-center' 
  | 'top-right' 
  | 'center-left' 
  | 'center' 
  | 'center-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

// Brand information
export interface Brand {
  id: number;
  name: string;
  logoUrl: string;
  payoutPerMillion: number;
  bonus?: string;
  tag?: string;
  requiredCategory?: string;
  overlayGifUrl?: string | null;
  category?: string | null;
  aiPrompt?: string;
  active?: boolean;
}

// Video data
export interface VideoData {
  id: number;
  url: string;
  processedUrl?: string;  // URL to video with embedded overlay
  filename: string;
  thumbnailUrl?: string;
  overlayPosition: Position;
  overlaySize: number;
  overlayX?: number;
  overlayY?: number;
  customPositioning?: boolean;
  brandId?: number;
}

// Published video
export interface Video {
  id: number;
  userId: number;
  title: string;
  description: string;
  url: string;
  thumbnailUrl?: string;
  publishedAt: string;
  postId: string;
  postUrl: string;
  views: number;
  earnings: number;
  status: 'Active' | 'Inactive' | 'Processing' | 'Rejected';
  brand: Brand;
  // Derived counters (optional for API-provided rows)
  viewsTotal?: number;
  viewsAlreadyPaid?: number;
  viewsEligible?: number;
}

// Earnings summary
export interface EarningsSummary {
  totalEarnings: number;
  totalViews: number;
  activeVideos: number;
  availableBalance: number;
  earningsChange: number;
  viewsChange: number;
  newVideos: number;
}

// User video for platform display
export interface UserVideo {
  id: number;
  url: string;
  platform: string;
  addedAt: Date;
  title?: string;
  description?: string;
  thumbnailUrl?: string;
}
