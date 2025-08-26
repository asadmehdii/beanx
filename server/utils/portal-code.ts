import bcrypt from 'bcrypt';
import { customAlphabet } from 'nanoid';

// Configuration
const CODE_LENGTH = 12;
const CODE_EXPIRATION_DAYS = 90; // 3 months
const BCRYPT_SALT_ROUNDS = 10;

// Custom alphabet for readable codes (no similar characters like 1/l, 0/O)
const nanoid = customAlphabet('23456789ABCDEFGHJKMNPQRSTUVWXYZ', CODE_LENGTH);

/**
 * Generate a new portal access code for a sponsor
 * @returns Object containing the code, hash, and expiration date
 */
export function generatePortalCode() {
  // Generate a readable code with format XXXX-XXXX-XXXX
  const part1 = nanoid(4);
  const part2 = nanoid(4);
  const part3 = nanoid(4);
  const code = `${part1}-${part2}-${part3}`;
  
  // Hash the code for storage
  const hash = bcrypt.hashSync(code, BCRYPT_SALT_ROUNDS);
  
  // Set expiration date
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + CODE_EXPIRATION_DAYS);
  
  return {
    code,
    hash,
    expiresAt
  };
}

/**
 * Verify if a provided code matches a stored hash
 * @param code The code provided by the user
 * @param hash The stored hash from the database
 * @returns Boolean indicating if the code is valid
 */
export function verifyPortalCode(code: string, hash: string): boolean {
  return bcrypt.compareSync(code, hash);
}

/**
 * Check if a portal code has expired
 * @param expiresAt The expiration date of the code
 * @returns Boolean indicating if the code has expired
 */
export function isPortalCodeExpired(expiresAt: Date | null): boolean {
  if (!expiresAt) return false; // If no expiration, code doesn't expire
  return new Date() > expiresAt;
}

/**
 * Format a portal code for display (add hyphens if needed)
 * @param code The portal code to format
 * @returns Formatted code with hyphens
 */
export function formatPortalCode(code: string): string {
  // Remove any existing hyphens
  const cleanCode = code.replace(/-/g, '');
  
  // If length is not 12, return as is
  if (cleanCode.length !== 12) return code;
  
  // Add hyphens in the format XXXX-XXXX-XXXX
  return `${cleanCode.substring(0, 4)}-${cleanCode.substring(4, 8)}-${cleanCode.substring(8, 12)}`;
} 