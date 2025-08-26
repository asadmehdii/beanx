import { validateVideo } from '../server/videoDetection';
import { storage } from '../server/storage';
import path from 'path';
import fs from 'fs';

/**
 * Script pour tester l'analyse IA sur une vidéo
 */
async function testVideoValidation() {
  try {
    console.log('🧪 Test de l\'analyse IA sur une vidéo...');
    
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
    
    console.log(`📹 Vidéo à analyser: ${videoPath}`);
    
    // Créer d'abord une entrée vidéo dans la base de données
    const videoData = {
      userId: 1, // Utilisateur de test
      filename: videoFile,
      url: '/' + path.relative(process.cwd(), videoPath),
      overlayPosition: 'top-right',
      overlaySize: 20,
      brandId: 5 // L'Oréal
    };
    
    console.log('🗄️ Création d\'une entrée vidéo dans la base de données...');
    const video = await storage.createVideo(videoData);
    console.log(`✅ Vidéo créée avec ID: ${video.id}`);
    
    // Tester l'analyse IA avec la marque L'Oréal (ID 5)
    console.log(`🔍 Lancement de l\'analyse IA pour la vidéo ${video.id} (marque L\'Oréal - ID 5)...`);
    
    const result = await validateVideo(video.id, 5);
    
    console.log('\n✅ Résultat de l\'analyse IA:');
    console.log(`Status: ${result.status}`);
    console.log(`Raison: ${result.reason}`);
    
    if (result.details) {
      console.log('\nDétails:');
      console.log(JSON.stringify(result.details, null, 2));
    }
    
    console.log('\n🏁 Test terminé avec succès.');
  } catch (error) {
    console.error('❌ Erreur lors du test de l\'analyse IA:', error);
  } finally {
    process.exit(0);
  }
}

testVideoValidation(); 