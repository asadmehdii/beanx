import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { ExternalLink, Download, Check, Copy, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useVideos } from "@/context/VideosContext";
import { useAuth } from "@/hooks/use-auth";
import { Brand } from "@/lib/types";
import PublishForm from "@/components/PublishForm";
import InstagramPublish from "@/components/InstagramPublish";
import { Input } from "@/components/ui/input";
import { Video } from "@/lib/types";

// Platform button component
const PlatformUploadBox = ({ platform, url, brandId, brandName }: { platform: string, url: string, brandId?: number, brandName?: string }) => {
  const [videoLink, setVideoLink] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { addVideo, videos } = useVideos();
  const { toast } = useToast();
  const { user } = useAuth();
  
  // Valider le lien en fonction de la plateforme
  const validatePlatformLink = (link: string, platform: string): boolean => {
    // Ignorer si le champ est vide
    if (!link.trim()) return true;
    
    const lowercaseLink = link.toLowerCase();
    
    switch (platform) {
      case 'YouTube':
        return lowercaseLink.includes('youtube.com') || lowercaseLink.includes('youtu.be');
      case 'TikTok':
        return lowercaseLink.includes('tiktok.com');
      case 'Instagram':
        return lowercaseLink.includes('instagram.com');
      default:
        return true;
    }
  };
  
  // Vérifier si le lien existe déjà
  const isDuplicateLink = (link: string): boolean => {
    return videos.some(video => video.url.toLowerCase() === link.toLowerCase());
  };
  
  // Valider le lien à chaque changement
  useEffect(() => {
    // Réinitialiser l'erreur si le champ est vide
    if (!videoLink.trim()) {
      setError(null);
      return;
    }
    
    // Vérifier si le lien est valide pour la plateforme
    if (!validatePlatformLink(videoLink, platform)) {
      setError(`This link does not appear to be a valid ${platform} link.`);
      return;
    }
    
    // Vérifier si le lien existe déjà
    if (isDuplicateLink(videoLink)) {
      setError("This link has already been added.");
      return;
    }
    
    // Aucune erreur
    setError(null);
  }, [videoLink, platform, videos]);
  
  const handleAddVideo = () => {
    if (videoLink.trim() && !error) {
      // Créer un objet vidéo conforme à l'interface Video
      const newVideo: Video = {
        id: Date.now(), // ID temporaire basé sur le timestamp
        userId: user?.id || 0,
        title: `${platform} Video`,
        description: `Video from ${platform}`,
        url: videoLink,
        publishedAt: new Date().toISOString(),
        postId: `manual-${Date.now()}`,
        postUrl: videoLink,
        views: 0,
        earnings: 0,
        status: 'Active',
        brand: {
          id: brandId || 0,
          name: brandName || platform,
          logoUrl: '',
          payoutPerMillion: 0
        }
      };
      
      // Ajouter la vidéo au contexte
      addVideo(newVideo);
      
      // Afficher une notification
      toast({
        title: "Video Added",
        description: `Your ${platform} video has been added to My Videos`,
        duration: 3000,
      });
      
      // Réinitialiser le champ
      setVideoLink("");
    }
  };

  return (
    <div className="bg-gray-800/60 rounded-xl p-4 mb-4">
      <div className="flex items-center mb-2">
        <h3 className="text-lg font-medium text-white">{platform}</h3>
      </div>
      
      <div className="flex gap-2">
        <input
          type="text"
          placeholder={`Your ${platform} video URL...`}
          className={`w-full bg-gray-900 border ${error ? 'border-red-500' : 'border-gray-700'} rounded-lg px-3 py-2 text-white text-sm`}
          value={videoLink}
          onChange={(e) => setVideoLink(e.target.value)}
        />
        
        <a 
          href={url}
          target="_blank" 
          rel="noopener noreferrer"
          className="p-2 rounded-lg bg-gray-900 border border-gray-700 hover:bg-gray-800"
        >
          <ExternalLink size={18} className="text-gray-400" />
        </a>
        
        <Button 
          onClick={handleAddVideo}
          disabled={!videoLink.trim() || !!error}
          className={`${!videoLink.trim() || !!error ? 'bg-gray-700 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'} text-white px-3`}
        >
          Add
        </Button>
      </div>
      
      {error && (
        <div className="mt-2 text-sm text-red-400">
          {error}
        </div>
      )}
      
      {videoLink && !error && (
        <div className="mt-2 text-sm text-green-400">
          ✅ Valid {platform} link
        </div>
      )}
    </div>
  );
};

// Main component
export default function PublishSuccessPage() {
  const [videoUrl, setVideoUrl] = useState("");
  const [videoType, setVideoType] = useState("video/mp4");
  const [loading, setLoading] = useState(true);
  const [loadingText, setLoadingText] = useState("Loading your final video...");
  // Mettre à jour le type de processingStatus pour inclure "publishing"
  const [processingStatus, setProcessingStatus] = useState<"waiting" | "processing" | "publishing" | "completed" | "failed">("waiting");
  const [brandInfo, setBrandInfo] = useState<{id?: number, name?: string}>({});
  const [externalUrl, setExternalUrl] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [_, navigate] = useLocation();
  const { toast } = useToast();

  // Détecter le type de vidéo en fonction de l'extension
  const detectVideoType = (url: string): string => {
    if (url.toLowerCase().endsWith('.mov')) {
      return 'video/quicktime';
    } else if (url.toLowerCase().endsWith('.mp4')) {
      return 'video/mp4';
    } else if (url.toLowerCase().endsWith('.webm')) {
      return 'video/webm';
    }
    return 'video/mp4'; // Défaut
  };

  // Fonction pour vérifier le statut de la vidéo
  const checkVideoStatus = async () => {
    const params = new URLSearchParams(window.location.search);
    const videoId = params.get("videoId");
    
    if (!videoId) {
      navigate("/upload");
      return;
    }
    
    try {
      setLoadingText(`Checking video status (attempt ${retryCount + 1}/20)...`);
      const res = await fetch(`/api/video/${videoId}/status`, { credentials: "include" });
      
      if (!res.ok) {
        throw new Error(`API returned ${res.status}`);
      }
      
      const data = await res.json();
      console.log("Video status received:", data);
      
      // Utiliser l'URL recommandée par le backend
      if (data.urlToUse) {
        console.log(`✅ Using recommended URL: ${data.urlToUse}`);
        setVideoUrl(data.urlToUse);
        setVideoType(data.fileFormat === "mov" ? "video/quicktime" : "video/mp4");
        setBrandInfo({ id: data.brandId, name: data.brandName });
      }
      
      // Traiter le statut renvoyé par l'API
      switch (data.status) {
        case "published":
          console.log("✅ Video published to external platform");
          setProcessingStatus("completed");
          setLoading(false);
          
          // Si nous avons une URL externe, l'afficher dans la section de partage
          if (data.externalUrl) {
            setExternalUrl(data.externalUrl);
            setShareUrl(data.externalUrl);
          }
          break;
          
        case "publishing":
          console.log("🔄 Video is being published to external platform");
          setProcessingStatus("publishing");
          setLoading(false);
          
          // Continuer à vérifier le statut
          const publishingDelay = 3000;
          setTimeout(checkVideoStatus, publishingDelay);
          break;
          
        case "ready":
          console.log("✅ Video processed and ready for publishing");
          setProcessingStatus("completed");
          setLoading(false);
          break;
          
        case "processing":
          // Vidéo encore en traitement
          setProcessingStatus("processing");
          
          // Augmenter le délai entre les tentatives au fur et à mesure
          const delay = Math.min(3000 + (retryCount * 500), 10000);
          console.log(`🔄 Video still processing, retry ${retryCount + 1}/20 in ${delay/1000}s...`);
          
          if (retryCount < 20) {
            setRetryCount(prev => prev + 1);
            setTimeout(checkVideoStatus, delay);
          } else {
            // Timeout après 20 tentatives
            console.log("⏰ Processing timeout, using original video");
            setProcessingStatus("failed");
            
            toast({
              title: "Processing Timeout",
              description: "The video processing took too long. Showing the original video.",
              variant: "default",
            });
          }
          break;
          
        case "failed":
          console.log("⚠️ Video processing failed, using original video");
          setVideoUrl(data.url);
          setVideoType(detectVideoType(data.url));
          setBrandInfo({ id: data.brandId, name: data.brandName });
          setProcessingStatus("failed");
          setLoading(false);
          
          toast({
            title: "Processing Failed",
            description: "The video could not be processed with overlay. Showing the original video instead.",
            variant: "default",
          });
          break;
          
        default:
          // Cas non prévu, utiliser la vidéo originale
          console.log("⚠️ Unknown status, using original video");
          setVideoUrl(data.url);
          setVideoType(detectVideoType(data.url));
          setBrandInfo({ id: data.brandId, name: data.brandName });
          setProcessingStatus("failed");
          setLoading(false);
      }
    } catch (error) {
      console.error("Error checking video status:", error);
      
      // En cas d'erreur, on réessaie quelques fois puis on abandonne
      if (retryCount < 5) {
        setRetryCount(prev => prev + 1);
        setTimeout(checkVideoStatus, 3000);
      } else {
        setProcessingStatus("failed");
        setLoading(false);
        
        toast({
          title: "Error",
          description: "Failed to check video status. Please try again later.",
          variant: "destructive",
        });
      }
    }
  };

  // Démarrer la vérification au chargement de la page
  useEffect(() => {
    checkVideoStatus();
  }, []);

  // Fonction pour forcer un rafraîchissement manuel
  const handleRefresh = () => {
    if (processingStatus === "completed") return;
    
    setLoadingText("Refreshing video status...");
    checkVideoStatus();
  };

  const downloadVideo = () => {
    const a = document.createElement("a");
    a.href = videoUrl;
    a.download = videoUrl.toLowerCase().endsWith('.mov') ? "final-video.mov" : "final-video.mp4";
    a.click();
  };
  
  const handleCopyUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    toast({
      title: "Copied!",
      description: "YouTube link copied to clipboard",
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 py-10 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <div className="text-white">{loadingText}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-3xl md:text-4xl font-bold text-white text-center mb-10">
          Your Final Video is Ready! 🎉
        </h1>
        
        <div className="grid md:grid-cols-2 gap-8">
          {/* Left Column - Video & Download */}
          <div className="mb-8 md:mb-0">
            {/* Video container with fixed aspect ratio */}
            <div className="rounded-lg overflow-hidden bg-black border border-gray-800 mb-4">
              <div style={{
                position: 'relative',
                paddingBottom: '56.25%',
                height: 0,
                overflow: 'hidden'
              }}>
                <video
                  className="absolute top-0 left-0 w-full h-full object-contain"
                  controls
                  autoPlay
                  onError={(e) => {
                    console.error("Video error:", e);
                    // Try to get more details about the error
                    const videoElement = e.currentTarget;
                    console.error("Video element error:", videoElement.error);
                    console.error("Video URL:", videoUrl);
                    console.error("Video type:", videoType);
                    
                    // Essayer de déterminer la cause de l'erreur
                    let errorMessage = "There was an error loading the video.";
                    
                    if (videoElement.error) {
                      switch (videoElement.error.code) {
                        case MediaError.MEDIA_ERR_ABORTED:
                          errorMessage = "The video playback was aborted.";
                          break;
                        case MediaError.MEDIA_ERR_NETWORK:
                          errorMessage = "A network error occurred while loading the video.";
                          break;
                        case MediaError.MEDIA_ERR_DECODE:
                          errorMessage = "The video format is not supported by your browser.";
                          break;
                        case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
                          errorMessage = "The video format or MIME type is not supported.";
                          break;
                      }
                    }
                    
                    // Si c'est une URL S3, ajouter des informations spécifiques
                    if (videoUrl.includes('s3.amazonaws.com')) {
                      errorMessage += " This might be due to CORS restrictions on the S3 bucket.";
                    }
                    
                    // Show a toast notification with detailed error
                    toast({
                      title: "Video Error",
                      description: `${errorMessage} (${videoType})`,
                      variant: "destructive",
                    });
                  }}
                  onLoadedData={() => {
                    console.log("✅ Video loaded successfully:", videoUrl);
                  }}
                >
                  <source src={videoUrl} type={videoType} />
                  Your browser does not support the video tag.
                </video>
              </div>
            </div>
            
            {/* Processing status and refresh button */}
            {processingStatus === "processing" && (
              <div className="mb-4 p-3 bg-blue-900/30 border border-blue-700 rounded-lg flex items-center justify-between">
                <div className="text-sm text-blue-400">
                  <span className="mr-2">🔄</span>
                  Video processing in progress...
                </div>
                <Button
                  onClick={handleRefresh}
                  variant="outline"
                  size="sm"
                  className="border-blue-600 hover:bg-blue-900/50"
                >
                  <RefreshCw size={16} className="mr-1" />
                  Refresh
                </Button>
              </div>
            )}
            
            {/* Download button */}
            <Button
              onClick={downloadVideo}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 flex items-center justify-center gap-2"
            >
              <Download size={20} />
              Download Video {videoUrl.toLowerCase().endsWith('.mov') ? '(MOV)' : '(MP4)'}
            </Button>
          </div>
          
          {/* Right Column - Instructions & Social Upload */}
          <div>
            <div className="bg-gray-900 p-6 rounded-xl mb-6">
              <h2 className="text-xl font-bold text-white mb-4">Next Steps:</h2>
              
              <ol className="space-y-4 text-white">
                <li className="flex items-start">
                  <span className="bg-blue-500/20 text-blue-400 rounded-full w-8 h-8 flex items-center justify-center mr-3 font-bold">1</span>
                  <div>
                    <h3 className="font-medium">Download your video</h3>
                    <p className="text-gray-400 text-sm">Save the processed video with your overlay</p>
                  </div>
                </li>
                
                <li className="flex items-start">
                  <span className="bg-blue-500/20 text-blue-400 rounded-full w-8 h-8 flex items-center justify-center mr-3 font-bold">2</span>
                  <div>
                    <h3 className="font-medium">Publish directly to YouTube</h3>
                    <p className="text-gray-400 text-sm">Use the form below to upload to your YouTube account</p>
                  </div>
                </li>
              </ol>
            </div>
            
            {/* YouTube Publish Form */}
            <PublishForm 
              videoPath={videoUrl}
              videoId={parseInt(new URLSearchParams(window.location.search).get("videoId") || "0")}
              brandId={brandInfo.id}
              brandName={brandInfo.name}
              onYoutubeSuccess={setExternalUrl}
            />
            
            {/* Instagram Publish Form */}
            <div className="mt-6">
              <InstagramPublish
                videoId={parseInt(new URLSearchParams(window.location.search).get("videoId") || "0")}
                videoUrl={videoUrl}
                brandName={brandInfo.name || ""}
              />
            </div>
              
            <div className="mt-6 text-center">
              {externalUrl && (
                <div className="mb-4 p-4 border border-green-700 rounded-lg bg-green-900/30 text-left">
                  <h3 className="font-medium mb-2 text-white flex items-center">
                    <Check className="h-5 w-5 mr-2 text-green-400" />
                    Your YouTube video is live!
                  </h3>
                  <div className="flex items-center gap-2 mb-3">
                    <Input 
                      value={externalUrl} 
                      readOnly 
                      className="flex-1 bg-gray-700 border-gray-600 text-white"
                    />
                    <Button 
                      type="button" 
                      variant="outline" 
                      size="icon" 
                      onClick={() => handleCopyUrl(externalUrl)}
                      className="h-10 w-10 border-gray-600 hover:bg-gray-700"
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                    <a 
                      href={externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-10 w-10 flex items-center justify-center border border-gray-600 rounded-md hover:bg-gray-700"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </div>
                  <p className="text-sm text-green-400">
                    Your video has been successfully uploaded to YouTube. You can view your video using the link above.
                  </p>
                </div>
              )}
              
              <Button
                onClick={() => navigate("/earnings")}
                className="bg-gray-800 hover:bg-gray-700 text-white px-6 py-2"
              >
                Go to Earnings Dashboard
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
