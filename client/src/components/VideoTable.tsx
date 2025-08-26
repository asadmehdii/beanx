import { Video } from "@/lib/types";
import { SiTiktok, SiYoutube, SiInstagram } from "react-icons/si";
import { FaTwitter, FaPlay } from "react-icons/fa";
import { ExternalLink, Info, ChevronDown } from "lucide-react";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

interface VideoTableProps {
  videos: Video[];
}

export default function VideoTable({ videos }: VideoTableProps) {
  const [isMobile, setIsMobile] = useState(false);
  const [visibleCount, setVisibleCount] = useState(5);
  
  // Visible videos based on pagination
  const visibleVideos = videos.slice(0, visibleCount);
  
  // Function to load more videos
  const loadMoreVideos = () => {
    setVisibleCount(prevCount => prevCount + 5);
  };

  // Check viewport width on mount and resize
  useEffect(() => {
    const checkViewport = () => {
      setIsMobile(window.innerWidth < 1024);
    };
    
    // Initial check
    checkViewport();
    
    // Add event listener
    window.addEventListener('resize', checkViewport);
    
    // Cleanup
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  const formatViews = (views: number) => {
    if (views >= 1000000) {
      return `${(views / 1000000).toFixed(1)}M`;
    }
    if (views >= 1000) {
      return `${(views / 1000).toFixed(1)}K`;
    }
    return `${views}`;
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  };

  const truncateText = (text: string, maxLength: number) => {
    if (text.length <= maxLength) return text;
    return `${text.substring(0, maxLength)}...`;
  };

  // Function to get platform icon based on platform name
  const getPlatformIcon = (platform: string) => {
    switch (platform.toLowerCase()) {
      case 'tiktok':
        return <SiTiktok className="text-white" size={14} />;
      case 'youtube':
        return <SiYoutube className="text-red-500" size={14} />;
      case 'twitter':
        return <FaTwitter className="text-cyan-400" size={14} />;
      case 'instagram':
        return <SiInstagram className="text-pink-400" size={14} />;
      default:
        return <SiTiktok className="text-white" size={14} />;
    }
  };

  // Function for brand logo fallback
  const BrandLogo = ({ src, alt, className }: { src: string, alt: string, className: string }) => {
    const [hasError, setHasError] = useState(false);
    
    // Si l'image est déjà une URL externe, l'utiliser directement
    if (src.startsWith('http')) {
      return (
        <img 
          src={src} 
          alt={alt} 
          className={className}
          onError={() => setHasError(true)}
        />
      );
    }
    
    // Pour les images locales qui ne se chargent pas
    if (hasError) {
      // Essayer d'utiliser une image générique de Flaticon basée sur la première lettre
      const letter = alt.charAt(0).toLowerCase();
      const fallbackUrl = `https://cdn-icons-png.flaticon.com/512/1933/1933${letter.charCodeAt(0) - 97 + 1}9.png`;
      
      return (
        <img 
          src={fallbackUrl}
          alt={alt} 
          className={className}
          onError={() => {
            // Si même l'image générique échoue, afficher l'initiale
            setHasError(true);
          }}
        />
      );
    }
    
    // Si c'est L'Oréal, utiliser directement l'URL externe
    if (alt === "L'Oréal" || alt.includes("Oréal")) {
      return (
        <img 
          src="https://upload.wikimedia.org/wikipedia/commons/thumb/9/9d/L%27Or%C3%A9al_logo.svg/1200px-L%27Or%C3%A9al_logo.svg.png" 
          alt={alt} 
          className={className}
          onError={() => setHasError(true)}
        />
      );
    }
    
    // Pour les autres marques, essayer l'image locale
    return (
      <img 
        src={src} 
        alt={alt} 
        className={className}
        onError={() => setHasError(true)}
      />
    );
  };

  // Function to get platform color for badge
  const getPlatformColorClass = (platform: string) => {
    switch (platform.toLowerCase()) {
      case 'tiktok':
        return 'bg-gray-900 border border-gray-700 text-white';
      case 'youtube':
        return 'bg-red-950 border border-red-800 text-red-300';
      case 'twitter':
        return 'bg-blue-950 border border-blue-800 text-blue-300';
      case 'instagram':
        return 'bg-pink-950 border border-pink-800 text-pink-300';
      default:
        return 'bg-gray-900 border border-gray-700 text-white';
    }
  };

  // Function to get status color
  const getStatusColorClass = (status: string) => {
    switch (status) {
      case 'Active':
        return 'bg-green-950 border-green-800 text-green-400';
      case 'Processing':
        return 'bg-blue-950 border-blue-800 text-blue-400';
      case 'Inactive':
        return 'bg-gray-900 border-gray-700 text-gray-400';
      default:
        return 'bg-gray-900 border-gray-700 text-gray-400';
    }
  };

  // Extract domain from URL
  const extractDomain = (url: string) => {
    try {
      const domain = new URL(url).hostname.replace('www.', '');
      return domain;
    } catch (e) {
      return url;
    }
  };

  // Function to extract YouTube video ID from URL
  const extractYoutubeVideoId = (url: string): string | null => {
    const regExp = /^.*((youtu.be\/)|(v\/)|(\/u\/\w\/)|(embed\/)|(watch\?))\??v?=?([^#&?]*).*/;
    const match = url.match(regExp);
    return (match && match[7].length === 11) ? match[7] : null;
  };

  // Function to get video thumbnail URL
  const getVideoThumbnail = (video: Video): string => {
    // If we already have a thumbnail URL, use it
    if (video.thumbnailUrl && video.thumbnailUrl !== '') {
      return video.thumbnailUrl;
    }
    
    // For YouTube videos, generate thumbnail URL from video ID
    if (video.postUrl.includes('youtube') || video.postUrl.includes('youtu.be')) {
      const videoId = extractYoutubeVideoId(video.postUrl);
      if (videoId) {
        return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
      }
    }
    
    // For TikTok videos, we don't have a direct way to get thumbnails without API
    // Return a placeholder or the existing thumbnailUrl
    return video.thumbnailUrl || '';
  };

  // Mobile card view for small screens
  if (isMobile) {
    return (
      <div className="grid gap-4 p-4">
        {videos.length === 0 ? (
          <div className="text-center py-8 text-gray-400">
            No videos published yet. Upload and publish your first video to see it here.
          </div>
        ) : (
          <>
            {visibleVideos.map((video) => {
              // Determine platform from postUrl
              const platform = video.postUrl.includes('youtube') ? 'youtube' : 
                              video.postUrl.includes('twitter') ? 'twitter' :
                              video.postUrl.includes('instagram') ? 'instagram' : 'tiktok';
              
              // Get thumbnail URL
              const thumbnailUrl = getVideoThumbnail(video);
              
              // ID for display
              const shortId = video.postId.substring(0, 8);
              
              return (
                <div 
                  key={video.id} 
                  className="bg-gray-900/60 rounded-2xl border border-gray-800 p-4 shadow-md hover:border-gray-700 transition-[opacity,transform,box-shadow]"
                >
                  <div className="flex mb-3">
                    <div className="h-14 w-24 bg-gray-800 rounded mr-3 flex-shrink-0 border border-gray-700 overflow-hidden relative">
                      {thumbnailUrl ? (
                        <img 
                          src={thumbnailUrl} 
                          alt={`Thumbnail for ${video.title}`}
                          className="h-full w-full object-cover rounded"
                          loading="lazy"
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center bg-gray-800">
                          <FaPlay className="text-gray-400 opacity-50" size={20} />
                        </div>
                      )}
                      <div className="absolute bottom-0 right-0 bg-black/60 rounded-tl px-1">
                        {getPlatformIcon(platform)}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm font-medium text-gray-200 mb-1">
                        {truncateText(video.title, 30)}
                      </div>
                      <div className="flex items-center mb-1">
                        <span className={`px-2 py-0.5 inline-flex text-xs leading-5 rounded-full ${getPlatformColorClass(platform)} mr-2`}>
                          <span className="flex items-center">
                            {getPlatformIcon(platform)}
                            <span className="ml-1 capitalize">{platform}</span>
                          </span>
                        </span>
                        <span className={`px-2 py-0.5 text-xs rounded-full border ${getStatusColorClass(video.status)}`}>
                          {video.status}
                        </span>
                      </div>
                      <div className="text-xs text-gray-400">
                        ID: <span className="font-mono">{shortId}...</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2 text-xs text-gray-400 mb-3">
                    <div>
                      <div className="font-medium text-gray-300 mb-0.5">Brand</div>
                      <div className="flex items-center">
                        <BrandLogo 
                          src={video.brand.logoUrl} 
                          alt={video.brand.name} 
                          className="mr-1.5 h-4 w-4 object-contain" 
                        />
                        <span>{video.brand.name}</span>
                      </div>
                    </div>
                    <div>
                      <div className="font-medium text-gray-300 mb-0.5">Published</div>
                      <div>{formatDate(video.publishedAt)}</div>
                    </div>
                    <div>
                      <div className="font-medium text-gray-300 mb-0.5">Views</div>
                      <div>{formatViews(video.views)}</div>
                    </div>
                    <div>
                      <div className="font-medium text-gray-300 mb-0.5">Earnings</div>
                      <div className="font-medium text-green-400">${video.earnings.toFixed(2)}</div>
                    </div>
                  </div>
                  
                  <a 
                    href={video.postUrl} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="bg-gray-800 hover:bg-gray-700 text-gray-200 py-2 px-3 rounded flex justify-center items-center text-sm transition-colors w-full"
                  >
                    <ExternalLink size={14} className="mr-2" />
                    <span>View on {extractDomain(video.postUrl)}</span>
                  </a>
                </div>
              );
            })}
            
            {/* Pagination button for mobile */}
            {visibleCount < videos.length && (
              <div className="mt-4 flex justify-center">
                <Button
                  onClick={loadMoreVideos}
                  variant="outline"
                  className="bg-gray-800 hover:bg-gray-700 text-gray-200 border-gray-700 flex items-center gap-2"
                >
                  View More <ChevronDown size={16} />
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // Desktop table view for larger screens
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-800">
        <thead className="bg-gray-900">
          <tr>
            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
              Video
            </th>
            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
              Platform
            </th>
            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
              Brand
            </th>
            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
              Date Published
            </th>
            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
              Views
            </th>
            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
              Total Views
            </th>
            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
              Views Already Paid
            </th>
            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
              Earnings
            </th>
            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
              Status
            </th>
            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
              Link
            </th>
          </tr>
        </thead>
        <tbody className="bg-gray-950 divide-y divide-gray-800">
          {videos.length === 0 ? (
            <tr>
              <td colSpan={10} className="px-6 py-10 text-center text-gray-400">
                No videos published yet. Upload and publish your first video to see it here.
              </td>
            </tr>
          ) : (
            visibleVideos.map((video) => {
              // Determine platform from postUrl
              const platform = video.postUrl.includes('youtube') ? 'youtube' : 
                               video.postUrl.includes('twitter') ? 'twitter' :
                               video.postUrl.includes('instagram') ? 'instagram' : 'tiktok';
              
              // Get thumbnail URL
              const thumbnailUrl = getVideoThumbnail(video);
              
              // ID for display
              const shortId = video.postId.substring(0, 8);
              
              return (
                <tr key={video.id} className="hover:bg-gray-900/40 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="h-12 w-12 bg-gray-800 rounded-lg mr-3 flex-shrink-0 border border-gray-700 overflow-hidden relative">
                        {thumbnailUrl ? (
                          <img 
                            src={thumbnailUrl} 
                            alt={`Thumbnail for ${video.title}`}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center bg-gray-800">
                            <FaPlay className="text-gray-400 opacity-50" size={20} />
                          </div>
                        )}
                        <div className="absolute bottom-0 right-0 bg-black/60 rounded-tl px-1">
                          {getPlatformIcon(platform)}
                        </div>
                      </div>
                      <div>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div className="text-sm font-medium text-gray-200 max-w-[180px] truncate cursor-help">
                              {truncateText(video.title, 25)}
                            </div>
                          </TooltipTrigger>
                          <TooltipContent>
                            {video.title}
                          </TooltipContent>
                        </Tooltip>
                        <div className="text-xs text-gray-400 flex items-center gap-1">
                          <span>ID:</span>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="font-mono cursor-help">{shortId}...</span>
                            </TooltipTrigger>
                            <TooltipContent>
                              {video.postId}
                            </TooltipContent>
                          </Tooltip>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center space-x-1">
                      <span className={`px-2 py-1 inline-flex text-xs leading-5 rounded-full ${getPlatformColorClass(platform)}`}>
                        <span className="flex items-center">
                          {getPlatformIcon(platform)}
                          <span className="ml-1 capitalize">{platform}</span>
                        </span>
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-200">
                    <div className="flex items-center">
                      <BrandLogo 
                        src={video.brand.logoUrl} 
                        alt={video.brand.name} 
                        className="mr-2 h-5 w-5 object-contain" 
                      />
                      <span>{video.brand.name}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-400">
                    {formatDate(video.publishedAt)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-400">
                    {formatViews(video.views)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-400">
                    {formatViews((video.viewsTotal ?? (video.views + (video.viewsAlreadyPaid ?? 0))))}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-400">
                    {formatViews(video.viewsAlreadyPaid ?? 0)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    <span className="font-medium text-green-400">${video.earnings.toFixed(2)}</span>
                    {video.brand.bonus && (
                      <span className="text-xs text-green-500 block">+{video.brand.bonus.split('+')[1]}</span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {video.status === 'Rejected' ? (
                      <span className={`px-2 py-1 text-xs rounded-full border bg-red-950 border-red-800 text-red-400`}>
                        Rejected — Views not eligible
                      </span>
                    ) : (
                      <span className={`px-2 py-1 text-xs rounded-full border ${getStatusColorClass(video.status)}`}>
                        {video.status}
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <a 
                          href={video.postUrl} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          className="text-cyan-400 hover:text-cyan-300 flex items-center transition-colors"
                        >
                          <ExternalLink size={14} className="mr-1" />
                          <span>View</span>
                        </a>
                      </TooltipTrigger>
                      <TooltipContent>
                        {extractDomain(video.postUrl)}
                      </TooltipContent>
                    </Tooltip>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
      
      {/* Pagination button for desktop */}
      {visibleCount < videos.length && (
        <div className="mt-4 py-4 flex justify-center border-t border-gray-800">
          <Button
            onClick={loadMoreVideos}
            variant="outline"
            className="bg-gray-800 hover:bg-gray-700 text-gray-200 border-gray-700 flex items-center gap-2 px-6"
          >
            View More <ChevronDown size={16} />
          </Button>
        </div>
      )}
    </div>
  );
}
