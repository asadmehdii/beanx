import { useLocation } from "wouter";
import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { useBrands, Brand as BrandFromHook } from "@/hooks/use-brands";
import { Brand } from "@/lib/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle, Clock } from "lucide-react";
import BrandCard from "@/components/BrandCard";
import VideoUploader from "@/components/VideoUploader";
import CampaignTabs from "@/components/CampaignTabs";
import HowItWorks from "@/components/HowItWorks";
import CriteriaBox from "@/components/CriteriaBox";
import { Button } from "@/components/ui/button";

type CampaignType = 'branded' | 'without-branded';

// Example data for the "Without Branded Overlay" option
const themedChallenges: Brand[] = [
  {
    id: 100,
    name: 'Gaming Challenge',
    logoUrl: '/gaming-challenge.png',
    payoutPerMillion: 150,
    tag: 'Popular'
  },
  {
    id: 101,
    name: 'Travel Content',
    logoUrl: '/travel-challenge.png',
    payoutPerMillion: 130,
    tag: ''
  },
  {
    id: 102,
    name: 'Cooking Videos',
    logoUrl: '/cooking-challenge.png',
    payoutPerMillion: 140,
    tag: 'New'
  }
];

// Fonction pour convertir BrandFromHook en Brand
const convertBrand = (brand: BrandFromHook): Brand => ({
  id: brand.id,
  name: brand.name,
  logoUrl: brand.logoUrl || '',
  payoutPerMillion: brand.payoutPerMillion || 0,
  bonus: brand.bonus,
  tag: brand.tag,
  active: brand.active
});

export default function Upload() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { user, refreshUser } = useAuth();
  const [selectedBrand, setSelectedBrand] = useState<Brand | null>(null);
  const [campaignType, setCampaignType] = useState<CampaignType>('branded');

  // Refresh user data when component mounts to get the latest validation status
  useEffect(() => {
    // Appeler refreshUser seulement une fois au montage du composant
    const fetchData = async () => {
      await refreshUser();
    };
    fetchData();
    // Ne pas inclure refreshUser dans les dépendances pour éviter une boucle infinie
  }, []);

  // Vérifier si l'utilisateur est validé
  const isUserApproved = user?.approvalStatus === 'approved' || user?.isApproved === true;

  // Vérifier si c'est L'Oréal ou un sponsor "Without Branded Overlay"
  const isLoreal = selectedBrand?.id === 5;
  const isThemedChallenge = selectedBrand?.id ? selectedBrand.id >= 100 && selectedBrand.id <= 102 : false;
  const disableGlow = isLoreal || isThemedChallenge;

  // Fetch branded overlay options with active sponsors only
  const { brands: brandsFromHook = [], refetch: refetchBrands } = useBrands(true);
  
  // Convertir les brands du hook au format Brand
  const brandedOptions = brandsFromHook.map(convertBrand);

  // Vérifier si le sponsor sélectionné est toujours actif
  useEffect(() => {
    if (selectedBrand && brandedOptions.length > 0) {
      const isStillActive = brandedOptions.some(option => option.id === selectedBrand.id);
      
      // Si le sponsor n'est plus actif (archivé), désélectionner et afficher un toast
      if (!isStillActive && campaignType === 'branded') {
        toast({
          title: "Sponsor indisponible",
          description: "Le sponsor sélectionné n'est plus disponible.",
          variant: "destructive",
        });
        
        // Sélectionner le premier sponsor actif disponible
        setSelectedBrand(brandedOptions[0] || null);
      }
    }
  }, [brandedOptions, selectedBrand, campaignType]);

  // Rafraîchir la liste des sponsors toutes les 5 minutes
  useEffect(() => {
    const interval = setInterval(() => {
      refetchBrands();
    }, 5 * 60 * 1000); // 5 minutes
    
    return () => clearInterval(interval);
  }, [refetchBrands]);

  // Get appropriate options based on selected campaign type
  const campaignOptions = campaignType === 'branded' 
    ? brandedOptions
    : themedChallenges;

  // Set the first option as selected when campaign type changes or options load
  useEffect(() => {
    if (campaignOptions.length > 0) {
      // Only auto-select if nothing is selected or if campaign type changed
      if (!selectedBrand || !campaignOptions.some(option => option.id === selectedBrand.id)) {
        setSelectedBrand(campaignOptions[0]);
      }
    }
  }, [campaignType, campaignOptions, selectedBrand]);

  const handleVideoUploaded = async (videoUrl: string, videoId: string) => {
    if (!selectedBrand) {
      toast({
        title: "Campaign Required",
        description: "Please select a campaign before uploading.",
        variant: "destructive",
      });
      return;
    }

    const response = await fetch("/api/video/overlay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        brandId: selectedBrand.id,
        customPositioning: true,
        position: "top-right",
        size: 20
      })
    });

    if (!response.ok) {
      toast({
        title: "AI Review Failed",
        description: "The video did not pass our review. Please try another one.",
        variant: "destructive",
      });
      return;
    }

    navigate("/preview");
  };

  // Si l'utilisateur n'est pas validé, afficher un message d'attente
  if (!isUserApproved) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16 flex flex-col items-center justify-center">
        <Alert variant="warning" className="mb-6 bg-amber-900/30 border border-amber-500/50">
          <AlertCircle className="h-5 w-5 text-amber-500" />
          <AlertTitle className="text-amber-400 text-lg">Account Pending Validation</AlertTitle>
          <AlertDescription className="text-amber-200/90 mt-2">
            <p className="mb-4">
              Your account is currently being verified by our team. You will be able to upload videos once your account has been validated.
            </p>
            <p className="mb-4">
              This process usually takes between 24 and 48 hours. We will send you a notification as soon as your account is validated.
            </p>
            <div className="flex items-center justify-center mt-4 text-amber-300">
              <Clock className="h-5 w-5 mr-2 animate-pulse" />
              <span>Pending Validation</span>
            </div>
          </AlertDescription>
        </Alert>
        
        <Button 
          variant="outline" 
          className="mt-4 border-amber-500/30 text-amber-400 hover:bg-amber-950/50"
          onClick={() => navigate("/")}
        >
          Return to Home
        </Button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-7xl mx-auto px-6 py-12">
      {/* LEFT COLUMN - Campaign Selection */}
      <div className="space-y-6">
        <div className="overflow-hidden border border-cyan-500/20 rounded-xl p-6 relative bg-gray-900/60 shadow-none" 
          style={{ position: "relative" }}>
          <div className="absolute inset-0 rounded-xl overflow-hidden" 
              style={{ 
                pointerEvents: "none",
                borderRadius: "inherit"
              }}>
            <div className="absolute inset-0 border border-cyan-500/30 rounded-xl"></div>
          </div>
          <h2 className="text-xl font-medium mb-4 text-white relative z-10">Select a Campaign</h2>
          
          {/* Campaign Type Tabs */}
          <div className="relative z-10">
            <CampaignTabs 
              activeTab={campaignType} 
              onTabChange={setCampaignType} 
            />
          </div>
          
          {/* Campaign Options List */}
          <div className="space-y-4 overflow-y-auto max-h-[500px] pr-2 custom-scrollbar relative z-10">
            {campaignOptions.map((option) => (
              <BrandCard
                key={option.id}
                brand={option}
                isSelected={selectedBrand?.id === option.id}
                onSelect={() => setSelectedBrand(option)}
              />
            ))}
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN - Upload & How it Works */}
      <div className="space-y-6">
        {/* Criteria Box - Apparaît uniquement quand un sponsor est sélectionné */}
        {selectedBrand && (
          <CriteriaBox selectedBrand={selectedBrand} />
        )}
        
        {/* Upload Panel */}
        <VideoUploader 
          selectedBrand={selectedBrand} 
          onVideoUploaded={handleVideoUploaded} 
        />
        
        {/* How it Works Panel */}
        <HowItWorks selectedBrand={selectedBrand} />
      </div>
    </div>
  );
}






