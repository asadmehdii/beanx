#!/usr/bin/env tsx
import { db } from '../server/db';
import { brands, brandPortalCodes } from '../shared/schema';
import { eq, desc } from 'drizzle-orm';
import { generatePortalCode, formatPortalCode } from '../server/utils/portal-code';
import readline from 'readline';

// Create interface for CLI
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

async function main() {
  try {
    const args = process.argv.slice(2);
    const command = args[0];
    
    if (!command) {
      showHelp();
      process.exit(0);
    }
    
    switch (command) {
      case 'create-code':
        await createCode();
        break;
      case 'list-codes':
        await listCodes();
        break;
      case 'revoke-code':
        await revokeCode();
        break;
      case 'help':
      default:
        showHelp();
        break;
    }
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  } finally {
    rl.close();
  }
}

function showHelp() {
  console.log(`
Portal Code Management CLI

Usage:
  npm run portal-code -- <command>

Commands:
  create-code    Create a new portal access code for a brand
  list-codes     List all active portal codes
  revoke-code    Revoke an existing portal code
  help           Show this help message
  `);
}

async function createCode() {
  try {
    // Get all brands
    const allBrands = await db.query.brands.findMany({
      orderBy: [desc(brands.name)]
    });
    
    if (allBrands.length === 0) {
      console.log('No brands found in the database.');
      process.exit(0);
    }
    
    // Display brands
    console.log('\nAvailable brands:');
    allBrands.forEach((brand, index) => {
      console.log(`${index + 1}. ${brand.name} (ID: ${brand.id})`);
    });
    
    // Prompt for brand selection
    const brandIndex = await new Promise<number>((resolve) => {
      rl.question('\nSelect a brand by number: ', (answer) => {
        const index = parseInt(answer) - 1;
        if (isNaN(index) || index < 0 || index >= allBrands.length) {
          console.log('Invalid selection. Please try again.');
          process.exit(1);
        }
        resolve(index);
      });
    });
    
    const selectedBrand = allBrands[brandIndex];
    
    // Generate portal code
    const portalCode = generatePortalCode();
    
    // Store the portal code
    const [newCode] = await db.insert(brandPortalCodes).values({
      brandId: selectedBrand.id,
      code: portalCode.code,
      hash: portalCode.hash,
      expiresAt: portalCode.expiresAt,
      isActive: true
    }).returning();
    
    console.log(`\n✅ Portal code created successfully for ${selectedBrand.name}:`);
    console.log(`\nCode: ${portalCode.code}`);
    console.log(`Expires: ${portalCode.expiresAt.toLocaleDateString()}`);
    console.log('\nShare this code with the sponsor to access their portal.');
    
  } catch (error) {
    console.error('Error creating portal code:', error);
    process.exit(1);
  }
}

async function listCodes() {
  try {
    // Get all active codes with brand info
    const codes = await db.query.brandPortalCodes.findMany({
      where: eq(brandPortalCodes.isActive, true),
      with: {
        brand: true
      },
      orderBy: [desc(brandPortalCodes.createdAt)]
    });
    
    if (codes.length === 0) {
      console.log('No active portal codes found.');
      process.exit(0);
    }
    
    console.log('\nActive Portal Codes:');
    console.log('-------------------');
    
    codes.forEach((code, index) => {
      console.log(`${index + 1}. Brand: ${code.brand.name}`);
      console.log(`   Code: ${code.code}`);
      console.log(`   Created: ${code.createdAt.toLocaleDateString()}`);
      console.log(`   Expires: ${code.expiresAt ? code.expiresAt.toLocaleDateString() : 'Never'}`);
      console.log(`   Last Used: ${code.lastUsedAt ? code.lastUsedAt.toLocaleDateString() : 'Never'}`);
      console.log('-------------------');
    });
    
  } catch (error) {
    console.error('Error listing portal codes:', error);
    process.exit(1);
  }
}

async function revokeCode() {
  try {
    // Get all active codes with brand info
    const codes = await db.query.brandPortalCodes.findMany({
      where: eq(brandPortalCodes.isActive, true),
      with: {
        brand: true
      },
      orderBy: [desc(brandPortalCodes.createdAt)]
    });
    
    if (codes.length === 0) {
      console.log('No active portal codes found to revoke.');
      process.exit(0);
    }
    
    // Display codes
    console.log('\nActive Portal Codes:');
    codes.forEach((code, index) => {
      console.log(`${index + 1}. ${code.brand.name}: ${code.code}`);
    });
    
    // Prompt for code selection
    const codeIndex = await new Promise<number>((resolve) => {
      rl.question('\nSelect a code to revoke by number: ', (answer) => {
        const index = parseInt(answer) - 1;
        if (isNaN(index) || index < 0 || index >= codes.length) {
          console.log('Invalid selection. Please try again.');
          process.exit(1);
        }
        resolve(index);
      });
    });
    
    const selectedCode = codes[codeIndex];
    
    // Confirm revocation
    const confirmation = await new Promise<boolean>((resolve) => {
      rl.question(`\nAre you sure you want to revoke the code ${selectedCode.code} for ${selectedCode.brand.name}? (y/n): `, (answer) => {
        resolve(answer.toLowerCase() === 'y');
      });
    });
    
    if (!confirmation) {
      console.log('Operation cancelled.');
      process.exit(0);
    }
    
    // Revoke the code
    await db.update(brandPortalCodes)
      .set({ isActive: false })
      .where(eq(brandPortalCodes.id, selectedCode.id));
    
    console.log(`\n✅ Portal code ${selectedCode.code} for ${selectedCode.brand.name} has been revoked.`);
    
  } catch (error) {
    console.error('Error revoking portal code:', error);
    process.exit(1);
  }
}

main(); 