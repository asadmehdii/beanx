import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import fs from 'fs';
import path from 'path';

// Configuration du client S3
const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-2',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || ''
  }
});

// Nom du bucket S3
const BUCKET_NAME = process.env.S3_BUCKET || 'beanx-video-storage';

// Durée de validité par défaut des URLs signées (10 minutes)
const DEFAULT_EXPIRATION = 10 * 60; // en secondes

/**
 * Génère une URL signée pour un objet S3
 * @param key Chemin de l'objet dans le bucket S3
 * @param expiresIn Durée de validité de l'URL en secondes (défaut: 10 minutes)
 * @returns URL signée avec une durée de validité limitée
 */
export async function getSignedS3Url(key: string, expiresIn: number = DEFAULT_EXPIRATION): Promise<string> {
  try {
    // Vérifier que la clé est valide
    if (!key) {
      throw new Error('S3 key is required');
    }

    // Créer la commande pour récupérer l'objet
    const command = new GetObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key
    });

    // Générer l'URL signée
    const signedUrl = await getSignedUrl(s3Client, command, { expiresIn });
    
    console.log(`✅ Generated signed URL for S3 object: ${key} (expires in ${expiresIn}s)`);
    return signedUrl;
  } catch (error) {
    console.error(`❌ Error generating signed URL for S3 object: ${key}`, error);
    throw error;
  }
}

/**
 * Convertit une URL S3 standard en URL signée
 * @param url URL S3 standard (https://bucket-name.s3.region.amazonaws.com/key)
 * @param expiresIn Durée de validité de l'URL en secondes (défaut: 10 minutes)
 * @returns URL signée avec une durée de validité limitée
 */
export async function convertToSignedUrl(url: string, expiresIn: number = DEFAULT_EXPIRATION): Promise<string> {
  try {
    // Vérifier que l'URL est une URL S3
    if (!url || !url.includes('s3.') || !url.startsWith('http')) {
      console.warn(`⚠️ Not an S3 URL, returning as is: ${url}`);
      return url;
    }

    // Extraire la clé S3 de l'URL
    const urlObj = new URL(url);
    const pathParts = urlObj.pathname.split('/');
    
    // Supprimer le premier élément vide
    pathParts.shift();
    
    // Reconstruire la clé
    const key = pathParts.join('/');
    
    if (!key) {
      console.warn(`⚠️ Could not extract S3 key from URL: ${url}`);
      return url;
    }
    
    // Générer l'URL signée
    return await getSignedS3Url(key, expiresIn);
  } catch (error) {
    console.error(`❌ Error converting to signed URL: ${url}`, error);
    return url; // En cas d'erreur, retourner l'URL originale
  }
}

/**
 * Vérifie si une URL S3 est valide et retourne une URL signée si nécessaire
 * @param url URL à vérifier
 * @param expiresIn Durée de validité de l'URL en secondes (défaut: 10 minutes)
 * @returns URL signée ou URL originale si ce n'est pas une URL S3
 */
export async function ensureValidS3Url(url: string | null | undefined, expiresIn: number = DEFAULT_EXPIRATION): Promise<string | null> {
  if (!url) return null;
  
  try {
    // Vérifier si c'est une URL S3
    if (url.includes('s3.') && url.startsWith('http')) {
      return await convertToSignedUrl(url, expiresIn);
    }
    
    // Si ce n'est pas une URL S3, retourner l'URL originale
    return url;
  } catch (error) {
    console.error(`❌ Error ensuring valid S3 URL: ${url}`, error);
    return url; // En cas d'erreur, retourner l'URL originale
  }
}

/**
 * Upload un fichier vers S3
 * @param filePath Chemin local du fichier
 * @param key Chemin de destination dans S3 (sans le nom du bucket)
 * @returns URL de l'objet S3
 */
export async function uploadToS3(filePath: string, key: string): Promise<string> {
  try {
    const fileContent = fs.readFileSync(filePath);
    
    const command = new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
      Body: fileContent,
      ContentType: getContentType(filePath)
    });
    
    await s3Client.send(command);
    
    const s3Url = `https://${BUCKET_NAME}.s3.${process.env.AWS_REGION || 'us-east-2'}.amazonaws.com/${key}`;
    console.log(`✅ File uploaded to S3: ${s3Url}`);
    
    return s3Url;
  } catch (error) {
    console.error(`❌ Error uploading to S3: ${key}`, error);
    throw error;
  }
}

/**
 * Supprime un objet de S3
 * @param key Chemin de l'objet dans S3 (sans le nom du bucket)
 */
export async function deleteFromS3(key: string): Promise<void> {
  try {
    const command = new DeleteObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key
    });
    
    await s3Client.send(command);
    console.log(`✅ Object deleted from S3: ${key}`);
  } catch (error) {
    console.error(`❌ Error deleting from S3: ${key}`, error);
    throw error;
  }
}

/**
 * Détermine le type de contenu en fonction de l'extension du fichier
 * @param filePath Chemin du fichier
 * @returns Type de contenu MIME
 */
function getContentType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  
  switch (ext) {
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.png':
      return 'image/png';
    case '.gif':
      return 'image/gif';
    case '.mp4':
      return 'video/mp4';
    case '.mov':
      return 'video/quicktime';
    case '.pdf':
      return 'application/pdf';
    default:
      return 'application/octet-stream';
  }
} 