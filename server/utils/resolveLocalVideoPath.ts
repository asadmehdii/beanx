import path from 'node:path';
import fs from 'node:fs';
import https from 'node:https';
import http from 'node:http';
import { promisify } from 'node:util';
import { pipeline } from 'node:stream';
import { v4 as uuidv4 } from 'uuid';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// En ES modules, __dirname n'est pas défini, il faut le calculer
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const streamPipeline = promisify(pipeline);
const PROJECT_ROOT = path.resolve(__dirname, '..'); // server/
const UPLOADS_DIR = process.env.UPLOADS_DIR_ABS
  ? path.resolve(process.env.UPLOADS_DIR_ABS)
  : path.resolve(PROJECT_ROOT, '..', 'uploads');
const TEMP_DIR = process.env.TEMP_DIR_ABS
  ? path.resolve(process.env.TEMP_DIR_ABS)
  : path.resolve(PROJECT_ROOT, '..', 'temp');

// Log des chemins pour debug
console.log(`📂 Initialized path resolver with:
- __dirname: ${__dirname}
- PROJECT_ROOT: ${PROJECT_ROOT}
- UPLOADS_DIR: ${UPLOADS_DIR}
- TEMP_DIR: ${TEMP_DIR}
`);

/**
 * Résout un chemin de vidéo (relatif, absolu ou URL) en un chemin local absolu.
 * Si c'est une URL HTTP, retourne l'URL (le caller devra la télécharger).
 * Si c'est un chemin relatif, le résout par rapport au dossier uploads.
 *
 * @param input Chemin ou URL de la vidéo
 * @returns Chemin absolu local ou URL HTTP
 * @throws Error si le chemin est vide
 */
export function resolveLocalVideoPath(input: string): string {
  if (!input) throw new Error('Empty video path');
  
  // 1) Déjà absolu ?
  if (path.isAbsolute(input) && fs.existsSync(input)) {
    console.log(`✓ Using absolute path: ${input}`);
    return input;
  }

  // 2) URL http(s) → laisser au caller (download) gérer
  if (/^https?:\/\//i.test(input)) {
    console.log(`ℹ️ Using HTTP URL: ${input} (caller will need to download)`);
    return input;
  }

  // 3) Chemin de type '/uploads/...' ou relatif → join sur UPLOADS_DIR
  const fname = input.replace(/^\/+/, '').replace(/^uploads\//, '');
  const abs = path.join(UPLOADS_DIR, fname);
  
  console.log(`🔄 Resolved relative path ${input} to absolute: ${abs}`);
  return abs;
}

/**
 * Télécharge une vidéo depuis une URL HTTP(S) vers un fichier temporaire
 * @param url URL de la vidéo à télécharger
 * @returns Promise avec le chemin absolu du fichier téléchargé
 */
export async function downloadVideoToTemp(url: string): Promise<string> {
  // Vérifier si l'URL est valide
  if (!isHttpUrl(url)) {
    throw new Error(`Invalid URL: ${url}`);
  }
  
  console.log(`🌐 Downloading video from URL: ${url}`);

  // S'assurer que le dossier temporaire existe
  await mkdir(TEMP_DIR, { recursive: true });
  
  // Créer un nom de fichier unique
  const fileName = `video-${uuidv4()}.mp4`;
  const outputPath = path.join(TEMP_DIR, fileName);
  
  // Choisir le client approprié (http ou https) selon l'URL
  const client = url.startsWith('https://') ? https : http;
  
  return new Promise((resolve, reject) => {
    client.get(url, (response) => {
      if (response.statusCode !== 200) {
        response.resume(); // Consommer la réponse pour libérer la mémoire
        reject(new Error(`Failed to download video: HTTP status ${response.statusCode}`));
        return;
      }
      
      const fileStream = fs.createWriteStream(outputPath);
      streamPipeline(response, fileStream)
        .then(() => {
          console.log(`✅ Video downloaded to: ${outputPath}`);
          resolve(outputPath);
        })
        .catch((err) => {
          console.error(`❌ Error downloading video: ${err.message}`);
          reject(err);
        });
    }).on('error', (err) => {
      console.error(`❌ HTTP request error: ${err.message}`);
      reject(err);
    });
  });
}

/**
 * Vérifie si un chemin est une URL HTTP(S)
 * @param path Chemin ou URL à vérifier
 * @returns true si c'est une URL HTTP(S)
 */
export function isHttpUrl(path: string): boolean {
  return /^https?:\/\//i.test(path);
}

/**
 * Vérifie si le fichier existe localement
 * @param path Chemin à vérifier
 * @returns true si le fichier existe
 */
export function fileExists(path: string): boolean {
  return fs.existsSync(path);
} 