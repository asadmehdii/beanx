# Configuration de l'intégration Instagram Reels

Ce document explique comment configurer correctement l'intégration Instagram Reels dans l'application BeanX.

## Prérequis

Pour que l'intégration Instagram Reels fonctionne correctement, vous devez disposer de :

1. Un compte Instagram professionnel ou créateur
2. Une page Facebook liée à ce compte Instagram
3. Un compte développeur Facebook avec une application configurée

## Configuration des variables d'environnement

Ajoutez ou mettez à jour les variables suivantes dans votre fichier `.env` :

```
# Facebook/Instagram OAuth
FACEBOOK_CLIENT_ID=your_facebook_client_id_here
FACEBOOK_CLIENT_SECRET=your_facebook_client_secret_here
FACEBOOK_REDIRECT_URI=http://localhost:5001/connect/facebook/callback
# Scopes nécessaires pour la publication de Reels Instagram
FACEBOOK_SCOPES=public_profile,email,instagram_basic,instagram_content_publish,pages_read_engagement,pages_show_list,instagram_manage_comments
```

## Configuration de l'application Facebook

1. Accédez à [Facebook Developers](https://developers.facebook.com/)
2. Sélectionnez votre application ou créez-en une nouvelle
3. Dans les paramètres de l'application, ajoutez les produits suivants :
   - Login Facebook
   - Instagram Graph API

4. Dans la section "Login Facebook", configurez :
   - L'URL de redirection OAuth : `http://localhost:5001/connect/facebook/callback`
   - Les autorisations demandées (scopes) :
     - `public_profile`
     - `email`
     - `instagram_basic`
     - `instagram_content_publish`
     - `pages_read_engagement`
     - `pages_show_list`
     - `instagram_manage_comments`

5. Assurez-vous que votre application est en mode "Live" et non en mode "Développement"

## Vérification du compte Instagram

Pour que la publication de Reels fonctionne, le compte Instagram doit être :

1. Un compte professionnel ou créateur (et non un compte personnel)
2. Lié à une page Facebook
3. La page Facebook doit être gérée par l'utilisateur qui se connecte

Vous pouvez vérifier le type de compte Instagram dans les paramètres de l'application Instagram :
- Paramètres > Compte > Type de compte professionnel

## Résolution des problèmes courants

### Erreur "Unsupported"

Cette erreur peut survenir si :
- Le compte Instagram n'est pas un compte professionnel ou créateur
- Le format de la vidéo n'est pas compatible avec les Reels Instagram
- Les autorisations (scopes) ne sont pas correctement configurées

### Erreur "This content isn't available"

Cette erreur peut survenir si :
- L'URL de la vidéo n'est pas accessible publiquement
- Le format de la vidéo n'est pas pris en charge par Instagram

### Erreur "Invalid access token"

Cette erreur peut survenir si :
- Le token d'accès a expiré
- L'utilisateur a révoqué les autorisations
- L'application Facebook a été désactivée

## Format vidéo recommandé pour les Reels Instagram

- Résolution : 1080 x 1920 pixels (ratio 9:16)
- Format : MP4
- Codec vidéo : H.264
- Codec audio : AAC
- Durée : 3 à 90 secondes
- Taille maximale : 4 Go 