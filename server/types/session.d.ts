import 'express-session';
import { Request } from 'express';

declare module 'express-session' {
  export interface SessionData {
    user?: {
      id: number;
      username: string;
      email: string;
      displayName?: string | null;
      isApproved?: boolean;
      approvalStatus?: string;
      approvedCategory?: string | null;
      rejectionReason?: string | null;
      role?: string;
    }
  }
}

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: number;
        username: string;
        email: string;
        displayName?: string | null;
        isApproved?: boolean;
        approvalStatus?: string;
        approvedCategory?: string | null;
        rejectionReason?: string | null;
        role?: string;
      }
    }
  }
}