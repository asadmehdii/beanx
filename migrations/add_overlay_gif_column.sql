-- Migration: Ajouter support des overlays GIF animés pour les sponsors (brands)
-- Date: 2024-01-XX
-- Description: Ajouter la colonne overlay_gif_url à la table brands existante

-- Ajouter la colonne overlay_gif_url à la table brands si elle n'existe pas déjà
ALTER TABLE brands 
ADD COLUMN IF NOT EXISTS overlay_gif_url VARCHAR(500);

-- Ajouter un commentaire pour documenter le champ
COMMENT ON COLUMN brands.overlay_gif_url IS 'URL vers le fichier GIF animé utilisé comme overlay pour ce sponsor';

-- Créer un index pour améliorer les performances des requêtes
CREATE INDEX IF NOT EXISTS idx_brands_overlay_gif ON brands(overlay_gif_url) WHERE overlay_gif_url IS NOT NULL; 
 
 
 
 