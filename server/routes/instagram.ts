import express from 'express';
import axios from 'axios';
import { db } from '../db.js';
import { users } from '../../shared/schema.js';
import { eq } from 'drizzle-orm';
import { isAuthenticated } from '../auth.js';

const router = express.Router();

// Interface pour les pages Facebook
interface FacebookPage {
  id: string;
  name: string;
  access_token: string;
  [key: string]: any; // Pour les autres propriétés possibles
}

/**
 * Récupère les informations du compte Instagram Business
 */
router.get('/accounts', isAuthenticated, async (req, res) => {
  try {
    // Récupérer l'utilisateur connecté
    const userId = req.session.user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Non authentifié' });
    }

    // Récupérer les données sociales de l'utilisateur
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    if (!user || !user.socialData) {
      return res.status(400).json({ success: false, message: 'Aucune donnée sociale trouvée' });
    }

    const socialData = typeof user.socialData === 'string' 
      ? JSON.parse(user.socialData) 
      : user.socialData;

    // Vérifier si l'utilisateur a un token Facebook
    if (!socialData.facebook || !socialData.facebook.accessToken) {
      return res.status(400).json({ 
        success: false, 
        message: 'Aucun token Facebook trouvé. Veuillez vous connecter avec Facebook.'
      });
    }

    const fbAccessToken = socialData.facebook.accessToken;

    // 1. Récupérer les pages Facebook de l'utilisateur
    const pagesResponse = await axios.get(
      `https://graph.facebook.com/v19.0/me/accounts?access_token=${fbAccessToken}`
    );

    if (!pagesResponse.data || !pagesResponse.data.data || pagesResponse.data.data.length === 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Aucune page Facebook trouvée. Assurez-vous d\'avoir une page Facebook liée à votre compte Instagram professionnel.'
      });
    }

    // Récupérer toutes les pages et leurs comptes Instagram associés
    const pages = [];
    for (const page of pagesResponse.data.data as FacebookPage[]) {
      try {
        // 2. Pour chaque page, récupérer le compte Instagram Business associé
        const igResponse = await axios.get(
          `https://graph.facebook.com/v19.0/${page.id}?fields=instagram_business_account&access_token=${page.access_token}`
        );

        const instagramAccount = igResponse.data.instagram_business_account 
          ? {
              ig_user_id: igResponse.data.instagram_business_account.id,
              page_id: page.id,
              page_name: page.name,
              page_access_token: page.access_token
            }
          : null;

        pages.push({
          id: page.id,
          name: page.name,
          access_token: page.access_token,
          instagram: instagramAccount
        });
      } catch (error: any) {
        console.error(`Erreur lors de la récupération du compte Instagram pour la page ${page.id}:`, error);
      }
    }

    // Mettre à jour les données sociales de l'utilisateur avec les informations Instagram
    const updatedSocialData = {
      ...socialData,
      instagram: {
        pages: pages.filter(page => page.instagram !== null)
      }
    };

    // Sauvegarder les données dans la base de données
    await db.update(users)
      .set({ socialData: updatedSocialData })
      .where(eq(users.id, userId));

    return res.status(200).json({
      success: true,
      pages: pages,
      instagramAccounts: pages.filter(page => page.instagram !== null).map(page => page.instagram)
    });
  } catch (error: any) {
    console.error('Erreur lors de la récupération des comptes Instagram:', error);
    return res.status(500).json({ 
      success: false, 
      message: 'Erreur lors de la récupération des comptes Instagram',
      error: error.message
    });
  }
});

/**
 * Vérifie si un compte Instagram est un compte professionnel ou créateur
 */
router.get('/check-account/:igUserId', isAuthenticated, async (req, res) => {
  try {
    const { igUserId } = req.params;
    const userId = req.session.user?.id;
    
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Non authentifié' });
    }
    
    // Récupérer les données sociales de l'utilisateur
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    if (!user || !user.socialData) {
      return res.status(400).json({ success: false, message: 'Aucune donnée sociale trouvée' });
    }
    
    const socialData = typeof user.socialData === 'string' 
      ? JSON.parse(user.socialData) 
      : user.socialData;
    
    // Trouver le compte Instagram correspondant
    if (!socialData.instagram || !socialData.instagram.pages) {
      return res.status(400).json({ success: false, message: 'Aucun compte Instagram connecté' });
    }
    
    const instagramPages = socialData.instagram.pages;
    const matchingPage = instagramPages.find((page: any) => page.instagram && page.instagram.ig_user_id === igUserId);
    
    if (!matchingPage) {
      return res.status(404).json({ success: false, message: 'Compte Instagram non trouvé' });
    }
    
    const pageAccessToken = matchingPage.instagram.page_access_token;
    
    // Vérifier le type de compte Instagram
    try {
      const accountInfoResponse = await axios.get(
        `https://graph.facebook.com/v19.0/${igUserId}?fields=id,username,account_type&access_token=${pageAccessToken}`
      );
      
      const accountInfo = accountInfoResponse.data;
      const isBusinessOrCreator = accountInfo.account_type === 'BUSINESS' || accountInfo.account_type === 'CREATOR';
      
      return res.status(200).json({
        success: true,
        isBusinessOrCreator,
        accountType: accountInfo.account_type,
        username: accountInfo.username
      });
    } catch (error: any) {
      console.error('Erreur lors de la vérification du compte Instagram:', error.response?.data || error.message);
      return res.status(500).json({
        success: false,
        message: 'Erreur lors de la vérification du compte Instagram',
        error: error.response?.data?.error || error.message
      });
    }
  } catch (error: any) {
    console.error('Erreur lors de la vérification du compte Instagram:', error);
    return res.status(500).json({
      success: false,
      message: 'Erreur lors de la vérification du compte Instagram',
      error: error.message
    });
  }
});

/**
 * Publie une vidéo sur Instagram (Feed)
 */
router.post('/post-video', isAuthenticated, async (req, res) => {
  try {
    const { video_url, caption, ig_user_id, page_access_token } = req.body;

    // Valider les paramètres
    if (!video_url || !caption || !ig_user_id || !page_access_token) {
      return res.status(400).json({ 
        success: false, 
        message: 'Paramètres manquants. Veuillez fournir video_url, caption, ig_user_id et page_access_token.'
      });
    }

    // 1. Créer un container vidéo
    const containerResponse = await axios.post(
      `https://graph.facebook.com/v19.0/${ig_user_id}/media`,
      {
        media_type: 'VIDEO',
        video_url: video_url,
        caption: caption,
        access_token: page_access_token
      }
    );

    if (!containerResponse.data || !containerResponse.data.id) {
      return res.status(400).json({ 
        success: false, 
        message: 'Erreur lors de la création du container vidéo',
        error: containerResponse.data
      });
    }

    const creation_id = containerResponse.data.id;

    // 2. Publier le container
    const publishResponse = await axios.post(
      `https://graph.facebook.com/v19.0/${ig_user_id}/media_publish`,
      {
        creation_id: creation_id,
        access_token: page_access_token
      }
    );

    return res.status(200).json({
      success: true,
      message: 'Vidéo publiée avec succès sur Instagram',
      post_id: publishResponse.data.id
    });
  } catch (error: any) {
    console.error('Erreur lors de la publication de la vidéo sur Instagram:', error);
    
    // Extraire les détails de l'erreur de l'API Facebook
    const errorDetails = error.response?.data?.error || { message: error.message };
    
    return res.status(500).json({ 
      success: false, 
      message: 'Erreur lors de la publication de la vidéo sur Instagram',
      error: errorDetails
    });
  }
});

/**
 * Publie un Reel sur Instagram
 */
router.post('/post-reel', isAuthenticated, async (req, res) => {
  try {
    const { video_url, caption, ig_user_id, page_access_token } = req.body;

    // Valider les paramètres
    if (!video_url || !caption || !ig_user_id || !page_access_token) {
      return res.status(400).json({ 
        success: false, 
        message: 'Paramètres manquants. Veuillez fournir video_url, caption, ig_user_id et page_access_token.'
      });
    }

    console.log(`📱 Tentative de publication d'un Reel Instagram pour l'utilisateur ${ig_user_id}`);
    console.log(`🎬 URL de la vidéo: ${video_url}`);

    try {
      // 1. Vérifier que le compte est bien un compte professionnel ou créateur
      const accountInfoResponse = await axios.get(
        `https://graph.facebook.com/v19.0/${ig_user_id}?fields=id,username,account_type&access_token=${page_access_token}`
      );
      
      const accountInfo = accountInfoResponse.data;
      console.log(`ℹ️ Type de compte Instagram: ${accountInfo.account_type}`);
      
      if (accountInfo.account_type !== 'BUSINESS' && accountInfo.account_type !== 'CREATOR') {
        return res.status(400).json({
          success: false,
          message: `Ce compte Instagram n'est pas un compte professionnel ou créateur. Type actuel: ${accountInfo.account_type}`,
          accountType: accountInfo.account_type
        });
      }
    } catch (error: any) {
      console.error('Erreur lors de la vérification du type de compte Instagram:', error.response?.data || error.message);
      return res.status(500).json({
        success: false,
        message: 'Erreur lors de la vérification du type de compte Instagram',
        error: error.response?.data?.error || error.message
      });
    }

    // 2. Créer un container média de type REELS
    console.log('🚀 Création du container média REELS...');
    const containerResponse = await axios.post(
      `https://graph.facebook.com/v19.0/${ig_user_id}/media`,
      {
        media_type: 'REELS',
        video_url: video_url,
        caption: caption,
        access_token: page_access_token,
        share_to_feed: 'true' // Optionnel: partager également sur le feed
      }
    ).catch(error => {
      console.error('❌ Erreur lors de la création du container REELS:', error.response?.data || error);
      throw error;
    });

    if (!containerResponse.data || !containerResponse.data.id) {
      console.error('❌ Réponse de création du container invalide:', containerResponse.data);
      return res.status(400).json({ 
        success: false, 
        message: 'Erreur lors de la création du container REELS',
        error: containerResponse.data
      });
    }

    const creation_id = containerResponse.data.id;
    console.log(`✅ Container REELS créé avec succès. ID: ${creation_id}`);

    // 3. Publier le container avec media_publish
    console.log('🚀 Publication du REELS...');
    const publishResponse = await axios.post(
      `https://graph.facebook.com/v19.0/${ig_user_id}/media_publish`,
      {
        creation_id: creation_id,
        access_token: page_access_token
      }
    ).catch(error => {
      console.error('❌ Erreur lors de la publication du REELS:', error.response?.data || error);
      throw error;
    });

    console.log('✅ REELS publié avec succès:', publishResponse.data);
    return res.status(200).json({
      success: true,
      message: 'Reels publié avec succès sur Instagram',
      post_id: publishResponse.data.id,
      post_url: `https://www.instagram.com/p/${publishResponse.data.id}/`
    });
  } catch (error: any) {
    console.error('❌ Erreur lors de la publication du REELS sur Instagram:', error.response?.data || error);
    
    // Extraire les détails de l'erreur de l'API Facebook
    const errorDetails = error.response?.data?.error || { message: error.message };
    const errorCode = errorDetails.code || 'UNKNOWN';
    const errorMessage = errorDetails.message || 'Erreur inconnue';
    
    // Personnaliser le message d'erreur en fonction du code d'erreur
    let userFriendlyMessage = 'Erreur lors de la publication du Reels sur Instagram';
    
    if (errorMessage.includes('Unsupported')) {
      userFriendlyMessage = 'Format de vidéo non supporté ou compte Instagram non éligible pour la publication de Reels via API';
    } else if (errorMessage.includes('content isn\'t available')) {
      userFriendlyMessage = 'Le contenu n\'est pas disponible. Vérifiez que l\'URL de la vidéo est accessible publiquement';
    } else if (errorCode === 190) {
      userFriendlyMessage = 'Token d\'accès invalide ou expiré. Veuillez reconnecter votre compte Facebook';
    }
    
    return res.status(500).json({ 
      success: false, 
      message: userFriendlyMessage,
      error: errorDetails,
      errorCode: errorCode
    });
  }
});

export default router; 