import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Loader2, Upload, AlertCircle, CheckCircle, X } from "lucide-react";
import { type Brand } from "@/lib/types";

export default function AdminLogos() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [selectedFiles, setSelectedFiles] = useState<Record<number, File | null>>({});
  const [previews, setPreviews] = useState<Record<number, string>>({});
  
  // Fetch available brands
  const { data: brands, isLoading, error, refetch } = useQuery<Brand[]>({
    queryKey: ['/api/brands'],
  });

  // Create preview URLs when files are selected
  useEffect(() => {
    // Clean up previous preview URLs
    const oldPreviews = { ...previews };
    const newPreviews: Record<number, string> = {};

    // Create new preview URLs for each selected file
    Object.entries(selectedFiles).forEach(([brandId, file]) => {
      if (file) {
        const objectUrl = URL.createObjectURL(file);
        newPreviews[Number(brandId)] = objectUrl;
      }
    });

    setPreviews(newPreviews);

    // Clean up when component unmounts
    return () => {
      Object.values(oldPreviews).forEach(URL.revokeObjectURL);
    };
  }, [selectedFiles]);

  // Mutation for uploading logo
  const uploadMutation = useMutation({
    mutationFn: async ({ brandId, formData }: { brandId: number; formData: FormData }) => {
      const response = await apiRequest('POST', `/api/admin/brand/${brandId}/logo`, formData, {
        isFormData: true
      });
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Logo updated successfully",
        description: "The brand logo has been updated.",
      });
      
      // Clear the selected file and previews
      setSelectedFiles({});
      setPreviews({});
      
      // Force invalidate and refetch to get the updated logos
      queryClient.invalidateQueries({ queryKey: ['/api/brands'] });
      
      // Force refetch after a short delay to ensure the server has processed the update
      setTimeout(() => {
        refetch();
      }, 500);
    },
    onError: (error: Error) => {
      toast({
        title: "Upload failed",
        description: `Failed to upload logo: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  const handleFileChange = (brandId: number, event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      setSelectedFiles(prev => ({
        ...prev,
        [brandId]: event.target.files![0]
      }));
    }
  };

  const handleUpload = (brandId: number) => {
    const file = selectedFiles[brandId];
    if (!file) return;

    const formData = new FormData();
    formData.append('logo', file);

    uploadMutation.mutate({ brandId, formData });
  };

  const clearSelection = (brandId: number) => {
    setSelectedFiles(prev => {
      const newState = { ...prev };
      delete newState[brandId];
      return newState;
    });
    
    setPreviews(prev => {
      const newState = { ...prev };
      if (newState[brandId]) {
        URL.revokeObjectURL(newState[brandId]);
        delete newState[brandId];
      }
      return newState;
    });
  };

  if (isLoading) {
    return (
      <div className="py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-center">
        <div className="animate-spin w-12 h-12 border-4 border-primary border-t-transparent rounded-full mx-auto"></div>
        <p className="mt-4 text-gray-600">Loading brands...</p>
      </div>
    );
  }

  return (
    <div className="py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <Button 
          variant="outline" 
          onClick={() => navigate("/admin/dashboard")}
          className="flex items-center"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2 h-4 w-4"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
          Back to Dashboard
        </Button>
      </div>
      
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-dark mb-2">Admin: Manage Brand Logos</h1>
        <p className="text-gray-600 max-w-2xl mx-auto">
          Upload new logos for brands that will be used as overlays in videos.
        </p>
      </div>

      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>
            Failed to load brands: {(error as Error).message}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {brands?.map(brand => (
          <Card key={brand.id}>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>{brand.name}</span>
                {brand.tag && (
                  <span className={`text-xs ${
                    brand.tag === 'Top Payout' 
                      ? 'bg-[#FFFC00] text-gray-800' 
                      : 'bg-blue-500 text-white'
                  } px-2 py-1 rounded`}>
                    {brand.tag}
                  </span>
                )}
              </CardTitle>
              <CardDescription>
                ${brand.payoutPerMillion} per million views
                {brand.bonus && <div className="text-xs text-green-500 mt-1">{brand.bonus}</div>}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="mb-4">
                <div className="text-sm font-medium mb-2">Current Logo:</div>
                <div className="bg-gray-50 p-4 rounded-lg flex items-center justify-center">
                  <img 
                    src={brand.logoUrl} 
                    alt={`${brand.name} logo`} 
                    className="h-16 object-contain"
                  />
                </div>
              </div>

              {previews[brand.id] && (
                <div className="mb-4">
                  <div className="text-sm font-medium mb-2 flex items-center">
                    <span>Preview:</span>
                    <Button 
                      variant="ghost" 
                      size="sm"
                      className="ml-2 h-6 w-6 p-0"
                      onClick={() => clearSelection(brand.id)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="bg-gray-50 p-4 rounded-lg flex items-center justify-center relative">
                    <img 
                      src={previews[brand.id]} 
                      alt={`New ${brand.name} logo preview`} 
                      className="h-16 object-contain"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor={`logo-${brand.id}`}>Upload New Logo:</Label>
                <Input
                  id={`logo-${brand.id}`}
                  type="file" 
                  accept="image/*"
                  onChange={(e) => handleFileChange(brand.id, e)}
                />
              </div>
            </CardContent>
            <CardFooter>
              <Button 
                className="w-full" 
                disabled={!selectedFiles[brand.id] || uploadMutation.isPending}
                onClick={() => handleUpload(brand.id)}
              >
                {uploadMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload className="mr-2 h-4 w-4" />
                    Upload New Logo
                  </>
                )}
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}