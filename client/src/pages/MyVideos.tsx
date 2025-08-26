import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import VideoTable from "@/components/VideoTable";
import { Video } from "@/lib/types";
import { RefreshCw, Upload, Film, Trash2, Database } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useEffect, useState } from "react";
import { useVideos } from "@/context/VideosContext";

export default function MyVideos() {
  const [location, navigate] = useLocation();
  const { toast } = useToast();
  const [authError, setAuthError] = useState<string | null>(null);
  const { clearVideos } = useVideos();
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [isResetting, setIsResetting] = useState(false);
  const queryClient = useQueryClient();

  // Vérifier l'état de l'authentification et récupérer l'ID de l'utilisateur
  useEffect(() => {
    async function checkAuthStatus() {
      try {
        const response = await fetch('/api/auth/me', {
          credentials: 'include'
        });
        
        if (!response.ok) {
          setAuthError('Vous n\'êtes pas correctement authentifié. Veuillez vous reconnecter.');
          console.error('Authentication error:', response.status, response.statusText);
          // Rediriger vers la page de connexion après 2 secondes
          setTimeout(() => navigate('/login'), 2000);
          return;
        }
        
        // Récupérer les informations de l'utilisateur
        const userData = await response.json();
        if (userData && userData.id) {
          setCurrentUserId(userData.id);
          console.log("Utilisateur connecté avec ID:", userData.id);
        }
      } catch (error) {
        console.error('Error checking auth status:', error);
      }
    }
    
    checkAuthStatus();
  }, [navigate]);

  // Query to fetch published videos
  const { 
    data: videos = [], 
    isLoading,
    refetch,
    isRefetching,
    error: videosError
  } = useQuery<Video[]>({ 
    queryKey: ['/api/videos', currentUserId],
    queryFn: async () => {
      if (!currentUserId) {
        console.log("Aucun utilisateur connecté, impossible de récupérer les vidéos");
        return [];
      }
      
      console.log(`Récupération des vidéos pour l'utilisateur ${currentUserId}`);
      const response = await fetch('/api/videos', {
        credentials: 'include' // Ensure cookies are sent for authentication
      });
      
      if (response.status === 401) {
        setAuthError('Votre session a expiré. Veuillez vous reconnecter.');
        throw new Error('Unauthorized - Session expired');
      }
      
      if (!response.ok) {
        throw new Error(`Failed to fetch videos: ${response.status} ${response.statusText}`);
      }
      
      const videoData = await response.json();
      console.log(`Vidéos récupérées pour l'utilisateur ${currentUserId}:`, videoData.length);
      return videoData;
    },
    refetchOnWindowFocus: false,
    enabled: !!currentUserId, // N'exécuter la requête que si l'ID de l'utilisateur est disponible
  });
  
  // Afficher les erreurs d'authentification
  useEffect(() => {
    if (videosError) {
      console.error('Video fetch error:', videosError);
      toast({
        title: "Erreur",
        description: "Impossible de récupérer vos vidéos. Veuillez réessayer.",
        variant: "destructive",
      });
    }
  }, [videosError, toast]);
  
  // Check if we're coming from the publish page and auto-refresh videos
  useEffect(() => {
    // Get the previous page from session storage
    const prevPage = sessionStorage.getItem('previousPage');
    
    // If coming from publish page, refresh the video list
    if (prevPage && prevPage.includes('/publish')) {
      console.log('Coming from publish page, refreshing videos list...');
      refetch();
      // Clear the previous page
      sessionStorage.removeItem('previousPage');
    }
    
    // Store current page for next navigation
    return () => {
      sessionStorage.setItem('previousPage', location);
    };
  }, [location, refetch]);

  // Function to manually refresh stats
  const refreshStats = async () => {
    try {
      await apiRequest("POST", "/api/videos/refresh-stats", {});
      refetch();
      toast({
        title: "Success",
        description: "Video stats refreshed successfully!",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to refresh stats. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Fonction pour forcer le rafraîchissement de la session
  const refreshSession = async () => {
    try {
      // Rafraîchir la session
      const response = await fetch('/api/auth/refresh-session', {
        method: 'POST',
        credentials: 'include'
      });
      
      if (!response.ok) {
        throw new Error('Failed to refresh session');
      }
      
      // Recharger les vidéos
      await refetch();
      
      toast({
        title: "Session rafraîchie",
        description: "Votre session a été actualisée et les vidéos ont été rechargées.",
      });
      
      // Enlever toute erreur d'authentification
      setAuthError(null);
    } catch (error) {
      console.error('Error refreshing session:', error);
      toast({
        title: "Erreur",
        description: "Impossible de rafraîchir votre session. Veuillez vous reconnecter.",
        variant: "destructive",
      });
    }
  };

  // Fonction pour effacer les vidéos locales et recharger depuis le serveur
  const handleClearVideos = async () => {
    if (window.confirm('Êtes-vous sûr de vouloir effacer toutes vos vidéos locales ? Cette action ne supprimera pas les vidéos de YouTube.')) {
      // Effacer les vidéos du localStorage
      clearVideos();
      
      // Effacer également les données du sessionStorage qui pourraient contenir des vidéos
      Object.keys(sessionStorage).forEach(key => {
        if (key.includes('video') || key.includes('published')) {
          sessionStorage.removeItem(key);
        }
      });
      
      // Recharger les vidéos depuis le serveur
      await refetch();
      
      toast({
        title: "Vidéos effacées",
        description: "Toutes vos vidéos locales ont été effacées et les données ont été rechargées depuis le serveur.",
      });
    }
  };

  // Fonction pour réinitialiser complètement l'état des vidéos
  const handleResetVideos = async () => {
    if (window.confirm('Cette action va réinitialiser complètement l\'affichage des vidéos en vidant le cache du navigateur et en forçant une synchronisation avec le serveur. Continuer?')) {
      try {
        setIsResetting(true);
        
        // 1. Vider le localStorage
        clearVideos();
        
        // 2. Vider le sessionStorage
        Object.keys(sessionStorage).forEach(key => {
          if (key.includes('video') || key.includes('published') || key.includes('query')) {
            sessionStorage.removeItem(key);
          }
        });
        
        // 3. Vider le cache du navigateur pour les requêtes API
        const cacheKeys = ['cacheStorage', 'localStorage', 'sessionStorage'];
        for (const key of cacheKeys) {
          try {
            localStorage.removeItem(key);
          } catch (e) {
            console.warn(`Impossible de supprimer ${key}:`, e);
          }
        }
        
        // 4. Forcer l'invalidation du cache React Query
        queryClient.invalidateQueries({ queryKey: ['/api/videos'] });
        
        // 5. Recharger les vidéos depuis le serveur
        await refetch();
        
        toast({
          title: "Réinitialisation terminée",
          description: "L'affichage des vidéos a été complètement réinitialisé et synchronisé avec le serveur.",
        });
      } catch (error) {
        console.error('Erreur lors de la réinitialisation:', error);
        toast({
          title: "Erreur",
          description: "Une erreur est survenue lors de la réinitialisation. Veuillez réessayer.",
          variant: "destructive",
        });
      } finally {
        setIsResetting(false);
      }
    }
  };

  // Afficher l'erreur d'authentification si présente
  if (authError) {
    return (
      <div className="modern-gradient-bg py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto min-h-[80vh] flex items-center justify-center">
        <div className="modern-card modern-glass rounded-xl p-10 text-center border-glow max-w-md">
          <div className="text-red-500 text-4xl mb-4">⚠️</div>
          <h3 className="text-xl font-medium mb-4 text-white">Erreur d'authentification</h3>
          <p className="text-gray-300 mb-6">{authError}</p>
          <div className="flex flex-col gap-3">
            <Button 
              onClick={refreshSession}
              className="modern-btn bg-blue-600 hover:bg-blue-700 text-white"
            >
              Rafraîchir la session
            </Button>
            <Button 
              onClick={() => navigate("/login")}
              className="modern-btn bg-brand-blue hover:bg-brand-dark-blue text-white"
            >
              Se connecter
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="modern-gradient-bg py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto min-h-[80vh]">
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-white mb-2">My Videos</h1>
        <p className="text-gray-300 max-w-2xl">
          View and manage all your uploaded and published videos.
        </p>
        {currentUserId && (
          <p className="text-sm text-gray-400 mt-1">
            Connected as user ID: {currentUserId}
          </p>
        )}
      </div>

      <div className="flex justify-between items-center mb-6">
        <div className="text-lg font-semibold gradient-text">Your Published Videos</div>
        <div className="flex space-x-2">
          <Button 
            variant="ghost"
            onClick={refreshSession}
            className="modern-btn modern-glass flex items-center"
          >
            <RefreshCw className="h-4 w-4 mr-2 text-blue-400" />
            Refresh Session
          </Button>
          <Button 
            variant="ghost"
            onClick={refreshStats}
            disabled={isRefetching}
            className="modern-btn modern-glass flex items-center"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isRefetching ? 'animate-spin' : ''} text-brand-blue`} />
            Refresh Stats
          </Button>
          <Button 
            variant="ghost"
            onClick={handleClearVideos}
            className="modern-btn modern-glass flex items-center"
          >
            <Trash2 className="h-4 w-4 mr-2 text-red-400" />
            Clear Videos
          </Button>
          <Button 
            variant="ghost"
            onClick={handleResetVideos}
            disabled={isResetting}
            className="modern-btn modern-glass flex items-center"
          >
            <Database className={`h-4 w-4 mr-2 ${isResetting ? 'animate-spin' : ''} text-purple-400`} />
            Reset & Sync
          </Button>
          <Button 
            onClick={() => navigate("/upload")}
            className="modern-btn bg-gradient-brand flex items-center"
          >
            <Upload className="h-4 w-4 mr-2" />
            Upload New
          </Button>
        </div>
      </div>

      {isLoading || isResetting ? (
        <div className="modern-card modern-glass p-10 text-center">
          <div className="animate-spin h-10 w-10 border-4 border-brand-blue border-t-transparent rounded-full mx-auto"></div>
          <p className="mt-4 text-gray-300">{isResetting ? "Réinitialisation et synchronisation en cours..." : "Loading your videos..."}</p>
        </div>
      ) : videos.length > 0 ? (
        <div className="modern-card modern-glass rounded-xl overflow-hidden">
          <div className="p-6 border-b modern-separator flex justify-between items-center">
            <h2 className="text-lg font-medium text-white">Published Videos ({videos.length})</h2>
          </div>
          <VideoTable videos={videos} />
        </div>
      ) : (
        <div className="modern-card modern-glass rounded-xl p-10 text-center border-glow">
          <Film className="h-16 w-16 mx-auto modern-flicker mb-4 opacity-80" />
          <h3 className="text-xl font-medium mb-2 text-white">You haven't uploaded any videos yet</h3>
          <p className="text-gray-300 mb-6 max-w-md mx-auto">
            Upload and publish your first video to start monetizing content with brand overlays.
          </p>
          <Button 
            onClick={() => navigate("/upload")}
            className="modern-btn bg-brand-blue hover:bg-brand-dark-blue text-white flex items-center"
          >
            <Upload className="h-4 w-4 mr-2" />
            Upload Your First Video
          </Button>
        </div>
      )}
    </div>
  );
} 