import express, { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { storage } from './storage.js';
import { isAuthenticated } from './auth.js';
import { slugify, generateStandardLogoFilename } from './lib/utils.js';
import { execSync } from 'child_process';

// Validation des types de fichiers pour les logos
const validateImageFile = (file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  // Vérifier le type MIME
  if (!file.mimetype.startsWith('image/')) {
    return cb(new Error('Seuls les fichiers image sont autorisés'));
  }
  
  // Vérifier l'extension du fichier
  const allowedExtensions = ['.png', '.jpg', '.jpeg', '.webp', '.gif'];
  const ext = path.extname(file.originalname).toLowerCase();
  
  if (!allowedExtensions.includes(ext)) {
    return cb(new Error(`Extension de fichier non autorisée. Utilisez: ${allowedExtensions.join(', ')}`));
  }
  
  // Vérifier la taille du fichier (max 5MB)
  if (file.size > 5 * 1024 * 1024) {
    return cb(new Error('Le fichier est trop volumineux. Taille maximale: 5MB'));
  }
  
  // Fichier valide
  cb(null, true);
};

// Configure multer for file uploads
const logoStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const uploadDir = path.join(process.cwd(), 'uploads', 'logos');
    
    // Create directory if it doesn't exist
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    
    cb(null, uploadDir);
  },
  filename: async (req, file, cb) => {
    try {
      // Get brand ID from request params
      const brandId = parseInt(req.params.id);
      
      // Get brand name from database
      const brand = await storage.getBrandById(brandId);
      if (!brand) {
        return cb(new Error('Brand not found'), '');
      }
      
      // Generate standardized filename
      const ext = path.extname(file.originalname);
      const filename = generateStandardLogoFilename(brand.name, ext);
      
      // Check if file already exists and remove it
      const filePath = path.join(process.cwd(), 'uploads', 'logos', filename);
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
          console.log(`✅ Removed existing logo file: ${filePath}`);
        } catch (err) {
          console.warn(`⚠️ Could not remove existing logo file: ${err}`);
        }
      }
      
      console.log(`Generated logo filename: ${filename} for brand: ${brand.name}`);
      cb(null, filename);
    } catch (error) {
      console.error('Error generating logo filename:', error);
      // Fallback to timestamp-based naming if there's an error
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      const ext = path.extname(file.originalname);
      cb(null, `logo-${uniqueSuffix}${ext}`);
    }
  }
});

const logoUpload = multer({ 
  storage: logoStorage,
  fileFilter: (req, file, cb) => validateImageFile(file, cb)
});

// Create admin router
export function setupAdminRoutes(app: Router) {
  // Brand logo upload endpoint
  app.post('/api/admin/brand/:id/logo', isAuthenticated, logoUpload.single('logo'), async (req: Request, res: Response) => {
    try {
      const brandId = parseInt(req.params.id);
      
      // Check if brand exists
      const brand = await storage.getBrandById(brandId);
      if (!brand) {
        return res.status(404).json({ message: 'Brand not found' });
      }
      
      // If we have a file, update the brand with the new logo URL
      if (req.file) {
        // Vérifier que le fichier n'est pas vide
        if (req.file.size === 0) {
          // Supprimer le fichier vide
          fs.unlinkSync(req.file.path);
          return res.status(400).json({ message: 'Le fichier image est vide' });
        }
        
        // Vérifier que le fichier est une image valide
        try {
          const result = execSync(`file -b --mime-type "${req.file.path}"`).toString().trim();
          if (!result.startsWith('image/')) {
            // Supprimer le fichier invalide
            fs.unlinkSync(req.file.path);
            return res.status(400).json({ message: 'Le fichier n\'est pas une image valide' });
          }
        } catch (err) {
          console.warn(`⚠️ Impossible de vérifier le type de fichier: ${err}`);
        }
        
        // Si un ancien logo existe avec un chemin différent, le supprimer
        if (brand.logoUrl && !brand.logoUrl.startsWith('http')) {
          try {
            // Récupérer le chemin absolu de l'ancien logo
            const oldLogoPath = path.join(process.cwd(), brand.logoUrl.replace(/^\//, ''));
            // Vérifier si le chemin est différent du nouveau logo
            if (oldLogoPath !== req.file.path && fs.existsSync(oldLogoPath)) {
              fs.unlinkSync(oldLogoPath);
              console.log(`✅ Ancien logo supprimé: ${oldLogoPath}`);
            }
          } catch (err) {
            console.warn(`⚠️ Impossible de supprimer l'ancien logo: ${err}`);
          }
        }
        
        // Générer l'URL relative standardisée pour le logo
        const relativePath = path.relative(process.cwd(), req.file.path).replace(/\\/g, '/');
        const logoUrl = `/${relativePath}`;
        
        // Mettre à jour le logo de la marque dans la base de données
        await storage.updateBrandLogo(brandId, logoUrl);
        
        // Ajouter un timestamp pour éviter le cache du navigateur
        const cachedLogoUrl = `${logoUrl}?t=${Date.now()}`;
        
        // Log the update
        console.log(`Updated brand ${brand.name} (ID: ${brandId}) with logo URL: ${logoUrl}`);
        
        // Retourner la réponse avec l'URL du logo mise à jour
        res.status(200).json({
          message: 'Logo uploaded successfully',
          logoUrl: cachedLogoUrl,
          brandName: brand.name
        });
      } else {
        res.status(400).json({ message: 'No logo file provided' });
      }
    } catch (error) {
      console.error('Error uploading logo:', error);
      // Si l'erreur vient de multer (validation de fichier)
      if (error instanceof multer.MulterError || error instanceof Error) {
        return res.status(400).json({ message: error.message });
      }
      res.status(500).json({ message: 'Error uploading logo' });
    }
  });
}