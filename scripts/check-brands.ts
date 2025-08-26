import { db } from '../server/db';
import { brands } from '../shared/schema';

async function checkBrands() {
  try {
    console.log('Checking available brands...');
    
    const allBrands = await db.select().from(brands);
    
    console.log('Available brands:');
    console.table(allBrands);
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error checking brands:', error);
    process.exit(1);
  }
}

checkBrands(); 