import { db } from '../db.js';
import { brands } from '../../shared/schema.js';
import { eq } from 'drizzle-orm';

export async function getCpmThousandCents(brandId: number): Promise<number> {
  const [row] = await db.select().from(brands).where(eq(brands.id, brandId));
  if (!row) return 0;
  const cpm = (row as any).cpmThousandCents as number | null | undefined;
  if (typeof cpm === 'number' && cpm >= 0) return Math.round(cpm);
  const ppmCents = (row as any).payoutPerMillionCents as number | null | undefined;
  if (typeof ppmCents === 'number' && ppmCents >= 0) return Math.round(ppmCents / 1000);
  const legacyPpm = (row as any).payoutPerMillion as number | null | undefined;
  if (typeof legacyPpm === 'number' && legacyPpm >= 0) return Math.round(legacyPpm / 1000);
  return 0;
} 