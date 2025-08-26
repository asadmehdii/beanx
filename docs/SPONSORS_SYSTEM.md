# Système de Gestion des Sponsors

## Vue d'ensemble

Le système de sponsors permet une gestion complète et dynamique des marques avec intégration IA, gestion des logos et synchronisation automatique entre les différentes couches de l'application.

## Architecture

### 1. 🔗 Backend (API Routes)

**Routes principales :**
- `GET /api/admin/sponsors` - Liste tous les sponsors
- `POST /api/admin/sponsors` - Crée un sponsor complet
- `POST /api/admin/sponsors/quick-add` - Ajoute rapidement (nom + prompt + logo)
- `PUT /api/admin/sponsors/:id` - Met à jour un sponsor
- `DELETE /api/admin/sponsors/:id` - Supprime un sponsor
- `POST /api/admin/sponsors/:id/logo` - Upload de logo

### 2. 🗄️ Base de données

**Table `brands` étendue :**
```sql
CREATE TABLE brands (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  logo_url TEXT,
  payout_per_million INTEGER DEFAULT 100000,
  bonus TEXT,
  tag TEXT,
  ai_prompt TEXT,
  banned_words TEXT, -- JSON array
  required_visuals TEXT, -- JSON array  
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW()
);
```

### 3. 🤖 Intégration IA

**Analyse dynamique :**
- **Speech-to-Text** : Vérification des mots bannis configurés par sponsor
- **Gemini AI** : Utilise le prompt spécifique du sponsor
- **Validation visuelle** : Recherche des éléments visuels requis

### 4. 🎨 Gestion des logos

**Système automatisé :**
- Nommage standardisé : `{sponsorname}logo.{ext}`
- Suppression automatique des anciens logos
- Cache-busting avec timestamps
- Support PNG, JPEG, WebP

## Fonctionnalités

### ➕ Ajout rapide de sponsor

Le formulaire "Ajouter rapidement" ne demande que :
- **Nom du sponsor**
- **Prompt IA** 
- **Logo**

**Automatisations :**
- ✅ Prompt ajouté à la page "Prompts IA"
- ✅ Logo ajouté à la page "Logos"
- ✅ Nom standardisé pour le fichier logo
- ✅ Configuration par défaut (payout, etc.)

### 🔄 Synchronisation automatique

**Connexions :**
- Modification d'un prompt → Mise à jour immédiate pour futures vidéos
- Modification d'un logo → Cache-busting automatique
- Suppression d'un sponsor → Nettoyage complet (fichiers + DB)

### 🧠 Analyse IA dynamique

**Pour chaque vidéo uploadée :**
1. Récupération des données du sponsor sélectionné
2. Application du prompt IA spécifique
3. Vérification des mots bannis (STT)
4. Recherche des éléments visuels requis (Gemini)
5. Décision accept/reject basée sur la configuration

## Utilisation

### Pour les administrateurs

1. **Ajout rapide** : 
   - Aller sur Admin → Sponsors
   - Cliquer "Ajouter rapidement"
   - Remplir nom, prompt, logo
   - Le sponsor apparaît automatiquement partout

2. **Ajout complet** :
   - Aller sur Admin → Sponsors  
   - Cliquer "Ajouter complet"
   - Configurer tous les paramètres avancés

3. **Modification** :
   - Modifier directement depuis la page Sponsors
   - OU modifier le prompt dans "Prompts IA"
   - OU modifier le logo dans "Logos"
   - Les changements se synchronisent automatiquement

### Pour les utilisateurs

1. **Upload de vidéo** :
   - Sélectionner un sponsor sur la page Upload
   - L'IA applique automatiquement les règles du sponsor
   - Le logo du sponsor est ajouté en overlay

2. **Validation** :
   - L'analyse utilise le prompt spécifique du sponsor
   - Les mots bannis sont vérifiés automatiquement
   - Les éléments visuels requis sont recherchés

## Configuration des sponsors

### Champs obligatoires
- `name` : Nom de la marque
- `aiPrompt` : Instructions pour l'IA

### Champs optionnels
- `bannedWords` : Array de mots interdits (JSON)
- `requiredVisuals` : Array d'éléments visuels requis (JSON)
- `payoutPerMillion` : Paiement par million de vues
- `bonus` : Bonus offert
- `tag` : Catégorie/tag
- `active` : Statut actif/inactif

### Exemple de configuration JSON

```json
{
  "name": "Coca-Cola",
  "aiPrompt": "La vidéo doit montrer le produit Coca-Cola et mentionner la fraîcheur ou le goût.",
  "bannedWords": ["Pepsi", "concurrent", "boisson énergisante"],
  "requiredVisuals": ["canette rouge", "logo Coca-Cola", "produit"],
  "payoutPerMillion": 150000,
  "bonus": "15% premier achat",
  "tag": "boisson",
  "active": true
}
```

## Sécurité et validation

### Côté backend
- ✅ Validation des types de fichiers (images uniquement)
- ✅ Nettoyage automatique des anciens fichiers
- ✅ Validation des données JSON (mots bannis, visuels)
- ✅ Authentification admin requise

### Côté frontend  
- ✅ Validation en temps réel des formulaires
- ✅ Gestion des erreurs avec messages explicites
- ✅ Cache-busting pour les logos
- ✅ Synchronisation automatique des vues

## Tests

Exécuter le test du système :
```bash
npx tsx scripts/test-sponsors-system.ts
```

Le test vérifie :
- CRUD complet des sponsors
- Gestion des prompts IA
- Récupération des données par ID/nom
- Intégrité des données JSON

## Maintenance

### Nettoyage automatique
- Les logos supprimés sont automatiquement effacés du disque
- Les prompts IA orphelins sont nettoyés lors de la suppression
- Cache-busting automatique pour éviter les problèmes de cache

### Surveillance
- Logs détaillés pour toutes les opérations
- Gestion d'erreurs robuste avec fallbacks
- Validation des données à tous les niveaux

## Évolutions futures

### Prévues
- [ ] Interface de gestion des mots bannis avancée
- [ ] Templates de prompts IA prédéfinis
- [ ] Analytiques par sponsor
- [ ] Import/export en masse des configurations
- [ ] API webhooks pour les changements de sponsors

### Suggestions
- [ ] Versioning des prompts IA
- [ ] A/B testing des prompts
- [ ] Machine learning pour améliorer la détection
- [ ] Intégration avec plus de plateformes IA 
 
 
 
 