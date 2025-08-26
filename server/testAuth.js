// Script pour tester l'authentification Google Cloud

import dotenv from 'dotenv';
import { SpeechClient } from '@google-cloud/speech';

dotenv.config();

async function testGoogleCloudAuth() {
  try {
    console.log('🔍 Vérification de l\'authentification Google Cloud...');
    
    // Options d'authentification
    const options = {
      keyFilename: process.env.GOOGLE_CLOUD_KEY_FILE,
    };
    
    // Afficher les informations d'environnement
    console.log('Variables d\'environnement:');
    console.log('- GOOGLE_APPLICATION_CREDENTIALS:', process.env.GOOGLE_APPLICATION_CREDENTIALS || '(non défini)');
    console.log('- GOOGLE_CLOUD_KEY_FILE:', process.env.GOOGLE_CLOUD_KEY_FILE || '(non défini)');
    
    // Créer un client
    const client = new SpeechClient(options);
    
    // Tester l'authentification avec une requête simple
    console.log('Tentative de connexion à Google Cloud Speech-to-Text...');
    
    // Vérifier que le client est bien initialisé
    if (client) {
      console.log('✅ Client initialisé avec succès');
      
      // Test simple avec une courte phrase pour vérifier l'authentification
      const audio = {
        content: Buffer.from('Hello, this is a test').toString('base64'),
      };
      
      const config = {
        encoding: 'LINEAR16',
        sampleRateHertz: 16000,
        languageCode: 'en-US',
      };
      
      const request = {
        audio: audio,
        config: config,
      };
      
      // Tenter de faire une reconnaissance simple (échouera probablement au niveau audio,
      // mais l'erreur d'authentification apparaîtrait en premier si les credentials sont incorrects)
      await client.recognize(request);
      console.log('✅ Authentification réussie!');
    } else {
      console.error('❌ Échec de l\'initialisation du client');
    }
  } catch (error) {
    console.error('❌ Erreur d\'authentification:', error);
    
    if (error.code === 16 || error.message.includes('credentials')) {
      console.error('\n⚠️ PROBLÈME D\'AUTHENTIFICATION: Les identifiants Google Cloud ne sont pas configurés correctement.');
      console.error('Assurez-vous que:');
      console.error('1. Vous avez créé un compte de service dans Google Cloud Console');
      console.error('2. Vous avez téléchargé le fichier de clé JSON');
      console.error('3. Vous avez défini la variable d\'environnement GOOGLE_APPLICATION_CREDENTIALS');
      console.error('   ou GOOGLE_CLOUD_KEY_FILE pointant vers ce fichier JSON');
    } else {
      console.error('Détails de l\'erreur:', error.message);
    }
  }
}

// Exécuter le test
testGoogleCloudAuth(); 