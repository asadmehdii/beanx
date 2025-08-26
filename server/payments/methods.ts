import { db } from '../db.js';
import { sql } from 'drizzle-orm';
import { paymentMethods } from '../../shared/schema.js';
import { eq, and } from 'drizzle-orm';
import { 
  PaymentMethodDetails, 
  PayPalDetails, 
  CryptoDetails, 
  CasinoDetails 
} from '../../shared/schema.js';

/**
 * Service for managing payment methods
 */
export class PaymentMethodsService {
  /**
   * Get all payment methods for a user
   */
  public static async getUserPaymentMethods(userId: number): Promise<PaymentMethodDetails[]> {
    try {
      const methods = await db.select().from(paymentMethods)
        .where(eq(paymentMethods.userId, userId));
      
      return methods.map((method: any) => ({
        id: method.id,
        userId: method.userId,
        type: method.type as 'paypal' | 'crypto' | 'casino',
        name: method.name,
        isDefault: method.isDefault || false,
        isVerified: method.isVerified || false,
        createdAt: method.createdAt?.toISOString() || new Date().toISOString(),
        details: method.details as (PayPalDetails | CryptoDetails | CasinoDetails)
      }));
    } catch (error) {
      console.error('Error fetching payment methods:', error);
      throw new Error('Failed to fetch payment methods');
    }
  }

  /**
   * Get a payment method by ID
   */
  public static async getPaymentMethodById(id: number, userId: number): Promise<PaymentMethodDetails | null> {
    try {
      const [method] = await db.select().from(paymentMethods)
        .where(and(
          eq(paymentMethods.id, id),
          eq(paymentMethods.userId, userId)
        ));
      
      if (!method) return null;
      
      return {
        id: method.id,
        userId: method.userId,
        type: method.type as 'paypal' | 'crypto' | 'casino',
        name: method.name,
        isDefault: method.isDefault || false,
        isVerified: method.isVerified || false,
        createdAt: method.createdAt?.toISOString() || new Date().toISOString(),
        details: method.details as (PayPalDetails | CryptoDetails | CasinoDetails)
      };
    } catch (error) {
      console.error('Error fetching payment method:', error);
      throw new Error('Failed to fetch payment method');
    }
  }

  /**
   * Get the default payment method for a user
   */
  public static async getDefaultPaymentMethod(userId: number): Promise<PaymentMethodDetails | null> {
    try {
      const [method] = await db.select().from(paymentMethods)
        .where(and(
          eq(paymentMethods.userId, userId),
          eq(paymentMethods.isDefault, true)
        ));
      
      if (!method) return null;
      
      return {
        id: method.id,
        userId: method.userId,
        type: method.type as 'paypal' | 'crypto' | 'casino',
        name: method.name,
        isDefault: method.isDefault || false,
        isVerified: method.isVerified || false,
        createdAt: method.createdAt?.toISOString() || new Date().toISOString(),
        details: method.details as (PayPalDetails | CryptoDetails | CasinoDetails)
      };
    } catch (error) {
      console.error('Error fetching default payment method:', error);
      throw new Error('Failed to fetch default payment method');
    }
  }

  /**
   * Add a new PayPal payment method
   */
  public static async addPayPalMethod(
    userId: number, 
    email: string, 
    setAsDefault: boolean = false
  ): Promise<PaymentMethodDetails> {
    try {
      // If setting as default, first unset any existing default
      if (setAsDefault) {
        await db.update(paymentMethods)
          .set({ isDefault: false })
          .where(and(
            eq(paymentMethods.userId, userId),
            eq(paymentMethods.isDefault, true)
          ));
      }
      
      const details: PayPalDetails = {
        email,
        verified: false  // This would be verified through a PayPal API in a real implementation
      };
      
      const [newMethod] = await db.insert(paymentMethods)
        .values({
          userId,
          type: 'paypal',
          name: 'PayPal',
          isDefault: setAsDefault,
          details: details as any
        })
        .returning();
      
      return {
        id: newMethod.id,
        userId: newMethod.userId,
        type: newMethod.type as 'paypal',
        name: newMethod.name,
        isDefault: newMethod.isDefault || false,
        isVerified: newMethod.isVerified || false,
        createdAt: newMethod.createdAt?.toISOString() || new Date().toISOString(),
        details: details
      };
    } catch (error) {
      console.error('Error adding PayPal method:', error);
      throw new Error('Failed to add PayPal method');
    }
  }

  /**
   * Add a new crypto wallet payment method
   */
  public static async addCryptoMethod(
    userId: number, 
    walletAddress: string, 
    currency: string,
    provider: 'metamask' | 'manual',
    setAsDefault: boolean = false
  ): Promise<PaymentMethodDetails> {
    try {
      // If setting as default, first unset any existing default
      if (setAsDefault) {
        await db.update(paymentMethods)
          .set({ isDefault: false })
          .where(and(
            eq(paymentMethods.userId, userId),
            eq(paymentMethods.isDefault, true)
          ));
      }
      
      const details: CryptoDetails = {
        walletAddress,
        currency,
        provider
      };
      
      const [newMethod] = await db.insert(paymentMethods)
        .values({
          userId,
          type: 'crypto',
          name: `${currency} Wallet`,
          provider,
          isDefault: setAsDefault,
          details: details as any
        })
        .returning();
      
      return {
        id: newMethod.id,
        userId: newMethod.userId,
        type: newMethod.type as 'crypto',
        name: newMethod.name,
        isDefault: newMethod.isDefault || false,
        isVerified: newMethod.isVerified || false,
        createdAt: newMethod.createdAt?.toISOString() || new Date().toISOString(),
        details: details
      };
    } catch (error) {
      console.error('Error adding crypto method:', error);
      throw new Error('Failed to add crypto wallet');
    }
  }

  /**
   * Add a new casino account payment method
   */
  public static async addCasinoMethod(
    userId: number, 
    casinoName: string, 
    username: string,
    setAsDefault: boolean = false
  ): Promise<PaymentMethodDetails> {
    try {
      // If setting as default, first unset any existing default
      if (setAsDefault) {
        await db.update(paymentMethods)
          .set({ isDefault: false })
          .where(and(
            eq(paymentMethods.userId, userId),
            eq(paymentMethods.isDefault, true)
          ));
      }
      
      const details: CasinoDetails = {
        casinoName,
        username,
        verified: false  // This would be verified in a real implementation
      };
      
      const [newMethod] = await db.insert(paymentMethods)
        .values({
          userId,
          type: 'casino',
          name: casinoName,
          provider: casinoName.toLowerCase(),
          isDefault: setAsDefault,
          details: details as any
        })
        .returning();
      
      return {
        id: newMethod.id,
        userId: newMethod.userId,
        type: newMethod.type as 'casino',
        name: newMethod.name,
        isDefault: newMethod.isDefault || false,
        isVerified: newMethod.isVerified || false,
        createdAt: newMethod.createdAt?.toISOString() || new Date().toISOString(),
        details: details
      };
    } catch (error) {
      console.error('Error adding casino method:', error);
      throw new Error('Failed to add casino account');
    }
  }

  /**
   * Update a payment method
   */
  public static async updatePaymentMethod(
    id: number, 
    userId: number, 
    updates: {
      name?: string;
      details?: any;
      isDefault?: boolean;
    }
  ): Promise<PaymentMethodDetails | null> {
    try {
      // Check if the method exists and belongs to the user
      const existingMethod = await this.getPaymentMethodById(id, userId);
      if (!existingMethod) return null;
      
      // If setting as default, first unset any existing default
      if (updates.isDefault) {
        await db.update(paymentMethods)
          .set({ isDefault: false })
          .where(and(
            eq(paymentMethods.userId, userId),
            eq(paymentMethods.isDefault, true)
          ));
      }
      
      const updateData: any = {};
      if (updates.name) updateData.name = updates.name;
      if (updates.details) updateData.details = updates.details;
      if (updates.isDefault !== undefined) updateData.isDefault = updates.isDefault;
      
      updateData.updatedAt = new Date();
      
      const [updatedMethod] = await db.update(paymentMethods)
        .set(updateData)
        .where(and(
          eq(paymentMethods.id, id),
          eq(paymentMethods.userId, userId)
        ))
        .returning();
      
      if (!updatedMethod) return null;
      
      return {
        id: updatedMethod.id,
        userId: updatedMethod.userId,
        type: updatedMethod.type as 'paypal' | 'crypto' | 'casino',
        name: updatedMethod.name,
        isDefault: updatedMethod.isDefault || false,
        isVerified: updatedMethod.isVerified || false,
        createdAt: updatedMethod.createdAt?.toISOString() || new Date().toISOString(),
        details: updatedMethod.details as (PayPalDetails | CryptoDetails | CasinoDetails)
      };
    } catch (error) {
      console.error('Error updating payment method:', error);
      throw new Error('Failed to update payment method');
    }
  }

  /**
   * Delete a payment method
   */
  public static async deletePaymentMethod(id: number, userId: number): Promise<boolean> {
    try {
      // Check if the method exists and belongs to the user
      const existingMethod = await this.getPaymentMethodById(id, userId);
      if (!existingMethod) return false;
      
      // Delete the method
      await db.delete(paymentMethods)
        .where(and(
          eq(paymentMethods.id, id),
          eq(paymentMethods.userId, userId)
        ));
      
      return true;
    } catch (error) {
      console.error('Error deleting payment method:', error);
      throw new Error('Failed to delete payment method');
    }
  }

  /**
   * Set a payment method as the default
   */
  public static async setDefaultPaymentMethod(id: number, userId: number): Promise<boolean> {
    try {
      // Check if the method exists and belongs to the user
      const existingMethod = await this.getPaymentMethodById(id, userId);
      if (!existingMethod) return false;
      
      // First unset any existing default
      await db.update(paymentMethods)
        .set({ isDefault: false })
        .where(and(
          eq(paymentMethods.userId, userId),
          eq(paymentMethods.isDefault, true)
        ));
      
      // Set the new default
      await db.update(paymentMethods)
        .set({ isDefault: true })
        .where(and(
          eq(paymentMethods.id, id),
          eq(paymentMethods.userId, userId)
        ));
      
      return true;
    } catch (error) {
      console.error('Error setting default payment method:', error);
      throw new Error('Failed to set default payment method');
    }
  }
}