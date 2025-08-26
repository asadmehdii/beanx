import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Upload, FileImage, Trash2, CheckCircle, XCircle, Edit, Plus, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export default function AdminOverlays() {
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [selectedSponsorForUpload, setSelectedSponsorForUpload] = useState<any>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [refreshTrigger, setRefreshTrigger] = useState(0); // État pour forcer le rafraîchissement

  // Fonction pour rafraîchir manuellement la liste des sponsors
  const refreshSponsors = () => {
    setRefreshTrigger(prev => prev + 1);
    queryClient.invalidateQueries({ queryKey: ['brands'] });
    toast({
      title: "Liste rafraîchie",
      description: "La liste des sponsors a été mise à jour."
    });
  };

  // Récupérer tous les sponsors - avec dépendance sur refreshTrigger pour forcer le rafraîchissement
  const { 
    data: sponsors = [], 
    isLoading, 
    refetch 
  } = useQuery({
    queryKey: ['brands', refreshTrigger],
    queryFn: async () => {
      console.log('📊 Fetching sponsors data for overlays page...');
      try {
        const response = await fetch('/api/brands');
        if (!response.ok) throw new Error('Failed to fetch sponsors');
        const data = await response.json();
        console.log(`📊 Loaded ${data.length} sponsors`);
        return data;
      } catch (error) {
        console.error('❌ Error loading sponsors:', error);
        throw error;
      }
    },
    refetchInterval: 60000, // Rafraîchir toutes les 60 secondes
    refetchOnWindowFocus: true, // Rafraîchir quand l'utilisateur revient sur l'onglet
    staleTime: 30000 // Considérer les données comme périmées après 30 secondes
  });

  // Forcer un rafraîchissement au chargement initial
  useEffect(() => {
    // Rafraîchir au chargement initial et après création d'un sponsor
    refetch();
  }, [refetch]);

  // Mutation pour upload d'overlay
  const uploadMutation = useMutation({
    mutationFn: async ({ sponsorId, file }: { sponsorId: string; file: File }) => {
      const formData = new FormData();
      formData.append('sponsorId', sponsorId);
      formData.append('overlayGif', file);

      const response = await fetch('/api/admin/overlays/upload', {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Erreur lors de l\'upload');
      }

      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Overlay uploadé",
        description: "L'overlay animé a été ajouté avec succès"
      });
      queryClient.invalidateQueries({ queryKey: ['brands'] });
      setIsUploadOpen(false);
      resetForm();
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Mutation pour supprimer un overlay
  const deleteMutation = useMutation({
    mutationFn: async (sponsorId: number) => {
      const response = await fetch(`/api/admin/overlays/${sponsorId}`, {
        method: 'DELETE'
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Erreur lors de la suppression');
      }

      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Overlay supprimé",
        description: "L'overlay animé a été supprimé avec succès"
      });
      queryClient.invalidateQueries({ queryKey: ['brands'] });
    },
    onError: (error: any) => {
      toast({
        title: "Erreur",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  const resetForm = () => {
    setSelectedSponsorForUpload(null);
    setSelectedFile(null);
  };

  const handleUploadForSponsor = (sponsor: any) => {
    setSelectedSponsorForUpload(sponsor);
    setSelectedFile(null);
    setIsUploadOpen(true);
  };

  const handleUpload = () => {
    if (!selectedSponsorForUpload || !selectedFile) {
      toast({
        title: "Erreur",
        description: "Veuillez sélectionner un fichier GIF",
        variant: "destructive"
      });
      return;
    }

    uploadMutation.mutate({
      sponsorId: selectedSponsorForUpload.id.toString(),
      file: selectedFile
    });
  };

  const handleDelete = (sponsorId: number) => {
    if (confirm('Êtes-vous sûr de vouloir supprimer cet overlay ?')) {
      deleteMutation.mutate(sponsorId);
    }
  };

  // Séparer les sponsors avec et sans overlays
  const sponsorsWithOverlays = sponsors.filter((sponsor: any) => sponsor.overlayGifUrl);
  const sponsorsWithoutOverlays = sponsors.filter((sponsor: any) => !sponsor.overlayGifUrl);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Chargement des overlays...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Gestion des Overlays GIF</h1>
          <p className="text-gray-600 mt-1">
            Gérez les overlays animés (GIF) pour chaque sponsor. Les overlays sont utilisés pendant l'upload de vidéos.
          </p>
        </div>
        
        {/* Bouton de rafraîchissement manuel */}
        <Button 
          onClick={refreshSponsors} 
          variant="outline"
          disabled={isLoading}
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
          Rafraîchir
        </Button>
      </div>

      {/* Statistiques rapides */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Sponsors</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{sponsors.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Avec Overlays</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{sponsorsWithOverlays.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Sans Overlays</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{sponsorsWithoutOverlays.length}</div>
          </CardContent>
        </Card>
      </div>

      {/* Liste de tous les sponsors avec actions */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Tous les Sponsors ({sponsors.length})
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sponsors.map((sponsor: any) => (
            <Card key={sponsor.id} className={sponsor.overlayGifUrl ? "border-green-200 bg-green-50" : "border-gray-200"}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{sponsor.name}</CardTitle>
                  {sponsor.overlayGifUrl ? (
                    <Badge variant="default" className="bg-green-100 text-green-800">
                      <CheckCircle className="h-3 w-3 mr-1" />
                      Overlay GIF
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-gray-600">
                      <XCircle className="h-3 w-3 mr-1" />
                      Pas d'overlay
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {/* Logo du sponsor (si disponible) */}
                {sponsor.logoUrl && (
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-xs text-gray-600 mb-2">Logo du sponsor :</p>
                    <img 
                      src={sponsor.logoUrl} 
                      alt={`Logo ${sponsor.name}`}
                      className="w-12 h-12 object-contain mx-auto border rounded"
                    />
                  </div>
                )}

                {/* Aperçu de l'overlay GIF (si disponible) */}
                {sponsor.overlayGifUrl && (
                  <div className="bg-blue-50 rounded-lg p-3">
                    <p className="text-xs text-blue-600 mb-2 font-medium">Overlay GIF actuel :</p>
                    <img 
                      src={sponsor.overlayGifUrl} 
                      alt={`Overlay ${sponsor.name}`}
                      className="w-16 h-16 object-contain mx-auto border rounded"
                    />
                    <p className="text-xs text-gray-500 mt-1 truncate">
                      {sponsor.overlayGifUrl.split('/').pop()}
                    </p>
                  </div>
                )}

                {/* Actions */}
                <div className="space-y-2">
                  <Button
                    onClick={() => handleUploadForSponsor(sponsor)}
                    variant={sponsor.overlayGifUrl ? "outline" : "default"}
                    size="sm"
                    className="w-full"
                  >
                    {sponsor.overlayGifUrl ? (
                      <>
                        <Edit className="h-4 w-4 mr-2" />
                        Modifier Overlay
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4 mr-2" />
                        Ajouter Overlay
                      </>
                    )}
                  </Button>

                  {sponsor.overlayGifUrl && (
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleDelete(sponsor.id)}
                      disabled={deleteMutation.isPending}
                      className="w-full"
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Supprimer Overlay
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {sponsors.length === 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Aucun sponsor trouvé</CardTitle>
            <CardDescription>
              Créez d'abord des sponsors dans la section "Sponsors" avant d'ajouter des overlays.
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      {/* Dialog pour upload */}
      <Dialog open={isUploadOpen} onOpenChange={setIsUploadOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selectedSponsorForUpload?.overlayGifUrl ? 'Modifier' : 'Ajouter'} l'Overlay GIF
            </DialogTitle>
            {selectedSponsorForUpload && (
              <p className="text-sm text-gray-600">
                Sponsor : <span className="font-medium">{selectedSponsorForUpload.name}</span>
              </p>
            )}
          </DialogHeader>
          <div className="space-y-4">
            {/* Aperçu du GIF actuel (si modification) */}
            {selectedSponsorForUpload?.overlayGifUrl && (
              <div className="bg-blue-50 rounded-lg p-4">
                <p className="text-sm text-blue-700 mb-2">Overlay GIF actuel :</p>
                <img 
                  src={selectedSponsorForUpload.overlayGifUrl} 
                  alt="Overlay actuel"
                  className="w-20 h-20 object-contain mx-auto border rounded"
                />
              </div>
            )}

            <div>
              <Label htmlFor="gif">Nouveau fichier GIF (max 5MB)</Label>
              <Input
                id="gif"
                type="file"
                accept=".gif"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              />
              {selectedFile && (
                <p className="text-sm text-gray-600 mt-1">
                  Fichier sélectionné : {selectedFile.name}
                </p>
              )}
            </div>

            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
              <p className="text-sm text-yellow-800">
                <strong>Note :</strong> L'overlay GIF sera utilisé lors de l'upload de vidéos pour ce sponsor. 
                Il sera positionné automatiquement en haut à droite puis à gauche.
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsUploadOpen(false)}>
                Annuler
              </Button>
              <Button 
                onClick={handleUpload}
                disabled={uploadMutation.isPending}
              >
                {uploadMutation.isPending ? 'Upload...' : 
                 selectedSponsorForUpload?.overlayGifUrl ? 'Modifier' : 'Ajouter'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
} 