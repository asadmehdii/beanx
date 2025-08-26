# Architecture de Stockage BeanX

Ce document présente une analyse complète de l'architecture de stockage utilisée dans l'application BeanX, en détaillant où et comment les différents artefacts sont stockés, comment ils sont gérés et quels sont les mécanismes de nettoyage en place.

## Tableau Récapitulatif des Artefacts

| Artefact | Stockage | Durée de vie | Mécanisme de nettoyage | Source code |
|----------|----------|--------------|------------------------|-------------|
| Vidéo brute (upload) | Local: `/uploads` | Temporaire | Nettoyage manuel ou via worker | `server/videoProcessor.ts:636-657` |
| Frames extraites | Local: `/uploads/processed` | Temporaire | Nettoyage manuel ou via worker | `server/videoProcessor.ts:37-123` |
| Audio WAV | Local: `/uploads/processed` | Temporaire | Nettoyage manuel | `server/videoProcessor.ts` |
| MP4 traité | Local: `/uploads/processed` + S3: `processed/` | Jusqu'à publication + 2h | `cleanup-worker.ts` après `cleanup_at` | `scripts/cleanup-worker.ts:61-93` |
| Liens publiés (YouTube, TikTok) | Neon DB: `published_videos.external_url` | Permanent | Jamais supprimé | `server/routes/youtube.ts:434` |
| Métadonnées vidéo | Neon DB: `videos` table | Permanent | Jamais supprimé | `shared/schema.ts:355-375` |
| Métadonnées publication | Neon DB: `published_videos` table | Permanent | Jamais supprimé | `shared/schema.ts:422-439` |
| Logos sponsors | S3: pas de préfixe spécifié | Permanent | Supprimé lors de la suppression du sponsor | `server/routes/admin.ts` |
| Overlays sponsors | S3: pas de préfixe spécifié | Permanent | Supprimé lors de la suppression du sponsor | `server/routes/admin.ts` |

## Schéma de Base de Données (Neon)

### Tables Principales

1. **videos**
   - Stocke les métadonnées des vidéos uploadées
   - Colonnes clés: `id`, `user_id`, `brand_id`, `url`, `processed_url`, `status`, `external_url`, `cleanup_at`
   - Relations: `user` (1:N), `brand` (N:1), `published_videos` (1:N)

2. **published_videos**
   - Stocke les métadonnées des vidéos publiées sur des plateformes externes
   - Colonnes clés: `id`, `video_id`, `user_id`, `brand_id`, `platform`, `post_id`, `post_url`, `external_url`
   - Relations: `video` (N:1), `user` (N:1), `brand` (N:1)

3. **brands**
   - Stocke les informations sur les sponsors
   - Colonnes clés: `id`, `name`, `logo_url`, `overlay_gif_url`, `active`
   - Relations: `videos` (1:N), `published_videos` (1:N)

### Diagramme ER

```mermaid
erDiagram
    USERS ||--o{ VIDEOS : uploads
    VIDEOS ||--o{ PUBLISHED_VIDEOS : publishes
    BRANDS ||--o{ VIDEOS : sponsors
    BRANDS ||--o{ PUBLISHED_VIDEOS : sponsors
    BRANDS ||--o{ BRAND_PORTAL_CODES : has
    ADMIN_USERS ||--o{ BRAND_PORTAL_CODES : creates

    USERS {
        int id PK
        string username
        string email
    }
    
    VIDEOS {
        int id PK
        int user_id FK
        string filename
        string url
        string processed_url
        string thumbnail_url
        string overlay_position
        int overlay_size
        int brand_id FK
        timestamp created_at
        string status
        string external_url
        timestamp cleanup_at
    }
    
    PUBLISHED_VIDEOS {
        int id PK
        int video_id FK
        int user_id FK
        string title
        string platform
        string post_id
        string post_url
        int views
        float earnings
        string status
        int brand_id FK
    }
    
    BRANDS {
        int id PK
        string name
        string logo_url
        string overlay_gif_url
        boolean active
    }
    
    BRAND_PORTAL_CODES {
        int id PK
        int brand_id FK
        string code
        string hash
        timestamp expires_at
        boolean is_active
    }
    
    ADMIN_USERS {
        int id PK
        string username
        string email
    }
```

## Configuration S3

### Bucket et Préfixes

- **Bucket**: Défini par la variable d'environnement `AWS_BUCKET_NAME` (valeur non visible dans le code)
- **Préfixes utilisés**:
  - `processed/` - Pour les vidéos traitées avec overlay
  - Pas de préfixe spécifique pour les logos et overlays des sponsors

### Cycle de Vie

- Aucune politique de cycle de vie S3 n'est explicitement configurée dans le code
- La suppression des objets S3 est gérée programmatiquement via:
  - `deleteFromS3()` dans `server/utils/s3.ts`
  - Appelé par `cleanup-worker.ts` pour les vidéos traitées

## Mécanismes de Nettoyage et Rétention

### Nettoyage Local

1. **Fichiers temporaires** (vidéos brutes, frames, audio):
   - Fonction `scheduleCleanup()` dans `server/videoProcessor.ts`
   - Planifie la suppression après un délai (par défaut: 3600000ms = 1h)
   - Ne semble pas être systématiquement appelée

2. **Vidéos traitées** (`/uploads/processed`):
   - Nettoyage manuel ou via le worker de nettoyage

### Nettoyage S3

1. **Vidéos traitées**:
   - Gérées par `cleanup-worker.ts`
   - Condition: `status = 'published' AND cleanup_at IS NOT NULL AND cleanup_at < NOW()`
   - Délai configuré: 2 heures après publication (modifié récemment)
   - Vérifie que `externalUrl` existe avant de nettoyer

### Cycle de Vie des Vidéos

1. **Upload initial**:
   - Vidéo brute stockée localement dans `/uploads`
   - Entrée créée dans la table `videos` avec `status = 'processing'`

2. **Traitement**:
   - Extraction de frames pour analyse IA
   - Ajout d'overlay
   - Vidéo traitée stockée dans `/uploads/processed` et S3 (`processed/`)
   - `videos.status` mis à jour vers `'ready'`
   - `videos.processed_url` mis à jour avec l'URL S3

3. **Publication**:
   - `videos.status` mis à jour vers `'publishing'` puis `'published'`
   - `videos.external_url` défini avec l'URL externe (YouTube, TikTok)
   - `videos.cleanup_at` défini à 2 heures dans le futur
   - Entrée créée dans `published_videos`

4. **Nettoyage**:
   - `cleanup-worker.ts` vérifie périodiquement les vidéos à nettoyer
   - Supprime les fichiers locaux et S3 pour les vidéos publiées dont `cleanup_at` est passé
   - Marque `videos.cleanup_at = NULL` et `videos.storage_state = 'cleaned'` après nettoyage

## Diagramme de Séquence

```mermaid
sequenceDiagram
    participant User
    participant App
    participant DB as Neon DB
    participant Local as Local Storage
    participant S3
    participant YT as YouTube/TikTok
    participant Worker as Cleanup Worker

    User->>App: Upload vidéo
    App->>Local: Sauvegarde vidéo brute
    App->>DB: Crée entrée videos (status='processing')
    App->>Local: Extrait frames pour analyse
    App->>App: Analyse IA
    App->>Local: Ajoute overlay
    App->>S3: Upload vidéo traitée
    App->>DB: Update videos (processed_url, status='ready')
    
    User->>App: Publie vidéo
    App->>DB: Update videos (status='publishing')
    App->>YT: Upload vidéo
    YT-->>App: Retourne URL externe
    App->>DB: Update videos (status='published', external_url, cleanup_at=now+2h)
    App->>DB: Crée entrée published_videos
    
    loop Toutes les minutes
        Worker->>DB: Vérifie videos avec cleanup_at < NOW()
        DB-->>Worker: Liste des vidéos à nettoyer
        Worker->>Local: Supprime fichiers locaux
        Worker->>S3: Supprime objets S3
        Worker->>DB: Update videos (cleanup_at=NULL, storage_state='cleaned')
    end
```

## Écarts & Risques

1. **Nettoyage Incomplet**
   - **Problème**: Les frames extraites et fichiers audio ne semblent pas être systématiquement nettoyés
   - **Risque**: Accumulation de fichiers temporaires sur le disque
   - **Préconisation**: Implémenter un nettoyage systématique des frames et fichiers audio

2. **Gestion des Erreurs**
   - **Problème**: Certaines erreurs dans le processus de nettoyage sont simplement loggées sans action corrective
   - **Risque**: Fichiers orphelins non supprimés
   - **Préconisation**: Ajouter une tâche de nettoyage de secours pour les fichiers orphelins

3. **Absence de Politique S3 Lifecycle**
   - **Problème**: Pas de politique de cycle de vie S3 configurée
   - **Risque**: En cas de défaillance du worker, les objets S3 ne sont jamais supprimés
   - **Préconisation**: Configurer une politique S3 Lifecycle comme filet de sécurité

4. **Délai de Nettoyage**
   - **Problème**: Le délai de 2h pourrait être insuffisant pour certains cas d'utilisation
   - **Risque**: Fichiers supprimés alors qu'ils sont encore nécessaires
   - **Préconisation**: Rendre le délai configurable par environnement et par plateforme

5. **Propagation brand_id**
   - **Problème**: La propagation de `brand_id` entre `videos` et `published_videos` semble fragile
   - **Risque**: Incohérences dans les données et problèmes d'affichage
   - **Préconisation**: Renforcer les contraintes de FK et ajouter des validations supplémentaires

## Conclusion

L'architecture de stockage de BeanX utilise une combinaison de stockage local et S3 pour les fichiers, avec une base de données Neon pour les métadonnées. Le cycle de vie des vidéos est bien défini, mais certains aspects du nettoyage pourraient être améliorés pour éviter l'accumulation de fichiers temporaires et garantir une meilleure résilience. 

## Checklist Finale

### Qu'est-ce qui va dans Neon ?
- ✅ Métadonnées des vidéos (`videos` table)
- ✅ Métadonnées des vidéos publiées (`published_videos` table)
- ✅ Informations sur les sponsors (`brands` table)
- ✅ Codes d'accès au portail sponsor (`brand_portal_codes` table)
- ✅ URLs externes des vidéos publiées (`published_videos.external_url`)
- ✅ Statut des vidéos et date de nettoyage (`videos.status`, `videos.cleanup_at`)

### Qu'est-ce qui va dans S3 ?
- ✅ Vidéos traitées avec overlay (`processed/` prefix)
- ✅ Logos des sponsors (pas de préfixe spécifique)
- ✅ Overlays des sponsors (pas de préfixe spécifique)
- ❌ Vidéos brutes (stockées localement uniquement)
- ❌ Frames extraites (stockées localement uniquement)
- ❌ Fichiers audio (stockés localement uniquement)

### Qu'est-ce qui reste local et combien de temps ?
- ✅ Vidéos brutes (`/uploads`) - Jusqu'au traitement, pas de nettoyage systématique
- ✅ Frames extraites (`/uploads/processed`) - Temporaire, pas de nettoyage systématique
- ✅ Fichiers audio (`/uploads/processed`) - Temporaire, pas de nettoyage systématique
- ✅ Vidéos traitées (`/uploads/processed`) - Jusqu'à publication + 2h (via `cleanup_at`)

### Qu'est-ce qui est supprimé et par qui/quand ?
- ✅ Vidéos traitées (local + S3) - Par `cleanup-worker.ts` 2h après publication
- ❌ Vidéos brutes - Pas de nettoyage systématique
- ❌ Frames extraites - Pas de nettoyage systématique
- ❌ Fichiers audio - Pas de nettoyage systématique
- ✅ Logos/overlays sponsors - Lors de la suppression du sponsor (si pas de vidéos liées)

### Les liens (YouTube/TikTok) sont-ils toujours conservés et liés au bon brand & user ?
- ✅ Les liens sont stockés de façon permanente dans `published_videos.external_url`
- ⚠️ La propagation du `brand_id` entre `videos` et `published_videos` est fragile
- ✅ Les liens sont correctement associés à l'utilisateur via `published_videos.user_id`
- ✅ Les liens restent accessibles même après nettoyage des fichiers locaux et S3 