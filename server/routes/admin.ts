import express from 'express';
import { db } from '../db.js';
import { isAdminAuthenticated } from '../admin-auth.js';
import { 
  users, 
  publishedVideos, 
  paymentRecords, 
  fraudDetection, 
  adminActionLog,
  kycDocuments,
  brands,
  aiPrompts,
  brandPortalCodes,
  paymentRequests
} from '../../shared/schema.js';
import { eq, and, count, sum, desc, sql, gte, lte, or, isNull } from 'drizzle-orm';
// @ts-ignore: no type definitions for direct-sql-commands
import { createAiPromptsTableSQL } from '../../scripts/direct-sql-commands.js';
import { storage } from '../storage.js';
import { z } from 'zod';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { slugify } from '../uploadUtils.js';
import { generatePortalCode } from '../utils/portal-code.js';
import Stripe from 'stripe';

const router = express.Router();

// Middleware to check if user is admin, but allow public admin endpoints to pass through
router.use((req, res, next) => {
  const publicPaths = ['/login', '/logout', '/me'];
  if (publicPaths.includes(req.path)) return next();
  return isAdminAuthenticated(req, res, next);
});

// Route temporaire pour créer la table ai_prompts
router.post('/setup-ai-prompts', async (req, res) => {
  try {
    console.log('Creating AI prompts table...');
    await db.execute(sql.raw(createAiPromptsTableSQL));
    console.log('✅ AI prompts table created successfully');
    res.json({ success: true, message: 'AI prompts table created successfully' });
  } catch (error) {
    console.error('❌ Error creating AI prompts table:', error);
    res.status(500).json({ error: 'Failed to create AI prompts table', details: error });
  }
});

// Multer configuration for logo uploads
const logoStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadsDir = path.join(process.cwd(), 'uploads', 'logos');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const sponsorName = req.body.sponsorName || req.params.sponsorName || 'sponsor';
    const filename = `${slugify(sponsorName)}logo${ext}`;
    cb(null, filename);
  }
});

const logoUpload = multer({ 
  storage: logoStorage,
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files (JPEG, PNG, WebP) are allowed'));
    }
  }
});

// Schema for sponsor validation
const sponsorSchema = z.object({
  name: z.string().min(1, "Le nom est requis"),
  logoUrl: z.string().optional(),
  payoutPerMillion: z.number().default(100000),
  bonus: z.string().nullable().optional(),
  tag: z.string().nullable().optional(),
  aiPrompt: z.string().optional(),
  bannedWords: z.array(z.string()).optional(),
  requiredVisuals: z.array(z.string()).optional(),
  active: z.boolean().default(true),
  category: z.string().optional(),
  criteriaLine1: z.string().max(280).optional(),
  criteriaLine2: z.string().max(280).optional()
});

// GET /api/admin/sponsors - Get all sponsors
router.get('/sponsors', async (req, res) => {
  try {
    const sponsors = await storage.getAllSponsors();
    res.json(sponsors);
  } catch (error) {
    console.error('Error fetching sponsors:', error);
    res.status(500).json({ message: 'Error fetching sponsors' });
  }
});

// GET /api/admin/sponsors/:id - Get sponsor by ID
router.get('/sponsors/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: 'Invalid sponsor ID' });
    }

    const sponsor = await storage.getSponsorById(id);
    if (!sponsor) {
      return res.status(404).json({ message: 'Sponsor not found' });
    }

    res.json(sponsor);
  } catch (error) {
    console.error('Error fetching sponsor:', error);
    res.status(500).json({ message: 'Error fetching sponsor' });
  }
});

// POST /api/admin/sponsors - Create a new sponsor
router.post('/sponsors', logoUpload.single('logo'), async (req, res) => {
  try {
    console.log(`📝 Sponsor creation - Content-Type: ${req.headers['content-type']}`);
    console.log(`📝 Request body keys: ${Object.keys(req.body)}`);
    
    let sponsorData;
    
    // Déterminer si nous avons un JSON ou un form-data et parser en conséquence
    if (req.headers['content-type']?.includes('application/json')) {
      // Si c'est du JSON, utiliser directement req.body
      console.log('📝 Parsing JSON request body directly');
      sponsorData = sponsorSchema.parse(req.body);
    } else {
      // Si c'est du multipart/form-data, vérifier si le champ sponsor existe et n'est pas undefined
      console.log('📝 Parsing multipart/form-data request');
      if (req.body.sponsor && typeof req.body.sponsor === 'string') {
        try {
          sponsorData = sponsorSchema.parse(JSON.parse(req.body.sponsor));
        } catch (parseError) {
          console.error('❌ Error parsing sponsor JSON:', parseError);
          return res.status(400).json({ error: 'Invalid sponsor data format', details: (parseError as any)?.message || String(parseError) });
        }
      } else {
        // Si pas de champ sponsor JSON, essayer de parser les champs individuels
        console.log('📝 Parsing individual form fields');
        
        // Convertir les valeurs numériques et booléennes
        const payoutPerMillion = req.body.payoutPerMillion ? 
          parseInt(req.body.payoutPerMillion) : 100000;
        
        const active = req.body.active === 'true' || req.body.active === true;
        
        // Convertir les tableaux si présents
        let bannedWords = [] as string[];
        let requiredVisuals = [] as string[];
        
        if (req.body.bannedWords) {
          try {
            bannedWords = typeof req.body.bannedWords === 'string' ? 
              JSON.parse(req.body.bannedWords) : req.body.bannedWords;
          } catch (e) {
            console.warn('⚠️ Could not parse bannedWords, using empty array');
          }
        }
        
        if (req.body.requiredVisuals) {
          try {
            requiredVisuals = typeof req.body.requiredVisuals === 'string' ? 
              JSON.parse(req.body.requiredVisuals) : req.body.requiredVisuals;
          } catch (e) {
            console.warn('⚠️ Could not parse requiredVisuals, using empty array');
          }
        }
        
        // Construire l'objet sponsorData à partir des champs individuels
        sponsorData = sponsorSchema.parse({
          name: req.body.name,
          logoUrl: req.file ? `/uploads/logos/${req.file.filename}` : (sponsorData as any)?.logoUrl,
          payoutPerMillion: payoutPerMillion,
          bonus: req.body.bonus || null,
          tag: req.body.tag || null,
          aiPrompt: req.body.aiPrompt,
          bannedWords: bannedWords,
          requiredVisuals: requiredVisuals,
          active: active,
          category: req.body.category,
          criteriaLine1: req.body.criteriaLine1,
          criteriaLine2: req.body.criteriaLine2
        });
      }
    }
    
    // Vérifier que le nom du sponsor est présent
    if (!sponsorData.name) {
      return res.status(400).json({ error: 'Sponsor name is required' });
    }
    
    console.log(`📝 Creating sponsor: ${sponsorData.name}`);
    
    // Generate a slug from the name
    const slug = slugify(sponsorData.name);
    
    // Create the sponsor
    const [newSponsor] = await db.insert(brands).values({
      name: sponsorData.name,
      logoUrl: req.file ? `/uploads/logos/${req.file.filename}` : sponsorData.logoUrl,
      payoutPerMillion: sponsorData.payoutPerMillion,
      bonus: sponsorData.bonus || null,
      tag: sponsorData.tag || null,
      aiPrompt: sponsorData.aiPrompt,
      bannedWords: sponsorData.bannedWords ? JSON.stringify(sponsorData.bannedWords) : null,
      requiredVisuals: sponsorData.requiredVisuals ? JSON.stringify(sponsorData.requiredVisuals) : null,
      active: sponsorData.active,
      criteriaLine1: sponsorData.criteriaLine1,
      criteriaLine2: sponsorData.criteriaLine2,
      criteriaLine3: "Votre vidéo doit être conforme à nos conditions générales d'utilisation", // Fixed value
      // Add new fields
      slug,
      defaultCpm: sponsorData.payoutPerMillion,
      criteriaRequired: "La vidéo doit être conforme aux directives de la marque",
      criteriaMayInclude: "Mentions spécifiques recommandées par la marque",
      brandPrompt: sponsorData.aiPrompt || `Vérifier que la vidéo est adaptée à la marque ${sponsorData.name}`
    }).returning();
    
    // Generate a portal access code
    const portalCode = generatePortalCode();

    // Store the portal code
    try {
      const [newPortalCode] = await db.insert(brandPortalCodes).values({
        brandId: newSponsor.id,
        code: portalCode.code,
        hash: portalCode.hash,
        expiresAt: portalCode.expiresAt,
        createdByAdminId: req.admin!.id,
        isActive: true
      }).returning();
      
      console.log(`✅ Portal code created successfully for sponsor ${newSponsor.id}`);
    } catch (portalCodeError) {
      console.error('❌ Error creating portal code:', portalCodeError);
      // Continuer même si la création du code échoue
    }

    // Log admin action
    await db.insert(adminActionLog).values({
      adminId: req.admin!.id,
      action: 'created sponsor',
      entityType: 'brand',
      entityId: newSponsor.id,
      details: { name: sponsorData.name }
    });
    
    console.log(`✅ Sponsor created successfully: ${newSponsor.id} - ${newSponsor.name}`);
    
    // Return the new sponsor with the portal code
    res.status(201).json({
      ...newSponsor,
      portalCode: portalCode.code
    });
  } catch (error) {
    const message = (error as any)?.message || String(error);
    console.error('❌ Error creating sponsor:', error);
    res.status(500).json({ error: 'Failed to create sponsor', details: message });
  }
});

// PUT /api/admin/sponsors/:id - Update sponsor
router.put('/sponsors/:id', logoUpload.fields([{ name: 'logo', maxCount: 1 }, { name: 'overlay', maxCount: 1 }]), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: 'Invalid sponsor ID' });
    }

    // Fetch existing sponsor to preserve values when not provided
    const existing = await db.query.brands.findFirst({ where: eq(brands.id, id) });
    if (!existing) {
      return res.status(404).json({ message: 'Sponsor not found' });
    }

    // Zod schema tolerant to naming
    const relativeOrHttpUrl = z.string().min(1).refine((s) => {
      try {
        if (s.startsWith('/')) return true;
        const u = new URL(s);
        return u.protocol === 'http:' || u.protocol === 'https:';
      } catch {
        return false;
      }
    }, { message: 'Must be http(s) URL or server absolute path' });

    const updateSchema = z.object({
      name: z.string().min(1).optional(),
      payout_per_million_cents: z.coerce.number().int().nonnegative().optional(),
      payoutPerMillion: z.coerce.number().int().nonnegative().optional(),
      payoutPerMillionCents: z.coerce.number().int().nonnegative().optional(),
      payout_per_million_usd: z.coerce.number().nonnegative().optional(),
      payoutPerMillionUsd: z.coerce.number().nonnegative().optional(),
      is_active: z.coerce.boolean().optional(),
      active: z.coerce.boolean().optional(),
      criteria_required: z.string().optional(),
      criteria_may_include: z.string().optional(),
      criteriaLine1: z.string().optional(),
      criteriaLine2: z.string().optional(),
      logo_url: relativeOrHttpUrl.optional(),
      logoUrl: relativeOrHttpUrl.optional(),
      overlay_url: relativeOrHttpUrl.optional(),
      overlayGifUrl: relativeOrHttpUrl.optional(),
      slug: z.string().optional(),
      bonus: z.string().nullable().optional(),
      tag: z.string().nullable().optional(),
      ai_prompt: z.string().optional(),
      aiPrompt: z.string().optional(),
      bannedWords: z.preprocess((v)=> typeof v === 'string' ? safeJsonArray(v) : v, z.array(z.string()).optional()),
      requiredVisuals: z.preprocess((v)=> typeof v === 'string' ? safeJsonArray(v) : v, z.array(z.string()).optional()),
    });

    function safeJsonArray(v: any): string[] | undefined {
      try { const arr = JSON.parse(String(v)); return Array.isArray(arr) ? arr : undefined; } catch { return undefined; }
    }

    // Parse body directly (multipart fields come in req.body)
    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid fields', issues: parsed.error.errors });
    }
    const body = parsed.data as any;

    // Determine payout per million (in cents), accept multiple aliases
    const usdToCents = (v: any) => v == null ? undefined : Math.round(Number(v) * 100);
    const ppmCents = (
      body.payout_per_million_cents ??
      body.payoutPerMillionCents ??
      usdToCents(body.payout_per_million_usd) ??
      usdToCents(body.payoutPerMillionUsd) ??
      body.payoutPerMillion ??
      (existing as any).payoutPerMillionCents ??
      (existing as any).payoutPerMillion ??
      null
    );
    if (ppmCents == null || isNaN(Number(ppmCents))) {
      return res.status(400).json({ error: 'Invalid payout_per_million_cents' });
    }

    // Handle optional files
    const files = req.files as Record<string, Express.Multer.File[]> | undefined;
    const logoFile = files?.logo?.[0];
    const overlayFile = files?.overlay?.[0];

    // Resolve logo URL
    let newLogoUrl = existing.logoUrl || null;
    if (logoFile) {
      const sponsorNameSlug = slugify((body.name ?? existing.name));
      const ext = path.extname(logoFile.originalname) || path.extname(logoFile.filename);
      const standardFilename = `${sponsorNameSlug}logo${ext || '.png'}`;
      const destDir = path.join(process.cwd(), 'uploads', 'logos');
      if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
      const destPath = path.join(destDir, standardFilename);
      // Move/rename
      fs.renameSync(logoFile.path, destPath);
      newLogoUrl = `/uploads/logos/${standardFilename}?t=${Date.now()}`;
    } else if (body.logo_url) {
      newLogoUrl = body.logo_url;
    } else if (body.logoUrl) {
      newLogoUrl = body.logoUrl;
    }

    // Resolve overlay URL (store under logos as well for now)
    let newOverlayUrl = (existing as any).overlayGifUrl || null;
    if (overlayFile) {
      const sponsorNameSlug = slugify((body.name ?? existing.name));
      const ext = path.extname(overlayFile.originalname) || path.extname(overlayFile.filename);
      const standardFilename = `${sponsorNameSlug}overlay${ext || '.png'}`;
      const destDir = path.join(process.cwd(), 'uploads', 'logos');
      if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
      const destPath = path.join(destDir, standardFilename);
      fs.renameSync(overlayFile.path, destPath);
      newOverlayUrl = `/uploads/logos/${standardFilename}?t=${Date.now()}`;
    } else if (body.overlay_url) {
      newOverlayUrl = body.overlay_url;
    } else if (body.overlayGifUrl) {
      newOverlayUrl = body.overlayGifUrl;
    }

    // Build updates merging provided fields
    const cpmThousandCents = Math.round(Number(ppmCents) / 1000);
    const updatedSet: any = {
      name: (body.name ?? existing.name),
      payoutPerMillionCents: Number(ppmCents),
      payoutPerMillion: Number(ppmCents),
      cpmThousandCents: cpmThousandCents,
      active: (body.active ?? body.is_active ?? existing.active),
      criteriaPrimary: (body.criteria_required ?? body.criteriaLine1 ?? existing.criteriaPrimary),
      criteriaExamples: (body.criteria_may_include ?? body.criteriaLine2 ?? existing.criteriaExamples),
      logoUrl: newLogoUrl ?? existing.logoUrl,
      overlayGifUrl: newOverlayUrl ?? (existing as any).overlayGifUrl ?? null,
      slug: body.slug ?? (existing as any).slug,
      bonus: (body.bonus !== undefined ? body.bonus : existing.bonus),
      tag: (body.tag !== undefined ? body.tag : existing.tag),
      aiPrompt: (body.ai_prompt ?? body.aiPrompt ?? existing.aiPrompt),
    };

    if (body.bannedWords !== undefined) {
      updatedSet.bannedWords = JSON.stringify(body.bannedWords);
    }
    if (body.requiredVisuals !== undefined) {
      updatedSet.requiredVisuals = JSON.stringify(body.requiredVisuals);
    }

    // Update record
    await db.update(brands)
      .set(updatedSet)
      .where(eq(brands.id, id));

    const updatedSponsor = await storage.getSponsorById(id);
    console.log('admin_update_sponsor_success', { id, name: updatedSet.name, payoutPerMillionUsd: (Number(ppmCents)/100).toFixed(2), cpmThousandCents });
    return res.json(updatedSponsor);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid fields', issues: error.errors });
    }
    console.error('Error updating sponsor:', error);
    return res.status(500).json({ message: 'Error updating sponsor' });
  }
});

// DELETE /api/admin/sponsors/:id - Delete sponsor
router.delete('/sponsors/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: 'Invalid sponsor ID' });
    }

    const sponsor = await storage.getSponsorById(id);
    if (!sponsor) {
      return res.status(404).json({ message: 'Sponsor not found' });
    }

    try {
      // Tenter de supprimer le sponsor (vérifie les références en interne)
      await storage.deleteSponsor(id);
      
      // Si la suppression a réussi, supprimer les fichiers associés
      if (sponsor.logoUrl && !sponsor.logoUrl.startsWith('http')) {
        const logoPath = path.join(process.cwd(), sponsor.logoUrl.replace(/^\//, ''));
        if (fs.existsSync(logoPath)) {
          fs.unlinkSync(logoPath);
          console.log(`✅ Deleted logo file: ${logoPath}`);
        }
      }

      // Supprimer le prompt AI si existant
      await storage.deleteAIPrompt(id);
      
      // Log admin action
      await db.insert(adminActionLog).values({
        adminId: req.admin!.id,
        action: 'deleted sponsor',
        entityType: 'brand',
        entityId: id,
        details: { name: sponsor.name }
      });
      
      res.json({ message: 'Sponsor deleted successfully' });
    } catch (error) {
      if ((error as any).code === 'SPONSOR_HAS_REFERENCES') {
        // Renvoyer un code 409 Conflict avec les détails des références
        return res.status(409).json({
          error: 'Cannot delete sponsor with linked videos',
          videosCount: (error as any).details.videosCount,
          publishedVideosCount: (error as any).details.publishedVideosCount,
          message: 'This sponsor has linked videos. Please archive it or reassign the videos first.'
        });
      }
      
      // Autres erreurs
      throw error;
    }
  } catch (error) {
    console.error('Error deleting sponsor:', error);
    res.status(500).json({ message: 'Error deleting sponsor' });
  }
});

// POST /api/admin/sponsors/:id/archive - Archive sponsor
router.post('/sponsors/:id/archive', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: 'Invalid sponsor ID' });
    }

    const sponsor = await storage.getSponsorById(id);
    if (!sponsor) {
      return res.status(404).json({ message: 'Sponsor not found' });
    }

    // Archiver le sponsor
    await storage.archiveSponsor(id);
    
    // Log admin action
    await db.insert(adminActionLog).values({
      adminId: req.admin!.id,
      action: 'archived sponsor',
      entityType: 'brand',
      entityId: id,
      details: { name: sponsor.name }
    });
    
    res.json({ 
      message: 'Sponsor archived successfully',
      sponsor: {
        ...sponsor,
        active: false
      }
    });
  } catch (error) {
    console.error('Error archiving sponsor:', error);
    res.status(500).json({ message: 'Error archiving sponsor' });
  }
});

// POST /api/admin/sponsors/:id/reassign - Reassign sponsor videos to another sponsor
router.post('/sponsors/:id/reassign', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: 'Invalid sponsor ID' });
    }
    
    // Valider le targetBrandId
    const targetBrandId = parseInt(req.body.targetBrandId);
    if (isNaN(targetBrandId)) {
      return res.status(400).json({ message: 'Invalid target sponsor ID' });
    }
    
    // Vérifier que les deux sponsors existent
    const sourceSponsor = await storage.getSponsorById(id);
    if (!sourceSponsor) {
      return res.status(404).json({ message: 'Source sponsor not found' });
    }
    
    const targetSponsor = await storage.getSponsorById(targetBrandId);
    if (!targetSponsor) {
      return res.status(404).json({ message: 'Target sponsor not found' });
    }
    
    // Réassigner les vidéos
    const result = await storage.reassignSponsor(id, targetBrandId);
    
    // Log admin action
    await db.insert(adminActionLog).values({
      adminId: req.admin!.id,
      action: 'reassigned sponsor',
      entityType: 'brand',
      entityId: id,
      details: { 
        sourceName: sourceSponsor.name, 
        targetName: targetSponsor.name,
        videosCount: result.videosCount,
        publishedVideosCount: result.publishedVideosCount
      }
    });
    
    res.json({ 
      message: 'Sponsor videos reassigned successfully',
      result
    });
  } catch (error) {
    console.error('Error reassigning sponsor:', error);
    res.status(500).json({ message: 'Error reassigning sponsor' });
  }
});

// POST /api/admin/sponsors/:id/logo - Upload sponsor logo
router.post('/sponsors/:id/logo', logoUpload.single('logo'), async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: 'Invalid sponsor ID' });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'No logo file provided' });
    }

    const sponsor = await storage.getSponsorById(id);
    if (!sponsor) {
      return res.status(404).json({ message: 'Sponsor not found' });
    }

    // Delete existing logo if it exists
    if (sponsor.logoUrl && !sponsor.logoUrl.startsWith('http')) {
      const oldLogoPath = path.join(process.cwd(), sponsor.logoUrl.replace(/^\//, ''));
      if (fs.existsSync(oldLogoPath)) {
        fs.unlinkSync(oldLogoPath);
        console.log(`✅ Deleted old logo: ${oldLogoPath}`);
      }
    }

    // Generate standardized logo filename
    const sponsorNameSlug = slugify(sponsor.name);
    const ext = path.extname(req.file.filename);
    const standardFilename = `${sponsorNameSlug}logo${ext}`;
    const standardPath = path.join(path.dirname(req.file.path), standardFilename);

    // Rename uploaded file to standard format
    if (req.file.filename !== standardFilename) {
      fs.renameSync(req.file.path, standardPath);
    }

    // Update sponsor with new logo URL (relative path)
    const logoUrl = `/uploads/logos/${standardFilename}?t=${Date.now()}`;
    await storage.updateSponsor(id, { logoUrl });

    console.log(`✅ Logo uploaded for sponsor ${sponsor.name}: ${logoUrl}`);

    res.json({ 
      message: 'Logo uploaded successfully',
      logoUrl,
      filename: standardFilename
    });
  } catch (error) {
    console.error('Error uploading logo:', error);
    res.status(500).json({ message: 'Error uploading logo' });
  }
});

// POST /api/admin/sponsors/quick-add - Quick add sponsor (simplified form)
router.post('/sponsors/quick-add', logoUpload.single('logo'), async (req, res) => {
  try {
    const { aiPrompt, sponsorName } = req.body;

    if (!aiPrompt || !sponsorName) {
      return res.status(400).json({ 
        message: 'Le nom du sponsor et le prompt IA sont requis' 
      });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'Le logo est requis' });
    }

    // Check if sponsor already exists
    const existingSponsor = await storage.getSponsorByName(sponsorName);
    if (existingSponsor) {
      return res.status(400).json({ message: 'Un sponsor avec ce nom existe déjà' });
    }

    // Generate standardized logo filename
    const sponsorNameSlug = slugify(sponsorName);
    const ext = path.extname(req.file.filename);
    const standardFilename = `${sponsorNameSlug}logo${ext}`;
    const standardPath = path.join(path.dirname(req.file.path), standardFilename);

    // Rename uploaded file to standard format
    if (req.file.filename !== standardFilename) {
      fs.renameSync(req.file.path, standardPath);
    }

    const logoUrl = `/uploads/logos/${standardFilename}`;

    // Create sponsor with minimal required data
    const sponsorData = {
      name: sponsorName,
      logoUrl,
      aiPrompt,
      payoutPerMillion: 100000, // Default value
      active: true
    };

    const sponsor = await storage.createSponsor(sponsorData);
    
    // Create AI prompt entry
    await storage.createOrUpdateAIPrompt(sponsor.id, aiPrompt);

    console.log(`✅ Quick-added sponsor: ${sponsorName} with ID ${sponsor.id}`);

    res.status(201).json({
      message: 'Sponsor ajouté avec succès',
      sponsor,
      promptCreated: true,
      logoUploaded: true
    });
  } catch (error) {
    console.error('Error quick-adding sponsor:', error);
    res.status(500).json({ message: 'Error creating sponsor' });
  }
});

// POST /api/admin/sponsors/:id/unarchive - Unarchive sponsor
router.post('/sponsors/:id/unarchive', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: 'Invalid sponsor ID' });
    }

    const sponsor = await storage.getSponsorById(id);
    if (!sponsor) {
      return res.status(404).json({ message: 'Sponsor not found' });
    }

    // Désarchiver le sponsor
    await storage.unarchiveSponsor(id);
    
    // Log admin action
    await db.insert(adminActionLog).values({
      adminId: req.admin!.id,
      action: 'unarchived sponsor',
      entityType: 'brand',
      entityId: id,
      details: { name: sponsor.name }
    });
    
    res.json({ 
      message: 'Sponsor unarchived successfully',
      sponsor: {
        ...sponsor,
        active: true
      }
    });
  } catch (error) {
    console.error('Error unarchiving sponsor:', error);
    res.status(500).json({ message: 'Error unarchiving sponsor' });
  }
});

// POST /api/admin/sponsors/:id/generate-code - Generate new portal code
router.post('/sponsors/:id/generate-code', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: 'Invalid sponsor ID' });
    }

    const sponsor = await storage.getSponsorById(id);
    if (!sponsor) {
      return res.status(404).json({ message: 'Sponsor not found' });
    }

    // Générer un nouveau code d'accès
    const { code } = await storage.generateNewPortalCode(id, req.admin!.id);
    
    // Log admin action
    await db.insert(adminActionLog).values({
      adminId: req.admin!.id,
      action: 'generated portal code',
      entityType: 'brand',
      entityId: id,
      details: { name: sponsor.name }
    });
    
    res.json({ 
      message: 'New portal code generated successfully',
      code,
      sponsor: {
        ...sponsor
      }
    });
  } catch (error) {
    console.error('Error generating portal code:', error);
    res.status(500).json({ message: 'Error generating portal code' });
  }
});

// List pending withdrawal requests
router.get('/withdrawals', async (req, res) => {
  try {
    const status = (req.query.status as string) || 'pending';
    const rows = await db.execute(sql`
      SELECT pr.id, pr.user_id, pr.amount, pr.status, pr.created_at, pr.updated_at, pr.request_details,
             u.username, u.email
      FROM payment_requests pr
      JOIN users u ON u.id = pr.user_id
      WHERE pr.status = ${status}
      ORDER BY pr.created_at ASC
    `);
    const data = (rows as any).rows?.map((r: any) => ({
      id: r.id,
      userId: r.user_id,
      amount: Number(r.amount || 0),
      status: r.status,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      requestDetails: typeof r.request_details === 'string' ? JSON.parse(r.request_details) : r.request_details,
      username: r.username,
      email: r.email,
    })) || [];
    res.json(data);
  } catch (e) {
    console.error('Error listing withdrawals:', e);
    res.status(500).json({ error: 'Failed to list withdrawals' });
  }
});

// Approve a withdrawal request (after 4 days)
router.post('/withdrawals/:id/approve', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });

    // Fetch request
    const prRows = await db.execute(sql`SELECT * FROM payment_requests WHERE id = ${id} LIMIT 1`);
    const pr = (prRows as any).rows?.[0];
    if (!pr) return res.status(404).json({ error: 'Withdrawal not found' });
    if (pr.status !== 'pending') return res.status(400).json({ error: 'Withdrawal not pending' });

    // Check 4-day delay
    const createdAt = new Date(pr.created_at || pr.createdAt || Date.now());
    const eligibleAt = new Date(createdAt.getTime() + 4 * 24 * 60 * 60 * 1000);
    if (new Date() < eligibleAt) {
      return res.status(400).json({ error: 'Withdrawal not yet eligible (4 days validation period)' });
    }

    // Parse details and apply decisions
    const body = req.body || {};
    const details = typeof pr.request_details === 'string' ? JSON.parse(pr.request_details) : (pr.request_details || {});
    const videos: any[] = Array.isArray(details.videos) ? details.videos : [];
    const approvedSet = new Set<number>(Array.isArray(body.approvedVideoIds) ? body.approvedVideoIds.map((v: any) => Number(v)) : []);

    // If admin didn't provide explicit list, auto-approve non-flagged, auto-reject flagged
    const hasExplicit = approvedSet.size > 0;

    let totalViews = 0;
    let approvedViews = 0;

    const updatedVideos = videos.map((v) => {
      const vid = { ...v } as any;
      const idNum = Number(vid.publishedVideoId);
      const flagged = !!vid.flagged;
      const approve = hasExplicit ? approvedSet.has(idNum) : !flagged;
      vid.decision = approve ? 'approved' : 'rejected';
      vid.consumed = true; // mark consumed regardless to avoid reuse
      const viewsEligible = Number(vid.views_eligible || 0);
      if (approve) approvedViews += viewsEligible;
      totalViews += Number(vid.views_total || 0);
      return vid;
    });

    const requestedAmount = Number(pr.amount || 0);
    const ratio = totalViews > 0 ? (approvedViews / totalViews) : 0;
    const finalAmount = Math.max(0, Number((requestedAmount * ratio).toFixed(2)));

    // Increment views_already_paid for all videos used (approved or rejected) with the eligible snapshot
    for (const vid of updatedVideos) {
      const inc = Number(vid.views_eligible || 0);
      if (inc > 0) {
        await db.execute(sql`
          UPDATE published_videos
          SET views_already_paid = COALESCE(views_already_paid, 0) + ${inc}
          WHERE id = ${Number(vid.publishedVideoId)}
        `);
      }
    }

    // Fetch user's stripe account
    const userRow = await db.query.users.findFirst({ where: eq(users.id, pr.user_id) });
    const destination = (userRow as any)?.stripeAccountId || (userRow as any)?.stripe_account_id;
    if (!destination) return res.status(400).json({ error: 'User has no Stripe account' });

    // Stripe transfer
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '');
    const transfer = await stripe.transfers.create({
      amount: Math.round(finalAmount * 100),
      currency: (process.env.STRIPE_CURRENCY || 'usd') as any,
      destination,
      transfer_group: `withdrawal:${id}`
    });

    // Update record with confirmation and decisions
    const newDetails = {
      ...(details || {}),
      decisionsAt: new Date().toISOString(),
      videos: updatedVideos,
      finalAmount
    };

    await db.execute(sql`
      UPDATE payment_requests
      SET amount = ${finalAmount},
          status = 'confirmed',
          stripe_transfer_id = ${transfer.id},
          processed_by_admin_id = ${req.admin!.id},
          processed_at = NOW(),
          updated_at = NOW(),
          request_details = ${JSON.stringify(newDetails)}::jsonb
      WHERE id = ${id}
    `);

    // Log admin action
    await db.insert(adminActionLog).values({
      adminId: req.admin!.id,
      action: 'approved withdrawal',
      entityType: 'payment_request',
      entityId: id,
      details: { finalAmount, transferId: transfer.id }
    });

    res.json({ id, status: 'confirmed', finalAmount, transferId: transfer.id });
  } catch (e) {
    console.error('Error approving withdrawal:', e);
    res.status(500).json({ error: 'Failed to approve withdrawal' });
  }
});

// Reject a withdrawal request
router.post('/withdrawals/:id/reject', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });

    const prRows = await db.execute(sql`SELECT * FROM payment_requests WHERE id = ${id} LIMIT 1`);
    const pr = (prRows as any).rows?.[0];
    if (!pr) return res.status(404).json({ error: 'Withdrawal not found' });
    if (pr.status !== 'pending') return res.status(400).json({ error: 'Withdrawal not pending' });

    const details = typeof pr.request_details === 'string' ? JSON.parse(pr.request_details) : (pr.request_details || {});
    const updatedVideos = (Array.isArray(details.videos) ? details.videos : []).map((v: any) => ({ ...v, decision: 'rejected', consumed: true }));
    const newDetails = { ...(details || {}), decisionsAt: new Date().toISOString(), videos: updatedVideos };

    await db.execute(sql`
      UPDATE payment_requests
      SET status = 'rejected',
          processed_by_admin_id = ${req.admin!.id},
          processed_at = NOW(),
          updated_at = NOW(),
          request_details = ${JSON.stringify(newDetails)}::jsonb
      WHERE id = ${id}
    `);

    await db.insert(adminActionLog).values({
      adminId: req.admin!.id,
      action: 'rejected withdrawal',
      entityType: 'payment_request',
      entityId: id,
      details: { reason: req.body?.reason || 'not specified' }
    });

    // TODO: notify user (email/push) - for now, just log
    console.log(`[ADMIN] Withdrawal ${id} rejected. User ${pr.user_id} notified.`);

    res.json({ id, status: 'rejected' });
  } catch (e) {
    console.error('Error rejecting withdrawal:', e);
    res.status(500).json({ error: 'Failed to reject withdrawal' });
  }
});

// Get all users with management data
router.get('/users', async (req, res) => {
  try {
    const usersList = await db.select({
      id: users.id,
      username: users.username,
      email: users.email,
      displayName: users.displayName,
      status: users.status,
      createdAt: users.createdAt,
      kycStatus: users.kycStatus,
      stripeAccountId: users.stripeAccountId,
      isApproved: users.isApproved,
      approvalStatus: users.approvalStatus,
      approvedCategory: users.approvedCategory,
      rejectionReason: users.rejectionReason,
    }).from(users).where(eq(users.role, 'user'));
    
    // Enhance users with additional data
    const enhancedUsers = await Promise.all(usersList.map(async (user: {
      id: number;
      username: string;
      email: string;
      displayName: string | null;
      status: string;
      createdAt: Date;
      kycStatus: string | null;
      stripeAccountId: string | null;
      isApproved: boolean | null;
      approvalStatus: string | null;
      approvedCategory: string | null;
      rejectionReason: string | null;
    }) => {
      // Get total videos
      const videosResult = await db.select({
        count: count(),
      }).from(publishedVideos).where(eq(publishedVideos.userId, user.id));
      
      const totalVideos = videosResult[0]?.count || 0;
      
      // Get total earnings
      const earningsResult = await db.select({
        total: sum(publishedVideos.earnings),
      }).from(publishedVideos).where(eq(publishedVideos.userId, user.id));
      
      const totalEarnings = earningsResult[0]?.total || 0;
      
      // Get fraud flags
      const fraudFlagsResult = await db.select({
        count: count(),
      }).from(fraudDetection).where(eq(fraudDetection.userId, user.id));
      
      const fraudFlags = fraudFlagsResult[0]?.count || 0;
      
      return {
        ...user,
        totalVideos,
        totalEarnings,
        fraudFlags,
      };
    }));
    
    res.json(enhancedUsers);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Update user status
router.put('/users/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    
    const validStatuses = ['active', 'suspended', 'pending'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid user status' });
    }
    
    const updatedUser = await db.update(users)
      .set({ status })
      .where(eq(users.id, parseInt(id)))
      .returning();
    
    if (updatedUser.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Log admin action
    await db.insert(adminActionLog).values({
      adminId: req.admin!.id,
      action: `status changed to ${status}`,
      entityType: 'user',
      entityId: parseInt(id),
      details: { status },
    });
    
    res.json(updatedUser[0]);
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error updating user status:', errorMessage);
    res.status(500).json({ error: 'Failed to update user status' });
  }
});

// Get user details with videos and payments
router.get('/users/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const user = await db.select().from(users).where(eq(users.id, parseInt(id))).limit(1);
    
    if (user.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Get user's videos
    const videos = await db.select({
      id: publishedVideos.id,
      title: publishedVideos.title,
      platform: publishedVideos.platform,
      views: publishedVideos.views,
      earnings: publishedVideos.earnings,
      status: publishedVideos.status,
      publishedAt: publishedVideos.publishedAt,
      postUrl: publishedVideos.postUrl,
    })
    .from(publishedVideos)
    .where(eq(publishedVideos.userId, parseInt(id)))
    .orderBy(desc(publishedVideos.publishedAt))
    .limit(10);
    
    // Get user's payments
    const payments = await db.select({
      id: paymentRecords.id,
      amount: paymentRecords.amount,
      status: paymentRecords.status,
      createdAt: paymentRecords.createdAt,
      paidAt: paymentRecords.paidAt,
      brandName: sql<string>`(SELECT name FROM brands WHERE id = ${paymentRecords.brandId})`,
    })
    .from(paymentRecords)
    .where(eq(paymentRecords.userId, parseInt(id)))
    .orderBy(desc(paymentRecords.createdAt))
    .limit(10);
    
    // Get fraud flags
    const fraudFlags = await db.select({
      id: fraudDetection.id,
      type: fraudDetection.type,
      severity: fraudDetection.severity,
      status: fraudDetection.status,
      createdAt: fraudDetection.createdAt,
      details: fraudDetection.details,
    })
    .from(fraudDetection)
    .where(eq(fraudDetection.userId, parseInt(id)))
    .orderBy(desc(fraudDetection.createdAt));
    
    // Get KYC documents
    const kycDocs = await db.select({
      id: kycDocuments.id,
      documentType: kycDocuments.documentType,
      status: kycDocuments.status,
      submittedAt: kycDocuments.submittedAt,
      reviewedAt: kycDocuments.reviewedAt,
      rejectionReason: kycDocuments.rejectionReason,
    })
    .from(kycDocuments)
    .where(eq(kycDocuments.userId, parseInt(id)))
    .orderBy(desc(kycDocuments.submittedAt));
    
    res.json({
      user: user[0],
      videos,
      payments,
      fraudFlags,
      kycDocuments: kycDocs,
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error fetching user details:', errorMessage);
    res.status(500).json({ error: 'Failed to fetch user details' });
  }
});

// Update KYC status
router.put('/users/:id/kyc', async (req, res) => {
  try {
    const { id } = req.params;
    const { kycStatus, rejectionReason } = req.body;
    
    const validStatuses = ['unverified', 'pending', 'verified', 'rejected'];
    if (!validStatuses.includes(kycStatus)) {
      return res.status(400).json({ error: 'Invalid KYC status' });
    }
    
    const updateData: any = { 
      kycStatus,
      kycVerifiedAt: kycStatus === 'verified' ? new Date() : null,
    };
    
    if (kycStatus === 'rejected') {
      updateData.kycRejectionReason = rejectionReason;
    }
    
    const updatedUser = await db.update(users)
      .set(updateData)
      .where(eq(users.id, parseInt(id)))
      .returning();
    
    if (updatedUser.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Log admin action
    await db.insert(adminActionLog).values({
      adminId: req.admin!.id,
      action: `KYC status changed to ${kycStatus}`,
      entityType: 'user',
      entityId: parseInt(id),
      details: { kycStatus, rejectionReason },
    });
    
    res.json(updatedUser[0]);
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error updating KYC status:', errorMessage);
    res.status(500).json({ error: 'Failed to update KYC status' });
  }
});

// Get fraud detection summary
router.get('/fraud', async (req, res) => {
  try {
    const fraudCases = await db.select({
      id: fraudDetection.id,
      userId: fraudDetection.userId,
      publishedVideoId: fraudDetection.publishedVideoId,
      type: fraudDetection.type,
      severity: fraudDetection.severity,
      status: fraudDetection.status,
      details: fraudDetection.details,
      createdAt: fraudDetection.createdAt,
      username: sql<string>`(SELECT username FROM users WHERE id = ${fraudDetection.userId})`,
      videoTitle: sql<string>`(SELECT title FROM published_videos WHERE id = ${fraudDetection.publishedVideoId})`,
    })
    .from(fraudDetection)
    .orderBy(desc(fraudDetection.createdAt));
    
    res.json(fraudCases);
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error fetching fraud cases:', errorMessage);
    res.status(500).json({ error: 'Failed to fetch fraud cases' });
  }
});

// Update fraud case status
router.put('/fraud/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;
    
    const validStatuses = ['approved', 'rejected', 'suspicious'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid fraud case status' });
    }
    
    const updatedCase = await db.update(fraudDetection)
      .set({
        status,
        reviewedById: req.admin!.id,
        reviewedAt: new Date(),
        details: {
          ...fraudDetection.details,
          reviewNotes: notes,
        },
      })
      .where(eq(fraudDetection.id, parseInt(id)))
      .returning();
    
    if (updatedCase.length === 0) {
      return res.status(404).json({ error: 'Fraud case not found' });
    }
    
    // Log admin action
    await db.insert(adminActionLog).values({
      adminId: req.admin!.id,
      action: `fraud case marked as ${status}`,
      entityType: 'fraud',
      entityId: parseInt(id),
      details: { status, notes },
    });
    
    res.json(updatedCase[0]);
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error updating fraud case status:', errorMessage);
    res.status(500).json({ error: 'Failed to update fraud case status' });
  }
});

// Get pending creators for validation
router.get('/creators/pending', async (req, res) => {
  try {
    console.log('Fetching pending creators...');
    
    // Récupérer tous les utilisateurs qui sont en attente de validation
    // ou qui n'ont pas encore de statut d'approbation défini
    // ou qui ne sont pas encore approuvés
    const pendingCreators = await db.select({
      id: users.id,
      username: users.username,
      email: users.email,
      displayName: users.displayName,
      createdAt: users.createdAt,
      approvalStatus: users.approvalStatus,
      approvedCategory: users.approvedCategory,
      rejectionReason: users.rejectionReason,
      socialData: users.socialData,
      isApproved: users.isApproved,
    })
    .from(users)
    .where(
      and(
        eq(users.role, 'user'), // Seulement les utilisateurs (pas les admins)
        or(
          eq(users.approvalStatus, 'pending'),
          isNull(users.approvalStatus),
          eq(users.isApproved, false),
          sql`${users.isApproved} IS NULL` // Inclure aussi les utilisateurs où isApproved est NULL
        )
      )
    )
    .orderBy(desc(users.createdAt));
    
    console.log(`Found ${pendingCreators.length} pending creators`);
    
    // Ensure we always return an array and set default values for missing fields
    const formattedCreators = Array.isArray(pendingCreators) ? pendingCreators.map(creator => ({
      ...creator,
      approvalStatus: creator.approvalStatus || 'pending',
      isApproved: creator.isApproved === true,
      socialData: creator.socialData || {},
    })) : [];
    
    res.json(formattedCreators);
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error fetching pending creators:', errorMessage);
    res.status(500).json({ error: 'Failed to fetch pending creators' });
  }
});

// Approve a creator
router.post('/creators/:id/approve', async (req, res) => {
  try {
    const { id } = req.params;
    const { category } = req.body;
    
    console.log(`Approving creator with ID ${id} in category ${category}`);
    
    const updatedUser = await db.update(users)
      .set({
        isApproved: true,
        approvalStatus: 'approved',
        approvedCategory: category,
        approvedAt: new Date(),
        approvedByAdminId: req.admin!.id,
      })
      .where(eq(users.id, parseInt(id)))
      .returning();
    
    if (updatedUser.length === 0) {
      console.error(`User with ID ${id} not found`);
      return res.status(404).json({ error: 'User not found' });
    }
    
    console.log(`Successfully approved user:`, updatedUser[0]);
    
    // Log admin action
    await db.insert(adminActionLog).values({
      adminId: req.admin!.id,
      action: 'creator approved',
      entityType: 'user',
      entityId: parseInt(id),
      details: { category },
    });
    
    res.json(updatedUser[0]);
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error approving creator:', errorMessage);
    res.status(500).json({ error: 'Failed to approve creator' });
  }
});

// Reject a creator
router.post('/creators/:id/reject', async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    
    const updatedUser = await db.update(users)
      .set({
        isApproved: false,
        approvalStatus: 'rejected',
        rejectionReason: reason,
        approvedAt: new Date(),
        approvedByAdminId: req.admin!.id,
      })
      .where(eq(users.id, parseInt(id)))
      .returning();
    
    if (updatedUser.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Log admin action
    await db.insert(adminActionLog).values({
      adminId: req.admin!.id,
      action: 'creator rejected',
      entityType: 'user',
      entityId: parseInt(id),
      details: { reason },
    });
    
    res.json(updatedUser[0]);
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error rejecting creator:', errorMessage);
    res.status(500).json({ error: 'Failed to reject creator' });
  }
});

// Get dashboard summary
router.get('/dashboard', async (req, res) => {
  try {
    // Get total creators
    const totalCreatorsResult = await db.select({
      count: count(),
    }).from(users).where(eq(users.role, 'user'));
    
    const totalCreators = totalCreatorsResult[0]?.count || 0;
    
    // Get pending payments
    const pendingPaymentsResult = await db.select({
      count: count(),
    }).from(paymentRecords).where(eq(paymentRecords.status, 'pending'));
    
    const pendingPayments = pendingPaymentsResult[0]?.count || 0;
    
    // Get total payments sent
    const totalPaymentsResult = await db.select({
      count: count(),
    }).from(paymentRecords).where(eq(paymentRecords.status, 'paid'));
    
    const totalPaymentsSent = totalPaymentsResult[0]?.count || 0;
    
    // Get active sponsors
    const activeSponsorsResult = await db.select({
      count: count(),
    }).from(users).where(and(eq(users.role, 'user'), eq(users.status, 'active')));
    
    const activeSponsors = activeSponsorsResult[0]?.count || 0;
    
    // Get fraud alerts
    const fraudAlertsResult = await db.select({
      count: count(),
    }).from(fraudDetection).where(eq(fraudDetection.status, 'pending'));
    
    const fraudAlerts = fraudAlertsResult[0]?.count || 0;
    
    // Get recent activity
    const recentActivity = await db.select({
      action: adminActionLog.action,
      entityType: adminActionLog.entityType,
      createdAt: adminActionLog.createdAt,
      adminName: sql<string>`(SELECT username FROM admin_users WHERE id = ${adminActionLog.adminId})`,
    })
    .from(adminActionLog)
    .orderBy(desc(adminActionLog.createdAt))
    .limit(10);
    
    res.json({
      totalCreators,
      totalPaymentsSent,
      pendingPayments,
      activeSponsors,
      fraudAlerts,
      recentActivity,
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error fetching dashboard summary:', errorMessage);
    res.status(500).json({ error: 'Failed to fetch dashboard summary' });
  }
});

// Get payments summary
router.get('/payments', async (req, res) => {
  try {
    const userPayments = await db.select({
      userId: users.id,
      username: users.username,
      email: users.email,
      displayName: users.displayName,
      totalOwed: sql<number>`COALESCE(SUM(${paymentRecords.amount}), 0)`,
    })
    .from(users)
    .leftJoin(paymentRecords, eq(users.id, paymentRecords.userId))
    .where(eq(users.role, 'user'))
    .groupBy(users.id, users.username, users.email, users.displayName)
    .having(sql`COALESCE(SUM(${paymentRecords.amount}), 0) > 0`)
    .orderBy(desc(sql`COALESCE(SUM(${paymentRecords.amount}), 0)`));
    
    res.json(userPayments);
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error fetching payments summary:', errorMessage);
    res.status(500).json({ error: 'Failed to fetch payments summary' });
  }
});

// Mark all payments as paid for a user
router.post('/payments/mark-as-paid', async (req, res) => {
  try {
    const { userId } = req.body;
    
    const updatedPayments = await db.update(paymentRecords)
      .set({
        status: 'paid',
        paidAt: new Date(),
      })
      .where(eq(paymentRecords.userId, userId))
      .returning();
    
    // Log admin action
    await db.insert(adminActionLog).values({
      adminId: req.admin!.id,
      action: 'marked all payments as paid',
      entityType: 'user',
      entityId: userId,
      details: { paymentCount: updatedPayments.length },
    });
    
    res.json({ success: true, updatedPayments });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error marking payments as paid:', errorMessage);
    res.status(500).json({ error: 'Failed to mark payments as paid' });
  }
});

// Get all AI prompts
router.get('/prompts', async (req, res) => {
  try {
    const allPrompts = await db.select({
      id: aiPrompts.id,
      brandId: aiPrompts.brandId,
      prompt: aiPrompts.prompt,
      isActive: aiPrompts.isActive,
      type: aiPrompts.type,
      createdAt: aiPrompts.createdAt,
      updatedAt: aiPrompts.updatedAt,
      brandName: brands.name,
      brandLogo: brands.logoUrl
    })
    .from(aiPrompts)
    .leftJoin(brands, eq(aiPrompts.brandId, brands.id))
    .orderBy(desc(aiPrompts.createdAt));
    
    res.json(allPrompts);
  } catch (error) {
    console.error('Error fetching AI prompts:', error);
    res.status(500).json({ error: 'Failed to fetch AI prompts' });
  }
});

// Get AI prompts for a specific brand
router.get('/prompts/brand/:brandId', async (req, res) => {
  try {
    const { brandId } = req.params;
    
    const brandPrompts = await db.select({
      id: aiPrompts.id,
      brandId: aiPrompts.brandId,
      prompt: aiPrompts.prompt,
      isActive: aiPrompts.isActive,
      type: aiPrompts.type,
      createdAt: aiPrompts.createdAt,
      updatedAt: aiPrompts.updatedAt
    })
    .from(aiPrompts)
    .where(eq(aiPrompts.brandId, parseInt(brandId)))
    .orderBy(desc(aiPrompts.createdAt));
    
    res.json(brandPrompts);
  } catch (error) {
    console.error(`Error fetching AI prompts for brand ${req.params.brandId}:`, error);
    res.status(500).json({ error: 'Failed to fetch AI prompts for brand' });
  }
});

// Create a new AI prompt
router.post('/prompts', async (req, res) => {
  try {
    const { brandId, prompt, type = 'validation', isActive = true } = req.body;
    
    if (!brandId || !prompt) {
      return res.status(400).json({ error: 'Brand ID and prompt are required' });
    }
    
    // Check if brand exists
    const brandExists = await db.select({ id: brands.id })
      .from(brands)
      .where(eq(brands.id, brandId))
      .limit(1);
    
    if (brandExists.length === 0) {
      return res.status(404).json({ error: 'Brand not found' });
    }
    
    const newPrompt = await db.insert(aiPrompts)
      .values({
        brandId,
        prompt,
        type,
        isActive,
        createdByAdminId: req.admin!.id,
        updatedAt: new Date()
      })
      .returning();
    
    // Log admin action
    await db.insert(adminActionLog).values({
      adminId: req.admin!.id,
      action: 'created AI prompt',
      entityType: 'prompt',
      entityId: newPrompt[0].id,
      details: { brandId, promptType: type }
    });
    
    res.status(201).json(newPrompt[0]);
  } catch (error) {
    console.error('Error creating AI prompt:', error);
    res.status(500).json({ error: 'Failed to create AI prompt' });
  }
});

// Update an AI prompt
router.put('/prompts/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { prompt, isActive, type } = req.body;
    
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt content is required' });
    }
    
    const updatedPrompt = await db.update(aiPrompts)
      .set({
        prompt,
        isActive,
        type,
        updatedAt: new Date()
      })
      .where(eq(aiPrompts.id, parseInt(id)))
      .returning();
    
    if (updatedPrompt.length === 0) {
      return res.status(404).json({ error: 'AI prompt not found' });
    }
    
    // Log admin action
    await db.insert(adminActionLog).values({
      adminId: req.admin!.id,
      action: 'updated AI prompt',
      entityType: 'prompt',
      entityId: parseInt(id),
      details: { promptId: id }
    });
    
    res.json(updatedPrompt[0]);
  } catch (error) {
    console.error(`Error updating AI prompt ${req.params.id}:`, error);
    res.status(500).json({ error: 'Failed to update AI prompt' });
  }
});

// Delete an AI prompt
router.delete('/prompts/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Get prompt info before deletion for logging
    const promptInfo = await db.select({
      id: aiPrompts.id,
      brandId: aiPrompts.brandId
    })
    .from(aiPrompts)
    .where(eq(aiPrompts.id, parseInt(id)))
    .limit(1);
    
    if (promptInfo.length === 0) {
      return res.status(404).json({ error: 'AI prompt not found' });
    }
    
    // Delete the prompt
    await db.delete(aiPrompts)
      .where(eq(aiPrompts.id, parseInt(id)));
    
    // Log admin action
    await db.insert(adminActionLog).values({
      adminId: req.admin!.id,
      action: 'deleted AI prompt',
      entityType: 'prompt',
      entityId: parseInt(id),
      details: { brandId: promptInfo[0].brandId }
    });
    
    res.json({ success: true, message: 'AI prompt deleted successfully' });
  } catch (error) {
    console.error(`Error deleting AI prompt ${req.params.id}:`, error);
    res.status(500).json({ error: 'Failed to delete AI prompt' });
  }
});

export default router; 