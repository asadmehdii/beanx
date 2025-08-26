import { db } from '../db.js';
import { sql } from 'drizzle-orm';
import { kycDocuments, users } from '../../shared/schema.js';
import { eq, and, desc } from 'drizzle-orm';
import { KycStatusSummary } from '../../shared/schema.js';
import path from 'path';
import fs from 'fs';

/**
 * Service for handling KYC (Know Your Customer) verification
 */
export class KycVerificationService {
  private static uploadsDir: string;

  /**
   * Initialize the KYC verification service
   */
  public static initialize(): void {
    // Set up the uploads directory for KYC documents
    this.uploadsDir = path.join(process.cwd(), 'uploads', 'kyc');
    
    // Create directory if it doesn't exist
    if (!fs.existsSync(this.uploadsDir)) {
      fs.mkdirSync(this.uploadsDir, { recursive: true });
    }
  }

  /**
   * Get KYC status for a user
   */
  public static async getUserKycStatus(userId: number): Promise<KycStatusSummary> {
    try {
      // Get user's KYC status
      const [user] = await db.select({
        kycStatus: users.kycStatus,
        kycVerifiedAt: users.kycVerifiedAt,
        kycRejectionReason: users.kycRejectionReason
      })
      .from(users)
      .where(eq(users.id, userId));
      
      if (!user) {
        throw new Error('User not found');
      }
      
      // Get user's KYC documents
      const documents = await db.select({
        id: kycDocuments.id,
        documentType: kycDocuments.documentType,
        status: kycDocuments.status,
        rejectionReason: kycDocuments.rejectionReason,
        submittedAt: kycDocuments.submittedAt
      })
      .from(kycDocuments)
      .where(eq(kycDocuments.userId, userId))
      .orderBy(desc(kycDocuments.submittedAt));
      
      return {
        status: user.kycStatus as 'unverified' | 'pending' | 'verified' | 'rejected',
        documents: documents.map((doc: any) => ({
          id: doc.id,
          type: doc.documentType,
          status: doc.status as 'pending' | 'approved' | 'rejected',
          rejectionReason: doc.rejectionReason || undefined,
          submitted: doc.submittedAt?.toISOString() || new Date().toISOString()
        })),
        rejectionReason: user.kycRejectionReason || undefined,
        verifiedAt: user.kycVerifiedAt?.toISOString() || undefined
      };
    } catch (error) {
      console.error('Error fetching KYC status:', error);
      throw new Error('Failed to fetch KYC status');
    }
  }

  /**
   * Submit a KYC document for verification
   */
  public static async submitKycDocument(
    userId: number,
    documentType: string,
    filePath: string
  ): Promise<{ success: boolean; documentId: number }> {
    try {
      // Create the target directory for the user if it doesn't exist
      const userDir = path.join(this.uploadsDir, userId.toString());
      if (!fs.existsSync(userDir)) {
        fs.mkdirSync(userDir, { recursive: true });
      }
      
      // Generate a unique filename
      const fileName = `${documentType.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}${path.extname(filePath)}`;
      const targetPath = path.join(userDir, fileName);
      
      // Copy the file from the temp location to the target location
      fs.copyFileSync(filePath, targetPath);
      
      // Create a relative path for storage in the database
      const relativeFilePath = path.join('kyc', userId.toString(), fileName);
      
      // Insert the document record
      const [document] = await db.insert(kycDocuments)
        .values({
          userId,
          documentType,
          fileUrl: relativeFilePath,
          status: 'pending',
          submittedAt: new Date()
        })
        .returning();
      
      // Update the user's KYC status to pending if it's currently unverified
      await db.update(users)
        .set({ kycStatus: 'pending' })
        .where(and(
          eq(users.id, userId),
          eq(users.kycStatus, 'unverified')
        ));
      
      return { success: true, documentId: document.id };
    } catch (error) {
      console.error('Error submitting KYC document:', error);
      throw new Error('Failed to submit KYC document');
    }
  }

  /**
   * Get pending KYC verifications (admin function)
   */
  public static async getPendingKycVerifications(limit: number = 10, offset: number = 0): Promise<any[]> {
    try {
      const pendingDocs = await db.select({
        id: kycDocuments.id,
        userId: kycDocuments.userId,
        username: users.username,
        email: users.email,
        documentType: kycDocuments.documentType,
        fileUrl: kycDocuments.fileUrl,
        submittedAt: kycDocuments.submittedAt
      })
      .from(kycDocuments)
      .innerJoin(users, eq(kycDocuments.userId, users.id))
      .where(eq(kycDocuments.status, 'pending'))
      .orderBy(desc(kycDocuments.submittedAt))
      .limit(limit)
      .offset(offset);
      
      return pendingDocs.map((doc: any) => ({
        ...doc,
        submittedAt: doc.submittedAt?.toISOString() || new Date().toISOString(),
      }));
    } catch (error) {
      console.error('Error fetching pending KYC verifications:', error);
      return [];
    }
  }

  /**
   * Approve a KYC document (admin function)
   */
  public static async approveKycDocument(documentId: number, adminId: number): Promise<boolean> {
    try {
      // Update the document status
      await db.update(kycDocuments)
        .set({
          status: 'approved',
          reviewedAt: new Date(),
          reviewedById: adminId
        })
        .where(eq(kycDocuments.id, documentId));
      
      // Get the document to get the user ID
      const [document] = await db.select().from(kycDocuments)
        .where(eq(kycDocuments.id, documentId));
      
      if (!document) return false;
      
      // Check if all submitted documents are approved
      const pendingDocs = await db.select().from(kycDocuments)
        .where(and(
          eq(kycDocuments.userId, document.userId),
          eq(kycDocuments.status, 'pending')
        ));
      
      // If no pending documents, update the user's KYC status to verified
      if (pendingDocs.length === 0) {
        await db.update(users)
          .set({
            kycStatus: 'verified',
            kycVerifiedAt: new Date(),
            kycRejectionReason: null
          })
          .where(eq(users.id, document.userId));
      }
      
      return true;
    } catch (error) {
      console.error('Error approving KYC document:', error);
      return false;
    }
  }

  /**
   * Reject a KYC document (admin function)
   */
  public static async rejectKycDocument(documentId: number, adminId: number, reason: string): Promise<boolean> {
    try {
      // Update the document status
      await db.update(kycDocuments)
        .set({
          status: 'rejected',
          rejectionReason: reason,
          reviewedAt: new Date(),
          reviewedById: adminId
        })
        .where(eq(kycDocuments.id, documentId));
      
      // Get the document to get the user ID
      const [document] = await db.select().from(kycDocuments)
        .where(eq(kycDocuments.id, documentId));
      
      if (!document) return false;
      
      // Update the user's KYC status to rejected
      await db.update(users)
        .set({
          kycStatus: 'rejected',
          kycRejectionReason: reason
        })
        .where(eq(users.id, document.userId));
      
      return true;
    } catch (error) {
      console.error('Error rejecting KYC document:', error);
      return false;
    }
  }

  /**
   * Delete a KYC document (admin function, for special cases)
   */
  public static async deleteKycDocument(documentId: number): Promise<boolean> {
    try {
      // Get the document first to get the file path
      const [document] = await db.select().from(kycDocuments)
        .where(eq(kycDocuments.id, documentId));
      
      if (!document) return false;
      
      // Delete the file
      const filePath = path.join(process.cwd(), 'uploads', document.fileUrl);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      
      // Delete the document record
      await db.delete(kycDocuments)
        .where(eq(kycDocuments.id, documentId));
      
      return true;
    } catch (error) {
      console.error('Error deleting KYC document:', error);
      return false;
    }
  }
}