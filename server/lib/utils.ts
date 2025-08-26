/**
 * Utilitaires pour le serveur
 */

/**
 * Convertit un texte en slug (pour les noms de fichiers)
 * @param text Texte à convertir
 * @returns Slug
 */
export function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .normalize('NFD') // Normalize accented characters
    .replace(/[\u0300-\u036f]/g, '') // Remove diacritics
    .replace(/[^\w\s-]/g, '') // Remove special chars
    .replace(/\s+/g, '') // Remove spaces
    .replace(/-+/g, '') // Remove multiple hyphens
    .trim();
}

/**
 * Génère un nom de fichier standardisé pour un logo de sponsor
 * @param brandName Nom du sponsor
 * @param extension Extension du fichier (avec le point)
 * @returns Nom de fichier standardisé
 */
export function generateStandardLogoFilename(brandName: string, extension: string): string {
  const brandSlug = slugify(brandName);
  return `${brandSlug}logo${extension}`;
}

/**
 * Génère un chemin standardisé pour un logo de sponsor
 * @param brandName Nom du sponsor
 * @param extension Extension du fichier (avec le point)
 * @returns Chemin standardisé
 */
export function generateStandardLogoPath(brandName: string, extension: string): string {
  return `/uploads/logos/${generateStandardLogoFilename(brandName, extension)}`;
}

/**
 * Génère un ID de post unique
 * @returns ID de post unique
 */
export function generatePostId(): string {
  return `post_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Crée une URL TikTok pour un post
 * @param type Type de post (user, brand, etc.)
 * @param postId ID du post
 * @returns URL TikTok
 */
export function createTikTokUrl(type: string, postId: string): string {
  return `https://www.tiktok.com/@${type}/video/${postId}`;
} 