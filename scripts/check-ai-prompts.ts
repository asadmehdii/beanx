import { db } from '../server/db';
import { aiPrompts, brands } from '../shared/schema';
import { eq } from 'drizzle-orm';

async function checkAiPrompts() {
  try {
    console.log('Checking AI prompts...');
    
    const allPrompts = await db.select({
      id: aiPrompts.id,
      brandId: aiPrompts.brandId,
      brandName: brands.name,
      prompt: aiPrompts.prompt,
      isActive: aiPrompts.isActive,
      type: aiPrompts.type,
      createdAt: aiPrompts.createdAt
    })
    .from(aiPrompts)
    .leftJoin(brands, eq(aiPrompts.brandId, brands.id));
    
    console.log('Available AI prompts:');
    console.table(allPrompts);
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error checking AI prompts:', error);
    process.exit(1);
  }
}

checkAiPrompts(); 