-- Migration pour ajouter des contraintes NOT NULL et FK sur les colonnes brand_id
-- Exécuter après le backfill pour garantir qu'aucune ligne n'a de brand_id NULL

-- 1. Ajouter les contraintes de clé étrangère
ALTER TABLE videos
  ADD CONSTRAINT fk_videos_brand
  FOREIGN KEY (brand_id) REFERENCES brands(id);

ALTER TABLE published_videos
  ADD CONSTRAINT fk_published_videos_brand
  FOREIGN KEY (brand_id) REFERENCES brands(id);

-- 2. Ajouter les contraintes NOT NULL
ALTER TABLE videos
  ALTER COLUMN brand_id SET NOT NULL;

ALTER TABLE published_videos
  ALTER COLUMN brand_id SET NOT NULL;

-- 3. Créer un trigger pour propager automatiquement le brand_id de videos à published_videos
CREATE OR REPLACE FUNCTION propagate_brand_id()
RETURNS TRIGGER AS $$
BEGIN
  -- Si brand_id est NULL dans published_videos, copier depuis videos
  IF NEW.brand_id IS NULL THEN
    NEW.brand_id := (SELECT brand_id FROM videos WHERE id = NEW.video_id);
  END IF;
  
  -- Si toujours NULL après la tentative (cas improbable), lever une erreur
  IF NEW.brand_id IS NULL THEN
    RAISE EXCEPTION 'brand_id cannot be NULL in published_videos';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Créer le trigger sur published_videos
DROP TRIGGER IF EXISTS ensure_brand_id ON published_videos;
CREATE TRIGGER ensure_brand_id
  BEFORE INSERT OR UPDATE ON published_videos
  FOR EACH ROW
  EXECUTE FUNCTION propagate_brand_id();

-- 4. Vérification finale
-- Compter les lignes qui auraient des problèmes avec les contraintes
SELECT COUNT(*) AS videos_without_brand FROM videos WHERE brand_id IS NULL;
SELECT COUNT(*) AS published_videos_without_brand FROM published_videos WHERE brand_id IS NULL; 