import React, { createContext, useContext, useState, useEffect } from 'react';
import { Video } from '@/lib/types';

interface VideosContextType {
  videos: Video[];
  addVideo: (video: Video) => void;
  clearVideos: () => void;
  userId: number | null;
  setUserId: (id: number | null) => void;
}

const VideosContext = createContext<VideosContextType | undefined>(undefined);

export const useVideos = () => {
  const context = useContext(VideosContext);
  if (!context) {
    throw new Error('useVideos must be used within a VideosProvider');
  }
  return context;
};

export const VideosProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [videos, setVideos] = useState<Video[]>([]);
  const [userId, setUserId] = useState<number | null>(null);

  // Charger les vidéos depuis le localStorage au démarrage, en tenant compte de l'ID utilisateur
  useEffect(() => {
    const checkAuthAndLoadVideos = async () => {
      try {
        // Récupérer l'ID de l'utilisateur actuel
        const response = await fetch('/api/auth/me', {
          credentials: 'include'
        });
        
        if (!response.ok) {
          console.log('Non authentifié, pas de chargement de vidéos');
          return;
        }
        
        const userData = await response.json();
        if (userData && userData.id) {
          const currentUserId = userData.id;
          setUserId(currentUserId);
          
          // Charger les vidéos spécifiques à cet utilisateur
          const storedVideos = localStorage.getItem(`videos_user_${currentUserId}`);
          if (storedVideos) {
            try {
              const parsedVideos = JSON.parse(storedVideos);
              setVideos(parsedVideos);
              console.log(`Chargé ${parsedVideos.length} vidéos pour l'utilisateur ${currentUserId}`);
            } catch (error) {
              console.error('Erreur lors du parsing des vidéos stockées:', error);
              // En cas d'erreur, supprimer les données corrompues
              localStorage.removeItem(`videos_user_${currentUserId}`);
            }
          } else {
            console.log(`Aucune vidéo stockée pour l'utilisateur ${currentUserId}`);
          }
        }
      } catch (error) {
        console.error('Erreur lors de la vérification de l\'authentification:', error);
      }
    };
    
    checkAuthAndLoadVideos();
  }, []);

  // Sauvegarder les vidéos dans le localStorage à chaque modification, par utilisateur
  useEffect(() => {
    if (userId) {
      localStorage.setItem(`videos_user_${userId}`, JSON.stringify(videos));
      console.log(`Sauvegardé ${videos.length} vidéos pour l'utilisateur ${userId}`);
    }
  }, [videos, userId]);

  // Ajouter une vidéo
  const addVideo = (video: Video) => {
    setVideos(prevVideos => {
      // Vérifier si la vidéo existe déjà
      const exists = prevVideos.some(v => v.id === video.id);
      if (exists) {
        // Mettre à jour la vidéo existante
        return prevVideos.map(v => v.id === video.id ? { ...v, ...video } : v);
      } else {
        // Ajouter la nouvelle vidéo
        return [...prevVideos, video];
      }
    });
  };

  // Effacer toutes les vidéos
  const clearVideos = () => {
    setVideos([]);
    if (userId) {
      localStorage.removeItem(`videos_user_${userId}`);
      console.log(`Vidéos effacées pour l'utilisateur ${userId}`);
    }
    
    // Aussi effacer l'ancien format sans ID utilisateur pour la compatibilité
    localStorage.removeItem('videos');
  };

  return (
    <VideosContext.Provider value={{ videos, addVideo, clearVideos, userId, setUserId }}>
      {children}
    </VideosContext.Provider>
  );
}; 