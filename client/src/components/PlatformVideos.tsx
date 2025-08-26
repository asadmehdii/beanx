import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UserVideo } from "@/lib/types";
import { ExternalLink } from "lucide-react";
import { FaTiktok, FaYoutube, FaInstagram } from "react-icons/fa";

interface PlatformVideosProps {
  videos: UserVideo[];
}

export default function PlatformVideos({ videos }: PlatformVideosProps) {
  if (videos.length === 0) {
    return (
      <div className="text-center p-6">
        <p className="text-gray-400">No videos added yet. Add videos from your social platforms to see them here.</p>
      </div>
    );
  }

  // Regrouper les vidéos par plateforme
  const groupedVideos = videos.reduce((acc, video) => {
    const platform = video.platform;
    if (!acc[platform]) {
      acc[platform] = [];
    }
    acc[platform].push(video);
    return acc;
  }, {} as Record<string, UserVideo[]>);

  const platforms = Object.keys(groupedVideos);

  // Fonctions pour obtenir le style en fonction de la plateforme
  const getPlatformColor = (platform: string) => {
    switch (platform) {
      case 'TikTok': return 'bg-pink-500/10 text-pink-400 border-pink-500/30';
      case 'YouTube': return 'bg-red-500/10 text-red-400 border-red-500/30';
      case 'Instagram': return 'bg-purple-500/10 text-purple-400 border-purple-500/30';
      default: return 'bg-blue-500/10 text-blue-400 border-blue-500/30';
    }
  };

  const getPlatformIcon = (platform: string) => {
    switch (platform) {
      case 'TikTok': return <FaTiktok className="h-4 w-4" />;
      case 'YouTube': return <FaYoutube className="h-4 w-4" />;
      case 'Instagram': return <FaInstagram className="h-4 w-4" />;
      default: return null;
    }
  };

  const getPlatformTabColor = (platform: string) => {
    switch (platform) {
      case 'TikTok': return 'border-pink-500/30 hover:bg-pink-500/5 data-[state=active]:bg-pink-500/10';
      case 'YouTube': return 'border-red-500/30 hover:bg-red-500/5 data-[state=active]:bg-red-500/10';
      case 'Instagram': return 'border-purple-500/30 hover:bg-purple-500/5 data-[state=active]:bg-purple-500/10';
      default: return 'border-blue-500/30 hover:bg-blue-500/5 data-[state=active]:bg-blue-500/10';
    }
  };

  const formatUrlForDisplay = (url: string) => {
    try {
      const urlObj = new URL(url);
      // Limiter la longueur et ajouter ... si trop long
      const displayUrl = `${urlObj.hostname}${urlObj.pathname.substring(0, 20)}${urlObj.pathname.length > 20 ? '...' : ''}`;
      return displayUrl;
    } catch (e) {
      // Fallback si l'URL n'est pas valide
      return url.length > 30 ? url.substring(0, 30) + '...' : url;
    }
  };

  return (
    <div className="w-full">
      <Tabs defaultValue={platforms[0]} className="w-full">
        <TabsList className="flex border-b border-gray-800 mb-6 w-full overflow-x-auto">
          {platforms.map(platform => (
            <TabsTrigger 
              key={platform} 
              value={platform}
              className={`flex items-center gap-2 px-4 py-2 border-b-2 border-transparent ${getPlatformTabColor(platform)}`}
            >
              {getPlatformIcon(platform)}
              <span>{platform}</span>
              <span className="bg-gray-800 px-2 py-0.5 rounded-full text-xs ml-1">
                {groupedVideos[platform].length}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>

        {platforms.map(platform => (
          <TabsContent key={platform} value={platform} className="mt-0">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {groupedVideos[platform].map((video: UserVideo) => (
                <div 
                  key={video.id} 
                  className="bg-gray-800/40 rounded-2xl p-4 border border-gray-700 hover:border-gray-600 transition-[opacity,transform,box-shadow]"
                >
                  <div className="flex items-center gap-2 mb-3">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${getPlatformColor(platform)}`}>
                      {getPlatformIcon(platform)}
                      <span>{platform}</span>
                    </span>
                    <span className="text-xs text-gray-400">
                      Added {video.addedAt.toLocaleDateString()}
                    </span>
                  </div>
                  
                  <div className="text-sm text-gray-300 break-words mb-3">
                    {formatUrlForDisplay(video.url)}
                  </div>
                  
                  <a 
                    href={video.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-2 py-2 px-3 rounded-md bg-gray-700 hover:bg-gray-600 transition-colors text-sm font-medium text-white"
                  >
                    <ExternalLink size={14} />
                    <span>View on {platform}</span>
                  </a>
                </div>
              ))}
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
} 