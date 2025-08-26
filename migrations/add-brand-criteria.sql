-- Migration pour ajouter les champs de critères personnalisés à la table brands

-- Ajouter les colonnes
ALTER TABLE brands ADD COLUMN IF NOT EXISTS criteria_line1 TEXT;
ALTER TABLE brands ADD COLUMN IF NOT EXISTS criteria_line2 TEXT;
ALTER TABLE brands ADD COLUMN IF NOT EXISTS criteria_line3 TEXT;

-- Backfill avec les valeurs par défaut
UPDATE brands 
SET 
  criteria_line1 = 'La vidéo doit être en rapport avec la thématique du sponsor.',
  criteria_line2 = 'Le contenu doit être original et de haute qualité.',
  criteria_line3 = 'Respecter les droits d''auteur et propriété intellectuelle.'
WHERE 
  criteria_line1 IS NULL OR 
  criteria_line2 IS NULL OR 
  criteria_line3 IS NULL;

-- Vérifier que toutes les lignes ont bien été mises à jour
DO $$
DECLARE
  null_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO null_count FROM brands 
  WHERE criteria_line1 IS NULL OR criteria_line2 IS NULL OR criteria_line3 IS NULL;
  
  IF null_count > 0 THEN
    RAISE NOTICE 'Attention: % lignes ont encore des valeurs NULL pour les critères', null_count;
  ELSE
    RAISE NOTICE 'Migration réussie: toutes les lignes ont des critères renseignés';
  END IF;
END $$; 