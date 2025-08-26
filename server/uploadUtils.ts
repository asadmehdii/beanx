import fs from 'fs';
import path from 'path';

/**
 * Converts a string to a URL-friendly slug
 * Removes special characters, spaces, and converts to lowercase
 */
export function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '') // Remove all spaces
    .replace(/[^\w\-]+/g, '') // Remove all non-word chars
    .replace(/\-\-+/g, '-') // Replace multiple - with single -
    .replace(/^-+/, '') // Trim - from start of text
    .replace(/-+$/, ''); // Trim - from end of text
}

/**
 * Ensures the upload directory exists, creating it if necessary
 */
export function setupUploadDirectory(directory?: string): void {
  // Utiliser un chemin par défaut si aucun n'est fourni
  const uploadDir = directory || path.join(process.cwd(), 'uploads');
  
  if (!fs.existsSync(uploadDir)) {
    try {
      fs.mkdirSync(uploadDir, { recursive: true });
      console.log(`Created upload directory at ${uploadDir}`);
    } catch (error) {
      console.error(`Failed to create upload directory: ${error}`);
      throw new Error('Failed to create upload directory');
    }
  }
}

/**
 * Deletes a file from the uploads directory
 */
export function deleteUploadedFile(filename: string, directory: string): boolean {
  try {
    const filePath = path.join(directory, filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      return true;
    }
    return false;
  } catch (error) {
    console.error(`Error deleting file ${filename}:`, error);
    return false;
  }
}

/**
 * Generates a thumbnail from a video file (placeholder for potential ffmpeg integration)
 * Note: In a real implementation, this would use ffmpeg to extract a frame from the video
 */
export function generateThumbnail(videoPath: string, outputPath: string): Promise<string> {
  // This is a placeholder for a real thumbnail generation function
  // In production, you would use a library like fluent-ffmpeg to extract a frame

  return new Promise((resolve) => {
    // For now, we just return the original video path as the "thumbnail"
    resolve(videoPath);
  });
}

/**
 * Validates if a file is a valid video format based on its file extension
 * Expanded to support all formats used by major social media platforms
 */
export function isValidVideoFile(filename: string): boolean {
  // Extended list of valid extensions supported across TikTok, Instagram, Twitter, and YouTube
  const validExtensions = [
    '.mp4', '.mov', '.m4v', '.avi', '.wmv', '.flv', '.webm', '.mpeg', '.mpg', 
    '.3gp', '.3g2', '.mkv', '.ts', '.mts', '.hevc', '.qt'
  ];
  
  const ext = path.extname(filename).toLowerCase();
  
  // Detailed logging for debugging format issues
  console.log(`Validating file extension: ${ext} for filename: ${filename}`);
  const isValid = validExtensions.includes(ext);
  console.log(`File extension validation result: ${isValid ? 'Valid' : 'Invalid'}`);
  
  return isValid;
}

/**
 * Gets a file's size in MB
 */
export function getFileSizeInMB(filePath: string): number {
  const stats = fs.statSync(filePath);
  const sizeInMB = stats.size / (1024 * 1024);
  console.log(`File size: ${sizeInMB.toFixed(2)} MB for file: ${filePath}`);
  return sizeInMB;
}

/**
 * Enhanced validation for video uploads with better error handling and more supported formats
 * This validation ensures compatibility with iPhone videos and all major social media platforms
 */
export const validateVideoUpload = (file: any) => { //Assuming Express.Multer.File is not available in this context
  // Extended list of supported MIME types to include iPhone formats and all social media platform formats
  const supportedMimeTypes = [
    // Common formats
    'video/mp4',
    'video/quicktime',      // .mov (common iPhone format)
    'video/x-m4v',          // .m4v (common iPhone format)
    'video/webm',           // WebM
    
    // Additional iPhone/iOS formats
    'video/3gpp',           // .3gp
    'video/3gpp2',          // .3g2
    
    // Other common video formats
    'video/x-msvideo',      // .avi
    'video/x-ms-wmv',       // .wmv
    'video/x-flv',          // .flv
    'video/mpeg',           // .mpeg, .mpg
    'video/mp2t',           // .ts
    'video/mts',            // .mts
    'video/x-matroska'      // .mkv
  ];

  // Detailed logging for MIME type validation
  console.log(`Validating video upload: ${file.originalname}, MIME type: ${file.mimetype}`);
  
  if (!supportedMimeTypes.includes(file.mimetype)) {
    console.error(`Unsupported video format: ${file.mimetype} for file ${file.originalname}`);
    throw new Error(
      'Unsupported video format. Please upload a video in one of these formats: ' +
      'MP4, MOV, M4V, WEBM, 3GP, AVI, WMV, FLV, MPEG, or MKV. ' +
      'If you\'re uploading from an iPhone, please ensure your video is in MOV or MP4 format.'
    );
  }

  // Log successful validation with details
  console.log(`Video format validated successfully: ${file.mimetype}, size: ${file.size} bytes (${(file.size / (1024 * 1024)).toFixed(2)} MB)`);
};