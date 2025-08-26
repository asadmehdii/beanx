// Ce script sera exécuté directement dans l'application Express
// Il sera appelé via une route spéciale pour créer la table ai_prompts

export const createAiPromptsTableSQL = `
-- Add AI Prompts table
CREATE TABLE IF NOT EXISTS ai_prompts (
  id SERIAL PRIMARY KEY,
  brand_id INTEGER NOT NULL,
  prompt TEXT NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  type TEXT DEFAULT 'validation' NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  created_by_admin_id INTEGER,
  FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE CASCADE
);

-- Add index for faster lookups by brand_id
CREATE INDEX IF NOT EXISTS idx_ai_prompts_brand_id ON ai_prompts(brand_id);

-- Add index for filtering by active status
CREATE INDEX IF NOT EXISTS idx_ai_prompts_is_active ON ai_prompts(is_active);

-- Update brands table to add ai_prompt column for backward compatibility
ALTER TABLE brands ADD COLUMN IF NOT EXISTS ai_prompt TEXT;

-- Add some sample prompts for testing
INSERT INTO ai_prompts (brand_id, prompt, type, is_active)
VALUES 
  (5, 'Cette vidéo doit mentionner des produits de beauté ou lifestyle, s''adresser à un public féminin et montrer des produits cosmétiques L''Oréal.', 'validation', TRUE),
  (5, 'Cette vidéo doit montrer l''application de maquillage, de soins pour la peau ou de produits capillaires, avec une mention claire de la marque L''Oréal.', 'validation', TRUE);
`; 