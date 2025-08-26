import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import VideoPreview from "@/components/VideoPreview";
import { type Brand, type Position, type VideoData } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";

export default function Preview() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();

  const [overlayPosition, setOverlayPosition] = useState<Position>("top-right");
  const [customX, setCustomX] = useState<number | undefined>(undefined);
  const [customY, setCustomY] = useState<number | undefined>(undefined);

  const { data: videoData, isLoading, error } = useQuery<VideoData>({
    queryKey: ["/api/video/current"],
  });

  const { data: brands } = useQuery<Brand[]>({
    queryKey: ["/api/brands"],
  });

  // Filtrer les marques en fonction de la catégorie de l'utilisateur
  const filteredBrands = brands?.filter(brand => {
    // Si l'utilisateur n'est pas approuvé, ne montrer que les marques sans catégorie requise
    if (!user?.isApproved) {
      return !brand.requiredCategory;
    }
    
    // Si la marque n'a pas de catégorie requise, la montrer à tous les utilisateurs approuvés
    if (!brand.requiredCategory) {
      return true;
    }
    
    // Sinon, vérifier si la catégorie de l'utilisateur correspond à celle requise par la marque
    return user?.approvedCategory === brand.requiredCategory;
  });

  const selectedBrand = filteredBrands?.find((b) => b.id === videoData?.brandId) || null;

  useEffect(() => {
    if (videoData?.overlayX !== undefined) setCustomX(videoData.overlayX);
    if (videoData?.overlayY !== undefined) setCustomY(videoData.overlayY);
  }, [videoData]);

  useEffect(() => {
    if (error) {
      toast({
        title: "No video found",
        description: "Please upload a video before positioning.",
        variant: "destructive",
      });
      navigate("/upload");
    }
  }, [error, navigate, toast]);

  // Afficher un message si l'utilisateur n'est pas approuvé
  useEffect(() => {
    if (user && user.approvalStatus === 'pending') {
      toast({
        title: "Account Pending Validation",
        description: "Your account is being reviewed. Some campaigns may not be available until validation is complete.",
        duration: 5000,
      });
    }
  }, [user, toast]);

  const handlePositionChange = (x: number, y: number) => {
    setCustomX(x);
    setCustomY(y);
  };

  const handleContinue = async () => {
    if (!videoData?.id || !selectedBrand) {
      toast({
        title: "Missing Information",
        description: "We couldn't find your video or brand data.",
        variant: "destructive",
      });
      return;
    }

    try {
      const res = await fetch("/api/video/overlay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          brandId: selectedBrand.id,
          customPositioning: true,
          overlayX: customX ?? 20,
          overlayY: customY ?? 20,
        }),
      });

      const data = await res.json();

      if (res.ok && data.success && data.videoId) {
        navigate(`/publish?videoId=${data.videoId}`);
      } else {
        toast({
          title: "AI Review Failed",
          description: data.message || "The video didn't pass brand check.",
          variant: "destructive",
        });
      }
    } catch (err) {
      console.error("Overlay apply failed:", err);
      toast({
        title: "Overlay Failed",
        description: "Couldn't apply overlay. Please try again.",
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full mx-auto" />
        <p className="mt-4 text-gray-400">Loading video...</p>
      </div>
    );
  }

  return (
    <div className="py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-white mb-2">
          Final Step: Position Your Brand Logo
        </h1>
        <p className="text-gray-400 max-w-2xl mx-auto">
          Drag and place the logo exactly where you want it to appear on your video.
        </p>
      </div>

      <div className="bg-gray-900 border border-gray-800 p-6 rounded-xl shadow-xl">
        {videoData && (
          <VideoPreview
            videoSrc={videoData.url}
            processedVideoSrc={undefined}
            overlayImageSrc={selectedBrand?.logoUrl}
            position={overlayPosition}
            onCustomPositionChange={handlePositionChange}
            allowDrag={true}
          />
        )}

        <div className="mt-6 flex justify-center">
          <Button
            onClick={handleContinue}
            className="px-6 py-3 text-white bg-blue-600 hover:bg-blue-700 rounded-lg font-semibold"
          >
            Confirm Position & Continue
          </Button>
        </div>
      </div>
    </div>
  );
}

