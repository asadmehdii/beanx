import { storage } from '../server/storage';
import path from 'path';
import fs from 'fs';
import { processVideoWithOverlay } from '../server/videoProcessor';

/**
 * Script pour tester la fonctionnalité d'overlay vidéo directement
 */
async function testOverlayProcessing() {
  try {
    console.log('🧪 Test de la fonctionnalité d\'overlay vidéo...');
    
    // Chercher une vidéo dans le dossier uploads
    const uploadsDir = path.join(process.cwd(), 'uploads');
    
    if (!fs.existsSync(uploadsDir)) {
      console.error('❌ Le dossier uploads n\'existe pas');
      process.exit(1);
    }
    
    // Lister les fichiers dans le dossier uploads
    const files = fs.readdirSync(uploadsDir);
    const videoFiles = files.filter(file => file.endsWith('.mp4'));
    
    if (videoFiles.length === 0) {
      console.error('❌ Aucune vidéo trouvée dans le dossier uploads');
      process.exit(1);
    }
    
    // Utiliser la première vidéo trouvée
    const videoFile = videoFiles[0];
    const videoPath = path.join(uploadsDir, videoFile);
    
    console.log(`📹 Vidéo à traiter: ${videoPath}`);
    
    // Récupérer la marque L'Oréal (ID 5)
    console.log('🔍 Récupération de la marque L\'Oréal (ID 5)...');
    
    const brand = await storage.getBrandById(5);
    
    if (!brand) {
      console.error('❌ Marque L\'Oréal non trouvée');
      process.exit(1);
    }
    
    console.log('✅ Marque L\'Oréal récupérée:', brand);
    
    // Vérifier si le fichier logo existe
    const logoPath = path.join(process.cwd(), 'public', brand.logoUrl.replace(/^\//, ''));
    
    if (!fs.existsSync(logoPath)) {
      console.error(`❌ Le fichier logo n'existe pas: ${logoPath}`);
      process.exit(1);
    }
    
    console.log(`✅ Le fichier logo existe: ${logoPath}`);
    
    // Paramètres d'overlay
    const overlayData = {
      brandId: 1,
      customPositioning: false,
      overlayX: 10,
      overlayY: 10,
      position: 'top-right',
      overlayPath: logoPath, // Assuming logoPath is the overlayPath for this test
      brand: {
        name: 'Test Brand',
        overlayGifUrl: undefined // Pas d'overlay GIF pour ce test
      }
    };
    
    console.log('🧪 Testing overlay processing...');
    
    try {
      const processedVideoPath = await processVideoWithOverlay(
        videoPath,
        overlayData
      );
    
      console.log(`✅ Vidéo traitée avec succès: ${processedVideoPath}`);
    } catch (error) {
      console.error('❌ Erreur lors du traitement de l\'overlay vidéo:', error);
      process.exit(1);
    }
    
    console.log('\n🏁 Test terminé avec succès.');
  } catch (error) {
    console.error('❌ Erreur lors du test de l\'overlay vidéo:', error);
  } finally {
    process.exit(0);
  }
}

testOverlayProcessing(); 