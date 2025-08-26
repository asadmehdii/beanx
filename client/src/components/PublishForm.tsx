import React, { useState, useEffect } from 'react';
import { useToast } from '../hooks/use-toast';
import { useVideos } from '@/context/VideosContext';
import { useAuth } from '@/hooks/use-auth';
import { Progress } from './ui/progress';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Loader2, Check, Copy, LockIcon, AlertTriangle, ExternalLink } from 'lucide-react';

// Declare global gapi variable
declare global {
  interface Window {
    gapi: any;
  }
}

// Sponsorship disclosure text that must be included in all descriptions
const SPONSORSHIP_DISCLOSURE = "Sponsored by L'Oréal";

type PublishFormProps = {
  videoPath: string;
  videoId?: number;
  brandId?: number;
  brandName?: string;
  thumbnailUrl?: string;
  onSuccess?: () => void;
  onYoutubeSuccess?: (url: string) => void;
};

export default function PublishForm({ videoPath, videoId, brandId, brandName, onSuccess, onYoutubeSuccess }: PublishFormProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState("");
  const [privacyStatus, setPrivacyStatus] = useState("public"); // Changed default to public
  
  // YouTube specific states
  const [isSubmittingYoutube, setIsSubmittingYoutube] = useState(false);
  const [youtubeError, setYoutubeError] = useState<string | null>(null);
  const [youtubeErrorCode, setYoutubeErrorCode] = useState<string | null>(null);
  const [youtubeUploadProgress, setYoutubeUploadProgress] = useState(0);
  const [youtubeUrl, setYoutubeUrl] = useState<string | null>(null);
  const [youtubeUploadSuccess, setYoutubeUploadSuccess] = useState(false);
  
  // TikTok specific states
  const [isSubmittingTikTok, setIsSubmittingTikTok] = useState(false);
  const [tiktokError, setTiktokError] = useState<string | null>(null);
  const [tiktokUploadProgress, setTiktokUploadProgress] = useState(0);
  const [tiktokUrl, setTiktokUrl] = useState<string | null>(null);
  const [tiktokUploadSuccess, setTiktokUploadSuccess] = useState(false);
  
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();
  const { addVideo } = useVideos();
  const { user } = useAuth();

  // Handle YouTube upload
  const handleYoutubeUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setYoutubeError(null);
    setYoutubeErrorCode(null);
    setIsSubmittingYoutube(true);
    setYoutubeUploadProgress(0);
    setYoutubeUploadSuccess(false);

    try {
      // Convert comma-separated tags to array
      const tagsArray = tags
        ? tags.split(',').map(tag => tag.trim()).filter(Boolean)
        : [];

      // Simulate upload progress
      const progressInterval = setInterval(() => {
        setYoutubeUploadProgress(prev => {
          if (prev >= 95) {
            clearInterval(progressInterval);
            return 95;
          }
          return prev + 5;
        });
      }, 500);

      // Préparer les données pour l'upload
      const uploadData: any = {
        title,
        description, // The backend will add the sponsorship disclosure
        tags: tagsArray,
        privacyStatus,
      };

      // Si nous avons un ID de vidéo, l'utiliser à la place du chemin
      if (videoId) {
        uploadData.videoId = videoId;
      } else {
        uploadData.videoPath = videoPath;
      }

      // Call the YouTube upload API
      const response = await fetch('/api/youtube/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(uploadData),
      });

      clearInterval(progressInterval);
      setYoutubeUploadProgress(100);

      const data = await response.json();

      if (!response.ok) {
        // Store the error code if available
        if (data.errorCode) {
          setYoutubeErrorCode(data.errorCode);
        }
        throw new Error(data.message || 'Failed to upload to YouTube');
      }

      // Set the YouTube URL from the response
      if (data.videoUrl) {
        setYoutubeUrl(data.videoUrl);
        setYoutubeUploadSuccess(true);
        
        // Add the video to our context
        addVideo({
          id: Date.now(), // Temporary ID
          userId: user?.id || 0,
          title,
          description,
          url: data.videoUrl,
          thumbnailUrl: data.thumbnailUrl || '',
          publishedAt: new Date().toISOString(),
          postId: data.videoId || '',
          postUrl: data.videoUrl,
          views: 0,
          earnings: 0,
          status: 'Active',
          brand: {
            id: brandId || 0,
            name: brandName || 'Unknown Brand',
            logoUrl: '',
            payoutPerMillion: 0
          }
        });
      }

      toast({
        title: "Upload successful!",
        description: "Your video has been published to YouTube.",
      });

      if (onSuccess) {
        onSuccess();
      }
      
      if (onYoutubeSuccess && data.videoUrl) {
        onYoutubeSuccess(data.videoUrl);
      }
    } catch (err) {
      console.error("Error uploading to YouTube:", err);
      setYoutubeError(err instanceof Error ? err.message : 'An unexpected error occurred');
      
      toast({
        title: "YouTube Upload Failed",
        description: err instanceof Error ? err.message : "Failed to upload to YouTube",
        variant: "destructive",
      });
    } finally {
      setIsSubmittingYoutube(false);
    }
  };

  // Handle TikTok upload
  const handleTikTokUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setTiktokError(null);
    setIsSubmittingTikTok(true);
    setTiktokUploadProgress(0);
    setTiktokUploadSuccess(false);

    try {
      // Convert comma-separated tags to array
      const tagsArray = tags
        ? tags.split(',').map(tag => tag.trim()).filter(Boolean)
        : [];

      // Simulate upload progress
      const progressInterval = setInterval(() => {
        setTiktokUploadProgress(prev => {
          if (prev >= 95) {
            clearInterval(progressInterval);
            return 95;
          }
          return prev + 5;
        });
      }, 500);

      // Préparer les données pour l'upload
      const uploadData: any = {
        title,
        description, // The backend will add the sponsorship disclosure
        tags: tagsArray,
        privacyStatus,
      };

      // Si nous avons un ID de vidéo, l'utiliser à la place du chemin
      if (videoId) {
        uploadData.videoId = videoId;
      } else {
        uploadData.videoPath = videoPath;
      }

      // Call the TikTok upload API
      const response = await fetch('/api/tiktok/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(uploadData),
      });

      clearInterval(progressInterval);
      setTiktokUploadProgress(100);

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to upload to TikTok');
      }

      // Set the TikTok URL from the response
      if (data.videoUrl) {
        setTiktokUrl(data.videoUrl);
        setTiktokUploadSuccess(true);
        
        // Add the video to our context
        addVideo({
          id: Date.now(), // Temporary ID
          userId: user?.id || 0,
          title,
          description,
          url: data.videoUrl,
          thumbnailUrl: data.thumbnailUrl || '',
          publishedAt: new Date().toISOString(),
          postId: data.videoId || '',
          postUrl: data.videoUrl,
          views: 0,
          earnings: 0,
          status: 'Active',
          brand: {
            id: brandId || 0,
            name: brandName || 'Unknown Brand',
            logoUrl: '',
            payoutPerMillion: 0
          }
        });
      }

      toast({
        title: "Upload successful!",
        description: "Your video has been published to TikTok.",
      });

      if (onSuccess) {
        onSuccess();
      }
    } catch (err) {
      console.error("Error uploading to TikTok:", err);
      setTiktokError(err instanceof Error ? err.message : 'An unexpected error occurred');
      
      toast({
        title: "TikTok Upload Failed",
        description: err instanceof Error ? err.message : "Failed to upload to TikTok",
        variant: "destructive",
      });
    } finally {
      setIsSubmittingTikTok(false);
    }
  };

  const handleCopyUrl = (url: string, platform: string) => {
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    
    toast({
      title: "Copied!",
      description: `${platform} link copied to clipboard`,
    });
  };

  // Helper function to render appropriate YouTube error message with guidance
  const renderYoutubeErrorMessage = () => {
    if (!youtubeError) return null;
    
    // If we have a specific error code, provide more targeted guidance
    switch (youtubeErrorCode) {
      case 'UPLOAD_LIMIT_EXCEEDED':
        return (
          <div className="p-4 bg-red-900/30 border border-red-800 rounded-lg text-red-300 text-sm space-y-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              <span className="font-medium">YouTube Upload Limit Reached</span>
            </div>
            <p>{youtubeError}</p>
            <div className="mt-2 space-y-1">
              <p className="font-medium">Suggested solutions:</p>
              <ul className="list-disc list-inside pl-2">
                <li>Wait until tomorrow when your upload limit resets</li>
                <li>Connect a different YouTube account with available uploads</li>
                <li>Download the video and upload it manually to YouTube</li>
              </ul>
            </div>
          </div>
        );
        
      case 'QUOTA_EXCEEDED':
        return (
          <div className="p-4 bg-orange-900/30 border border-orange-800 rounded-lg text-orange-300 text-sm space-y-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              <span className="font-medium">YouTube API Quota Exceeded</span>
            </div>
            <p>{youtubeError}</p>
            <p className="mt-2">This is a temporary issue affecting all users. Please try again in a few hours.</p>
          </div>
        );
        
      default:
        // Default error message for other errors
        return (
          <div className="p-3 bg-red-900/30 border border-red-800 rounded-lg text-red-300 text-sm">
            ❌ {youtubeError}
          </div>
        );
    }
  };

  // Helper function to render TikTok error message
  const renderTikTokErrorMessage = () => {
    if (!tiktokError) return null;
    
    return (
      <div className="p-3 bg-red-900/30 border border-red-800 rounded-lg text-red-300 text-sm">
        ❌ {tiktokError}
      </div>
    );
  };

  return (
    <div className="bg-gray-900 p-6 rounded-xl mb-6">
      <h2 className="text-xl font-bold text-white mb-4">Publish Your Video</h2>
      
      {/* Always show the form to allow publishing to multiple platforms */}
      <form className="space-y-4">
        <div>
          <label htmlFor="title" className="block text-sm font-medium text-gray-300 mb-1">
            Title <span className="text-red-500">*</span>
          </label>
          <input
            id="title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm"
            placeholder="Enter video title"
            required
          />
        </div>
        
        {/* Sponsorship Disclosure - Read Only Section */}
        <div>
          <label className="flex items-center text-sm font-medium text-gray-300 mb-1">
            <LockIcon className="h-3 w-3 mr-1" /> Required Disclosure
          </label>
          <div className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm opacity-90">
            {SPONSORSHIP_DISCLOSURE}
          </div>
          <p className="text-xs text-gray-400 mt-1 flex items-center">
            <LockIcon className="h-3 w-3 mr-1" /> This disclosure will automatically appear at the beginning of your description
          </p>
        </div>
        
        <div>
          <label htmlFor="description" className="block text-sm font-medium text-gray-300 mb-1">
            Description <span className="text-red-500">*</span>
          </label>
          <textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm"
            placeholder="Enter video description"
            rows={4}
            required
          />
          <p className="text-xs text-gray-400 mt-1">
            Your description will appear after the required sponsorship disclosure
          </p>
        </div>
        
        <div>
          <label htmlFor="tags" className="block text-sm font-medium text-gray-300 mb-1">
            Tags (comma separated)
          </label>
          <input
            id="tags"
            type="text"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm"
            placeholder="tag1, tag2, tag3"
          />
        </div>
        
        <div>
          <label htmlFor="privacy" className="block text-sm font-medium text-gray-300 mb-1">
            Privacy Setting
          </label>
          <select
            id="privacy"
            value={privacyStatus}
            onChange={(e) => setPrivacyStatus(e.target.value)}
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm"
            disabled={true} // Disabled as we're always setting to public
          >
            <option value="public">Public</option>
          </select>
          <p className="text-xs text-gray-400 mt-1">Videos will be uploaded as Public</p>
        </div>
        
        {/* YouTube Upload Progress */}
        {isSubmittingYoutube && youtubeUploadProgress > 0 && (
          <div className="space-y-2">
            <div className="flex justify-between text-sm text-gray-400">
              <span>Uploading to YouTube...</span>
              <span>{youtubeUploadProgress}%</span>
            </div>
            <Progress value={youtubeUploadProgress} className="h-2" />
          </div>
        )}
        
        {/* TikTok Upload Progress */}
        {isSubmittingTikTok && tiktokUploadProgress > 0 && (
          <div className="space-y-2">
            <div className="flex justify-between text-sm text-gray-400">
              <span>Uploading to TikTok...</span>
              <span>{tiktokUploadProgress}%</span>
            </div>
            <Progress value={tiktokUploadProgress} className="h-2" />
          </div>
        )}
        
        {/* Error messages */}
        {youtubeError && renderYoutubeErrorMessage()}
        {tiktokError && renderTikTokErrorMessage()}
        
        {/* Platform buttons container - side by side on desktop, stacked on mobile */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* YouTube Button */}
          <Button
            type="button"
            onClick={handleYoutubeUpload}
            disabled={isSubmittingYoutube || isSubmittingTikTok || !title || !description}
            className="w-full bg-red-600 hover:bg-red-700 text-white py-3 flex items-center justify-center gap-2"
          >
            {isSubmittingYoutube ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Uploading to YouTube...
              </>
            ) : (
              <>Publish to YouTube</>
            )}
          </Button>
          
          {/* TikTok Button */}
          <Button
            type="button"
            onClick={handleTikTokUpload}
            disabled={isSubmittingYoutube || isSubmittingTikTok || !title || !description}
            className="w-full bg-black hover:bg-gray-900 text-white py-3 flex items-center justify-center gap-2 border border-cyan-500"
          >
            {isSubmittingTikTok ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Uploading to TikTok...
              </>
            ) : (
              <>Publish to TikTok</>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
