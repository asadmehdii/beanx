import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import AdminLayout from "@/components/AdminLayout";
import { useAdminAuth } from "@/hooks/use-admin-auth";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

// UI Components
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Loader2, 
  Archive, 
  ArrowRightLeft, 
  Search, 
  Zap, 
  Plus, 
  Building, 
  Edit, 
  Trash, 
  MoreHorizontal,
  X,
  Check,
  AlertTriangle,
  RefreshCw,
  Key,
  Copy,
  Upload
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

// Types
interface SponsorSummary {
  id: number;
  name: string;
  logoUrl?: string;
  payoutPerMillion: number;
  bonus?: string;
  tag?: string;
  aiPrompt?: string;
  bannedWords?: string[];
  requiredVisuals?: string[];
  active: boolean;
  videosGenerated: number;
  totalViews: number;
  totalEarnings: number;
  activeCampaigns: number;
}

interface Brand {
  id: number;
  name: string;
  logoUrl?: string;
  payoutPerMillion: number;
  tag?: string;
  aiPrompt?: string;
  bannedWords?: string[];
  requiredVisuals?: string[];
  active: boolean;
  status?: string;
  videosGenerated: number;
  totalViews: number;
  earnings: number;
  activeCampaigns: number;
  createdAt?: string;
  criteriaLine1?: string;
  criteriaLine2?: string;
  criteriaLine3?: string;
}

interface SponsorFormData {
  name: string;
  payoutPerMillion: number;
  tag?: string;
  aiPrompt?: string;
  bannedWords?: string;
  requiredVisuals?: string;
  active: boolean;
  status: string;
  criteriaLine1?: string;
  criteriaLine2?: string;
}

// Quick Add Sponsor Form Component
interface QuickAddSponsorFormProps {
  onSubmit: (data: FormData) => void;
  isSubmitting: boolean;
}

const QuickAddSponsorForm = ({ onSubmit, isSubmitting }: QuickAddSponsorFormProps) => {
  const [sponsorName, setSponsorName] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const { toast } = useToast();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!sponsorName.trim()) {
      toast({
        title: "Erreur",
        description: "Le nom du sponsor est requis",
        variant: "destructive",
      });
      return;
    }

    if (!aiPrompt.trim()) {
      toast({
        title: "Erreur",
        description: "Le prompt IA est requis",
        variant: "destructive",
      });
      return;
    }

    if (!logoFile) {
      toast({
        title: "Erreur",
        description: "Le logo est requis",
        variant: "destructive",
      });
      return;
    }

    const formData = new FormData();
    formData.append('sponsorName', sponsorName);
    formData.append('aiPrompt', aiPrompt);
    formData.append('logo', logoFile);

    onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="sponsorName">Nom du sponsor *</Label>
        <Input
          id="sponsorName"
          value={sponsorName}
          onChange={(e) => setSponsorName(e.target.value)}
          placeholder="Ex: Coca-Cola, Netflix, etc."
          required
        />
      </div>
      
      <div className="space-y-2">
        <Label htmlFor="aiPrompt">
          Prompt IA *
          <span className="text-xs text-gray-400 ml-2">
            (Instructions pour l'analyse des vidéos)
          </span>
        </Label>
        <Textarea
          id="aiPrompt"
          value={aiPrompt}
          onChange={(e) => setAiPrompt(e.target.value)}
          placeholder="Instructions détaillées pour l'IA concernant l'analyse du contenu des vidéos..."
          rows={4}
          required
        />
      </div>
      
      <div className="space-y-2">
        <Label htmlFor="logo">Logo du sponsor *</Label>
        <div className="flex items-center space-x-2">
          <Input
            id="logo"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                setLogoFile(e.target.files[0]);
              }
            }}
            required
          />
          {logoFile && (
            <Badge variant="outline" className="text-xs">
              {logoFile.name}
            </Badge>
          )}
        </div>
        <p className="text-xs text-gray-400">
          Formats acceptés: PNG, JPEG, WebP. Sera automatiquement renommé en format standardisé.
        </p>
      </div>
      
      <DialogFooter>
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? (
            <span className="flex items-center">
              <Skeleton className="h-4 w-4 rounded-full mr-2" />
              Création en cours...
            </span>
          ) : (
            <>
              <Zap className="h-4 w-4 mr-2" />
              Ajouter rapidement
            </>
          )}
        </Button>
      </DialogFooter>
    </form>
  );
};

// Full Sponsor Form Component (existing)
interface SponsorFormProps {
  initialData?: Brand;
  onSubmit: (data: Partial<Brand>) => void;
  isSubmitting: boolean;
}

const SponsorForm = ({ initialData, onSubmit, isSubmitting }: SponsorFormProps) => {
  const [formData, setFormData] = useState<Partial<Brand>>(
    initialData || {
      name: "",
      logoUrl: "",
      payoutPerMillion: 100000,
      tag: "",
      aiPrompt: "",
      bannedWords: [],
      requiredVisuals: [],
      active: true,
      criteriaLine1: "La vidéo doit être en rapport avec la thématique du sponsor.",
      criteriaLine2: "Le contenu doit être original et de haute qualité."
    }
  );
  const { toast } = useToast();
  
  // Compteur de caractères pour les champs de critères
  const criteriaLine1Length = formData.criteriaLine1?.length || 0;
  const criteriaLine2Length = formData.criteriaLine2?.length || 0;
  const maxCriteriaLength = 280;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    
    // Vérifier la longueur pour les champs de critères
    if ((name === 'criteriaLine1' || name === 'criteriaLine2') && value.length > maxCriteriaLength) {
      return; // Ne pas mettre à jour si la longueur dépasse la limite
    }
    
    setFormData((prev) => ({
      ...prev,
      [name]: name === "payoutPerMillion" ? Number(value) : value,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="name">Nom du sponsor</Label>
          <Input
            id="name"
            name="name"
            value={formData.name}
            onChange={handleChange}
            placeholder="Nom du sponsor"
            required
          />
        </div>
        
        <div className="space-y-2">
          <Label htmlFor="tag">Catégorie</Label>
          <Input
            id="tag"
            name="tag"
            value={formData.tag}
            onChange={handleChange}
            placeholder="casino, betting, gaming, etc."
          />
        </div>
      </div>
      
      <div className="space-y-2">
        <Label htmlFor="logoUrl">Logo</Label>
        <div className="flex space-x-2">
          <Input
            id="logoUrl"
            name="logoUrl"
            value={formData.logoUrl}
            onChange={handleChange}
            placeholder="/uploads/logos/logo.png"
            className="flex-1"
          />
          <input
            type="file"
            id="logoFile"
            name="logoFile"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={async (e) => {
              if (e.target.files && e.target.files[0] && formData.id) {
                const file = e.target.files[0];
                const logoFormData = new FormData();
                logoFormData.append('logo', file);
                
                try {
                  const response = await fetch(`/api/admin/brand/${formData.id}/logo`, {
                    method: 'POST',
                    body: logoFormData,
                    credentials: 'include'
                  });
                  
                  if (response.ok) {
                    const data = await response.json();
                    setFormData(prev => ({
                      ...prev,
                      logoUrl: data.logoUrl
                    }));
                    toast({
                      title: "Logo updated",
                      description: "The logo has been uploaded successfully.",
                    });
                  } else {
                    toast({
                      title: "Upload failed",
                      description: "Failed to upload logo. Please try again.",
                      variant: "destructive",
                    });
                  }
                } catch (error) {
                  toast({
                    title: "Upload error",
                    description: "An error occurred during upload.",
                    variant: "destructive",
                  });
                }
              }
            }}
          />
          <Button 
            type="button" 
            variant="outline" 
            size="icon"
            onClick={() => document.getElementById('logoFile')?.click()}
          >
            <Upload className="h-4 w-4" />
          </Button>
        </div>
        {formData.logoUrl && (
          <div className="mt-2">
            <p className="text-xs text-gray-400 mb-1">Current logo:</p>
            <div className="bg-gray-800 p-2 rounded-md flex items-center justify-center">
              <img 
                src={formData.logoUrl} 
                alt="Logo" 
                className="h-12 object-contain"
                onError={(e) => {
                  e.currentTarget.src = '/beanx-logo.png';
                }}
              />
            </div>
          </div>
        )}
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="payoutPerMillion">Paiement par million de vues (€)</Label>
          <Input
            id="payoutPerMillion"
            name="payoutPerMillion"
            type="number"
            value={formData.payoutPerMillion}
            onChange={handleChange}
            placeholder="100000"
            required
          />
        </div>
      </div>
      
      {/* Section des critères */}
      <div className="border rounded-lg p-4 space-y-4 bg-gray-900/50">
        <h3 className="text-lg font-medium">Critères d'acceptation des vidéos</h3>
        <p className="text-sm text-gray-400">
          Ces critères seront affichés aux créateurs sur la page d'upload lorsqu'ils sélectionnent cette marque.
        </p>
        
        <div className="space-y-2">
          <Label htmlFor="criteriaLine1">
            Critère 1
            <span className="text-xs text-gray-400 ml-2">
              ({criteriaLine1Length}/{maxCriteriaLength})
            </span>
          </Label>
          <Textarea
            id="criteriaLine1"
            name="criteriaLine1"
            value={formData.criteriaLine1 || ""}
            onChange={handleChange}
            placeholder="La vidéo doit être en rapport avec la thématique du sponsor."
            rows={2}
          />
          <p className="text-xs text-gray-400">
            Exemple: "La vidéo doit montrer clairement le produit pendant au moins 10 secondes."
          </p>
        </div>
        
        <div className="space-y-2">
          <Label htmlFor="criteriaLine2">
            Critère 2
            <span className="text-xs text-gray-400 ml-2">
              ({criteriaLine2Length}/{maxCriteriaLength})
            </span>
          </Label>
          <Textarea
            id="criteriaLine2"
            name="criteriaLine2"
            value={formData.criteriaLine2 || ""}
            onChange={handleChange}
            placeholder="Le contenu doit être original et de haute qualité."
            rows={2}
          />
          <p className="text-xs text-gray-400">
            Exemple: "Ne pas inclure de contenu violent, politique ou controversé."
          </p>
        </div>
        
        <div className="space-y-2">
          <Label htmlFor="criteriaLine3">
            Critère 3
            <Badge variant="outline" className="ml-2">Fixe</Badge>
          </Label>
          <Textarea
            id="criteriaLine3"
            name="criteriaLine3"
            value="Respecter les droits d'auteur et propriété intellectuelle."
            disabled
            rows={2}
            className="bg-gray-800/50"
          />
          <p className="text-xs text-gray-400">
            Ce critère est fixe et ne peut pas être modifié.
          </p>
        </div>
      </div>
      
      <div className="space-y-2">
        <Label htmlFor="aiPrompt">
          Prompt IA
          <span className="text-xs text-gray-400 ml-2">
            (Instructions pour l'analyse des vidéos)
          </span>
        </Label>
        <Textarea
          id="aiPrompt"
          name="aiPrompt"
          value={formData.aiPrompt || ""}
          onChange={handleChange}
          placeholder="Instructions détaillées pour l'IA concernant l'analyse du contenu des vidéos..."
          rows={4}
        />
      </div>
      
      <div className="flex items-center space-x-2">
        <Switch
          id="active"
          checked={formData.active}
          onCheckedChange={(checked) =>
            setFormData((prev) => ({ ...prev, active: checked }))
          }
        />
        <Label htmlFor="active">Sponsor actif</Label>
      </div>
      
      <DialogFooter>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <span className="flex items-center">
              <Skeleton className="h-4 w-4 rounded-full mr-2" />
              {initialData ? "Mise à jour..." : "Création..."}
            </span>
          ) : (
            <>
              {initialData ? "Mettre à jour" : "Créer"}
            </>
          )}
        </Button>
      </DialogFooter>
    </form>
  );
};

// Main Sponsors Component
export default function AdminSponsors() {
  const { admin } = useAdminAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"active" | "archived">("active");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSponsor, setSelectedSponsor] = useState<Brand | null>(null);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [isAddSponsorOpen, setIsAddSponsorOpen] = useState(false);
  const [isEditSponsorOpen, setIsEditSponsorOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isReassignModalOpen, setIsReassignModalOpen] = useState(false);
  const [isArchiveModalOpen, setIsArchiveModalOpen] = useState(false);
  const [targetBrandId, setTargetBrandId] = useState<number | null>(null);
  const [referenceDetails, setReferenceDetails] = useState<{ videosCount: number, publishedVideosCount: number } | null>(null);
  const [isUnarchiveModalOpen, setIsUnarchiveModalOpen] = useState(false);
  const [isGenerateCodeModalOpen, setIsGenerateCodeModalOpen] = useState(false);
  const [isCodeDisplayModalOpen, setIsCodeDisplayModalOpen] = useState(false);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);

  // Fetch sponsors data
  const { data: sponsors, isLoading, error } = useQuery({
    queryKey: ["sponsors", activeTab],
    queryFn: async () => {
      const includeArchived = activeTab === "archived" ? "1" : "0";
      const response = await apiRequest("GET", `/api/admin/sponsors?includeArchived=${includeArchived}`);
      const data = await response.json();
      return data;
    },
  });

  // Quick add sponsor mutation
  const quickAddSponsorMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const response = await fetch("/api/admin/sponsors/quick-add", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to create sponsor');
      }
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Sponsor créé avec succès",
        description: `${data.sponsor.name} a été ajouté. Le prompt IA et le logo sont disponibles dans leurs sections respectives.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/sponsors"] });
      queryClient.invalidateQueries({ queryKey: ["/api/brands"] }); // Invalider le cache des marques
      queryClient.refetchQueries({ queryKey: ["/api/brands"] }); // Forcer un refetch immédiat
      setIsQuickAddOpen(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: `Erreur lors de la création du sponsor: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  // Add sponsor mutation
  const addSponsorMutation = useMutation({
    mutationFn: async (data: Partial<Brand>) => {
      const response = await apiRequest("POST", "/api/admin/sponsors", data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Sponsor créé",
        description: "Le sponsor a été créé avec succès",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/sponsors"] });
      queryClient.invalidateQueries({ queryKey: ["/api/brands"] }); // Invalider le cache des marques
      queryClient.refetchQueries({ queryKey: ["/api/brands"] }); // Forcer un refetch immédiat
      setIsAddSponsorOpen(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: `Erreur lors de la création du sponsor: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  // Update sponsor mutation
  const updateSponsorMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<Brand> }) => {
      const payload: any = { ...data };
      if (payload.payoutPerMillion !== undefined && payload.payoutPerMillion !== null) {
        payload.payoutPerMillionUsd = Number(payload.payoutPerMillion);
        delete payload.payoutPerMillion;
      }
      const response = await apiRequest("PUT", `/api/admin/sponsors/${id}`, payload);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Sponsor mis à jour",
        description: "Le sponsor a été mis à jour avec succès. Les modifications sont maintenant visibles dans l'interface utilisateur.",
      });
      // Refresh sponsors list (match the queryKey used by useQuery)
      queryClient.invalidateQueries({ queryKey: ["sponsors"] });
      queryClient.invalidateQueries({ queryKey: ["sponsors", activeTab] });
      // Refresh brands list used elsewhere
      queryClient.invalidateQueries({ queryKey: ["/api/brands"] });
      queryClient.refetchQueries({ queryKey: ["/api/brands"] });
      // Refresh earnings so dashboards reflect new CPM immediately
      queryClient.invalidateQueries({ queryKey: ["/api/earnings/summary"] });
      queryClient.invalidateQueries({ queryKey: ["/api/earnings/list"] });
      // Backward compat
      queryClient.invalidateQueries({ queryKey: ["/api/user/earnings"] });
      setIsEditSponsorOpen(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: `Erreur lors de la mise à jour du sponsor: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  // Delete sponsor mutation
  const deleteSponsorMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("DELETE", `/api/admin/sponsors/${id}`);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Sponsor supprimé",
        description: "Le sponsor a été supprimé avec succès",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/sponsors"] });
      queryClient.invalidateQueries({ queryKey: ["/api/brands"] }); // Invalider le cache des marques
      queryClient.refetchQueries({ queryKey: ["/api/brands"] }); // Forcer un refetch immédiat
      setIsDeleteConfirmOpen(false);
      setSelectedSponsor(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: `Erreur lors de la suppression du sponsor: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  // Ajouter ces mutations pour les actions d'archivage et de réassignation
  const archiveSponsorMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await fetch(`/api/admin/sponsors/${id}/archive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to archive sponsor');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Sponsor archivé",
        description: "Le sponsor a été archivé avec succès",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/sponsors'] });
      setIsArchiveModalOpen(false);
    },
    onError: (error) => {
      toast({
        title: "Erreur",
        description: `Échec de l'archivage du sponsor: ${error.message}`,
        variant: "destructive",
      });
    }
  });

  const reassignSponsorMutation = useMutation({
    mutationFn: async ({ id, targetBrandId }: { id: number, targetBrandId: number }) => {
      const response = await fetch(`/api/admin/sponsors/${id}/reassign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetBrandId })
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to reassign sponsor');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Vidéos réassignées",
        description: `${data.result.videosCount} vidéos et ${data.result.publishedVideosCount} vidéos publiées ont été réassignées avec succès`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/sponsors'] });
      setIsReassignModalOpen(false);
    },
    onError: (error) => {
      toast({
        title: "Erreur",
        description: `Échec de la réassignation: ${error.message}`,
        variant: "destructive",
      });
    }
  });

  // Ajouter les mutations pour désarchiver et générer un code
  const unarchiveSponsorMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await fetch(`/api/admin/sponsors/${id}/unarchive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to unarchive sponsor');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Sponsor désarchivé",
        description: "Le sponsor a été désarchivé avec succès",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/sponsors'] });
      setIsUnarchiveModalOpen(false);
    },
    onError: (error) => {
      toast({
        title: "Erreur",
        description: `Échec du désarchivage du sponsor: ${error.message}`,
        variant: "destructive",
      });
    }
  });

  const generateCodeMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await fetch(`/api/admin/sponsors/${id}/generate-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to generate code');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      setGeneratedCode(data.code);
      toast({
        title: "Code généré",
        description: "Un nouveau code d'accès a été généré avec succès",
      });
      setIsGenerateCodeModalOpen(false);
      setIsCodeDisplayModalOpen(true);
    },
    onError: (error) => {
      toast({
        title: "Erreur",
        description: `Échec de la génération du code: ${error.message}`,
        variant: "destructive",
      });
    }
  });

  // Ajouter les handlers pour l'archivage et la réassignation
  const handleArchiveSponsor = () => {
    if (!selectedSponsor) return;
    archiveSponsorMutation.mutate(selectedSponsor.id);
  };

  const handleReassignSponsor = () => {
    if (!selectedSponsor || !targetBrandId) return;
    reassignSponsorMutation.mutate({ 
      id: selectedSponsor.id, 
      targetBrandId 
    });
  };

  // Ajouter les handlers
  const handleUnarchiveSponsor = () => {
    if (!selectedSponsor) return;
    unarchiveSponsorMutation.mutate(selectedSponsor.id);
  };

  const handleGenerateCode = () => {
    if (!selectedSponsor) return;
    generateCodeMutation.mutate(selectedSponsor.id);
  };

  // Filter sponsors based on search query
  const filteredSponsors = sponsors?.filter((sponsor: SponsorSummary) => {
    // Filtrer par statut actif/archivé
    const matchesTab = activeTab === "active" ? sponsor.active : !sponsor.active;
    
    // Filtrer par terme de recherche
    const matchesSearch = searchTerm.trim() === "" || 
      sponsor.name.toLowerCase().includes(searchTerm.toLowerCase());
    
    return matchesTab && matchesSearch;
  }) || [];

  // Placeholder data for development
  const placeholderSponsors: SponsorSummary[] = [
    {
      id: 1,
      name: "Stake",
      logoUrl: "/uploads/stake-logo.png",
      payoutPerMillion: 100000,
      active: true,
      videosGenerated: 145,
      totalViews: 2500000,
      totalEarnings: 75000,
      activeCampaigns: 2,
    },
    {
      id: 2,
      name: "Rainbet",
      logoUrl: "/uploads/rainbet-logo.png",
      payoutPerMillion: 100000,
      active: true,
      videosGenerated: 98,
      totalViews: 1800000,
      totalEarnings: 54000,
      activeCampaigns: 1,
    },
    {
      id: 3,
      name: "CasinoMax",
      logoUrl: "/uploads/casinomax-logo.png",
      payoutPerMillion: 100000,
      active: false,
      videosGenerated: 32,
      totalViews: 450000,
      totalEarnings: 13500,
      activeCampaigns: 0,
    },
  ];

  // Use placeholder data during development or when loading
  const displayedSponsors = filteredSponsors || placeholderSponsors;

  return (
    <AdminLayout title="Gestion des Sponsors">
      <div className="space-y-6">
        {/* Header with actions */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative w-full md:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-500" />
            <Input
              type="text"
              placeholder="Rechercher un sponsor..."
              className="pl-8 bg-gray-800 border-gray-700 text-white"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          
          <div className="flex gap-2">
            {/* Quick Add Button */}
            <Dialog open={isQuickAddOpen} onOpenChange={setIsQuickAddOpen}>
              <DialogTrigger asChild>
                <Button className="bg-green-600 hover:bg-green-700">
                  <Zap className="h-4 w-4 mr-2" />
                  Ajouter rapidement
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-gray-900 text-white border-gray-800">
                <DialogHeader>
                  <DialogTitle>Ajouter un sponsor rapidement</DialogTitle>
                  <DialogDescription>
                    Saisissez uniquement le nom, le prompt IA et le logo. Le sponsor sera automatiquement ajouté aux listes "Prompts" et "Logos".
                  </DialogDescription>
                </DialogHeader>
                <QuickAddSponsorForm
                  onSubmit={quickAddSponsorMutation.mutate}
                  isSubmitting={quickAddSponsorMutation.isPending}
                />
              </DialogContent>
            </Dialog>
            
            {/* Complete Add Button */}
            <Dialog open={isAddSponsorOpen} onOpenChange={setIsAddSponsorOpen}>
              <DialogTrigger asChild>
                <Button className="bg-blue-600 hover:bg-blue-700">
                  <Plus className="h-4 w-4 mr-2" />
                  Créer un sponsor
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-gray-900 text-white border-gray-800 max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Créer un nouveau sponsor</DialogTitle>
                  <DialogDescription>
                    Remplissez tous les détails du sponsor, y compris les critères d'acceptation des vidéos.
                  </DialogDescription>
                </DialogHeader>
                <SponsorForm
                  onSubmit={addSponsorMutation.mutate}
                  isSubmitting={addSponsorMutation.isPending}
                />
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Sponsors Table */}
        <Card className="border border-gray-800 bg-gray-900/50">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-white">Sponsors</CardTitle>
            <CardDescription>
              Gérez les sponsors et leurs campagnes de monétisation. Les prompts IA et logos sont automatiquement synchronisés avec leurs pages respectives.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as "active" | "archived")}>
              <TabsList className="mb-4">
                <TabsTrigger value="active" className="flex items-center">
                  <Building className="mr-2 h-4 w-4" />
                  Actifs
                  <Badge variant="outline" className="ml-2 bg-green-500/10 text-green-500 border-green-500/20">
                    {sponsors?.filter((s: any) => s.active).length || 0}
                  </Badge>
                </TabsTrigger>
                <TabsTrigger value="archived" className="flex items-center">
                  <Archive className="mr-2 h-4 w-4" />
                  Archives
                  <Badge variant="outline" className="ml-2 bg-amber-500/10 text-amber-500 border-amber-500/20">
                    {sponsors?.filter((s: any) => !s.active).length || 0}
                  </Badge>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="active" className="space-y-4">
                {isLoading ? (
                  <div className="space-y-2">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="flex items-center justify-between py-4">
                        <div className="flex items-center space-x-4">
                          <Skeleton className="h-12 w-12 rounded bg-gray-800" />
                          <div className="space-y-2">
                            <Skeleton className="h-4 w-32 bg-gray-800" />
                            <Skeleton className="h-3 w-24 bg-gray-800" />
                          </div>
                        </div>
                        <Skeleton className="h-8 w-24 bg-gray-800" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-gray-800 hover:bg-gray-800/50">
                          <TableHead className="text-gray-400">Sponsor</TableHead>
                          <TableHead className="text-gray-400">Statut</TableHead>
                          <TableHead className="text-gray-400 text-right">Vidéos</TableHead>
                          <TableHead className="text-gray-400 text-right">Vues</TableHead>
                          <TableHead className="text-gray-400 text-right">Gains</TableHead>
                          <TableHead className="text-gray-400 text-right">Campagnes</TableHead>
                          <TableHead className="text-gray-400 text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredSponsors.map((sponsor: SponsorSummary) => (
                          <TableRow key={sponsor.id} className="border-gray-800 hover:bg-gray-800/50">
                            <TableCell className="font-medium">
                              <div className="flex items-center space-x-3">
                                <div className="h-10 w-10 rounded bg-gray-800 flex items-center justify-center overflow-hidden">
                                  {sponsor.logoUrl ? (
                                    <img
                                      src={sponsor.logoUrl}
                                      alt={sponsor.name}
                                      className="h-full w-full object-contain"
                                    />
                                  ) : (
                                    <Building className="h-5 w-5 text-gray-400" />
                                  )}
                                </div>
                                <div>
                                  <p className="text-white">{sponsor.name}</p>
                                  <p className="text-xs text-gray-400">ID: {sponsor.id}</p>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              {sponsor.active ? (
                                <Badge className="bg-green-500/20 text-green-500 border-green-500/20">
                                  Actif
                                </Badge>
                              ) : (
                                <Badge className="bg-gray-500/20 text-gray-400 border-gray-500/20">
                                  Inactif
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-right">{sponsor.videosGenerated}</TableCell>
                            <TableCell className="text-right">
                              {(sponsor.totalViews / 1000000).toFixed(1)}M
                            </TableCell>
                            <TableCell className="text-right">
                              {(sponsor.totalEarnings / 1000).toFixed(1)}K€
                            </TableCell>
                            <TableCell className="text-right">
                              {sponsor.activeCampaigns > 0 ? (
                                <Badge className="bg-blue-500/20 text-blue-500 border-blue-500/20">
                                  {sponsor.activeCampaigns}
                                </Badge>
                              ) : (
                                <span className="text-gray-400">-</span>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon">
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent className="bg-gray-800 border-gray-700 text-white">
                                  <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                  <DropdownMenuSeparator className="bg-gray-700" />
                                  <DropdownMenuItem
                                    className="hover:bg-gray-700 cursor-pointer"
                                    onClick={() => {
                                      const usdPerMillion = (sponsor as any).cpmThousandCents !== undefined && (sponsor as any).cpmThousandCents !== null
                                        ? (sponsor as any).cpmThousandCents * 10
                                        : Math.round(((sponsor as any).payoutPerMillion || 0) / 100);
                                      setSelectedSponsor({ ...(sponsor as unknown as Brand), payoutPerMillion: usdPerMillion });
                                      setIsEditSponsorOpen(true);
                                    }}
                                  >
                                    <Edit className="h-4 w-4 mr-2" />
                                    Modifier
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    className={`hover:bg-gray-700 cursor-pointer ${sponsor.active ? 'text-amber-500 focus:text-amber-500' : 'text-green-500 focus:text-green-500'}`}
                                    onClick={() => {
                                      setSelectedSponsor(sponsor as unknown as Brand);
                                      if (sponsor.active) {
                                        setIsArchiveModalOpen(true);
                                      } else {
                                        setIsUnarchiveModalOpen(true);
                                      }
                                    }}
                                  >
                                    {sponsor.active ? (
                                      <>
                                        <Archive className="h-4 w-4 mr-2" />
                                        Archiver
                                      </>
                                    ) : (
                                      <>
                                        <RefreshCw className="h-4 w-4 mr-2" />
                                        Désarchiver
                                      </>
                                    )}
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    className="hover:bg-gray-700 cursor-pointer text-blue-500 focus:text-blue-500"
                                    onClick={() => {
                                      setSelectedSponsor(sponsor as unknown as Brand);
                                      setIsGenerateCodeModalOpen(true);
                                    }}
                                  >
                                    <Key className="h-4 w-4 mr-2" />
                                    Générer un code
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    className="hover:bg-gray-700 cursor-pointer text-red-500 focus:text-red-500"
                                    onClick={() => {
                                      setSelectedSponsor(sponsor as unknown as Brand);
                                      setIsArchiveModalOpen(true); // Ouvrir la modale d'archivage au lieu de la suppression
                                    }}
                                  >
                                    <Archive className="h-4 w-4 mr-2" />
                                    Archiver
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="archived" className="space-y-4">
                {isLoading ? (
                  <div className="space-y-2">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="flex items-center justify-between py-4">
                        <div className="flex items-center space-x-4">
                          <Skeleton className="h-12 w-12 rounded bg-gray-800" />
                          <div className="space-y-2">
                            <Skeleton className="h-4 w-32 bg-gray-800" />
                            <Skeleton className="h-3 w-24 bg-gray-800" />
                          </div>
                        </div>
                        <Skeleton className="h-8 w-24 bg-gray-800" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-gray-800 hover:bg-gray-800/50">
                          <TableHead className="text-gray-400">Sponsor</TableHead>
                          <TableHead className="text-gray-400">Statut</TableHead>
                          <TableHead className="text-gray-400 text-right">Vidéos</TableHead>
                          <TableHead className="text-gray-400 text-right">Vues</TableHead>
                          <TableHead className="text-gray-400 text-right">Gains</TableHead>
                          <TableHead className="text-gray-400 text-right">Campagnes</TableHead>
                          <TableHead className="text-gray-400 text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredSponsors.map((sponsor: SponsorSummary) => (
                          <TableRow key={sponsor.id} className="border-gray-800 hover:bg-gray-800/50">
                            <TableCell className="font-medium">
                              <div className="flex items-center space-x-3">
                                <div className="h-10 w-10 rounded bg-gray-800 flex items-center justify-center overflow-hidden">
                                  {sponsor.logoUrl ? (
                                    <img
                                      src={sponsor.logoUrl}
                                      alt={sponsor.name}
                                      className="h-full w-full object-contain"
                                    />
                                  ) : (
                                    <Building className="h-5 w-5 text-gray-400" />
                                  )}
                                </div>
                                <div>
                                  <p className="text-white">{sponsor.name}</p>
                                  <p className="text-xs text-gray-400">ID: {sponsor.id}</p>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              {sponsor.active ? (
                                <Badge className="bg-green-500/20 text-green-500 border-green-500/20">
                                  Actif
                                </Badge>
                              ) : (
                                <Badge className="bg-gray-500/20 text-gray-400 border-gray-500/20">
                                  Inactif
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-right">{sponsor.videosGenerated}</TableCell>
                            <TableCell className="text-right">
                              {(sponsor.totalViews / 1000000).toFixed(1)}M
                            </TableCell>
                            <TableCell className="text-right">
                              {(sponsor.totalEarnings / 1000).toFixed(1)}K€
                            </TableCell>
                            <TableCell className="text-right">
                              {sponsor.activeCampaigns > 0 ? (
                                <Badge className="bg-blue-500/20 text-blue-500 border-blue-500/20">
                                  {sponsor.activeCampaigns}
                                </Badge>
                              ) : (
                                <span className="text-gray-400">-</span>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon">
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent className="bg-gray-800 border-gray-700 text-white">
                                  <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                  <DropdownMenuSeparator className="bg-gray-700" />
                                  <DropdownMenuItem
                                    className="hover:bg-gray-700 cursor-pointer"
                                    onClick={() => {
                                      const usdPerMillion = (sponsor as any).cpmThousandCents !== undefined && (sponsor as any).cpmThousandCents !== null
                                        ? (sponsor as any).cpmThousandCents * 10
                                        : Math.round(((sponsor as any).payoutPerMillion || 0) / 100);
                                      setSelectedSponsor({ ...(sponsor as unknown as Brand), payoutPerMillion: usdPerMillion });
                                      setIsEditSponsorOpen(true);
                                    }}
                                  >
                                    <Edit className="h-4 w-4 mr-2" />
                                    Modifier
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    className={`hover:bg-gray-700 cursor-pointer ${sponsor.active ? 'text-amber-500 focus:text-amber-500' : 'text-green-500 focus:text-green-500'}`}
                                    onClick={() => {
                                      setSelectedSponsor(sponsor as unknown as Brand);
                                      if (sponsor.active) {
                                        setIsArchiveModalOpen(true);
                                      } else {
                                        setIsUnarchiveModalOpen(true);
                                      }
                                    }}
                                  >
                                    {sponsor.active ? (
                                      <>
                                        <Archive className="h-4 w-4 mr-2" />
                                        Archiver
                                      </>
                                    ) : (
                                      <>
                                        <RefreshCw className="h-4 w-4 mr-2" />
                                        Désarchiver
                                      </>
                                    )}
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    className="hover:bg-gray-700 cursor-pointer text-blue-500 focus:text-blue-500"
                                    onClick={() => {
                                      setSelectedSponsor(sponsor as unknown as Brand);
                                      setIsGenerateCodeModalOpen(true);
                                    }}
                                  >
                                    <Key className="h-4 w-4 mr-2" />
                                    Générer un code
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    className="hover:bg-gray-700 cursor-pointer text-red-500 focus:text-red-500"
                                    onClick={() => {
                                      setSelectedSponsor(sponsor as unknown as Brand);
                                      setIsArchiveModalOpen(true); // Ouvrir la modale d'archivage au lieu de la suppression
                                    }}
                                  >
                                    <Archive className="h-4 w-4 mr-2" />
                                    Archiver
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>

      {/* Edit Sponsor Dialog */}
      <Dialog open={isEditSponsorOpen} onOpenChange={setIsEditSponsorOpen}>
        <DialogContent className="bg-gray-900 text-white border-gray-800 max-w-2xl">
          <DialogHeader>
            <DialogTitle>Modifier le sponsor</DialogTitle>
            <DialogDescription>
              Modifiez les informations du sponsor {selectedSponsor?.name}.
            </DialogDescription>
          </DialogHeader>
          {selectedSponsor && (
            <SponsorForm
              initialData={selectedSponsor}
              onSubmit={(data: Partial<Brand>) => updateSponsorMutation.mutate({ id: selectedSponsor.id, data })}
              isSubmitting={updateSponsorMutation.isPending}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteConfirmOpen} onOpenChange={setIsDeleteConfirmOpen}>
        <DialogContent className="bg-gray-900 text-white border-gray-800">
          <DialogHeader>
            <DialogTitle className="flex items-center text-red-500">
              <AlertTriangle className="h-5 w-5 mr-2" />
              Confirmer la suppression
            </DialogTitle>
            <DialogDescription>
              Êtes-vous sûr de vouloir supprimer le sponsor {selectedSponsor?.name} ?
              Cette action supprimera également son prompt IA et son logo. Cette action est irréversible.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-between mt-4">
            <Button
              variant="outline"
              className="border-gray-700 hover:bg-gray-800"
              onClick={() => setIsDeleteConfirmOpen(false)}
            >
              <X className="h-4 w-4 mr-2" />
              Annuler
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteSponsorMutation.mutate(selectedSponsor?.id || 0)}
              disabled={deleteSponsorMutation.isPending}
            >
              {deleteSponsorMutation.isPending ? (
                <span className="flex items-center">
                  <Skeleton className="h-4 w-4 rounded-full mr-2" />
                  Suppression...
                </span>
              ) : (
                <>
                  <Trash className="h-4 w-4 mr-2" />
                  Supprimer définitivement
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modale de réassignation */}
      <AlertDialog open={isReassignModalOpen} onOpenChange={setIsReassignModalOpen}>
        <AlertDialogContent className="bg-gray-900 text-white border-gray-800">
          <AlertDialogHeader>
            <AlertDialogTitle>Ce sponsor a des vidéos liées</AlertDialogTitle>
            <AlertDialogDescription>
              {referenceDetails && (
                <div className="space-y-2 text-gray-300">
                  <p>Le sponsor <strong>{selectedSponsor?.name}</strong> est lié à:</p>
                  <ul className="list-disc pl-5 space-y-1">
                    <li>{referenceDetails.videosCount} vidéos</li>
                    <li>{referenceDetails.publishedVideosCount} vidéos publiées</li>
                  </ul>
                  <p className="mt-4">Vous devez soit archiver ce sponsor, soit réassigner ses vidéos à un autre sponsor avant de le supprimer.</p>
                </div>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="my-4 space-y-4">
            <div className="space-y-2">
              <Label>Réassigner les vidéos à un autre sponsor</Label>
              <Select onValueChange={(value) => setTargetBrandId(Number(value))}>
                <SelectTrigger className="bg-gray-800 border-gray-700">
                  <SelectValue placeholder="Sélectionner un sponsor" />
                </SelectTrigger>
                <SelectContent className="bg-gray-800 border-gray-700 text-white">
                  {sponsors
                    ?.filter((sponsor: SponsorSummary) => sponsor.id !== selectedSponsor?.id)
                    .map((sponsor: SponsorSummary) => (
                      <SelectItem key={sponsor.id} value={sponsor.id.toString()}>
                        {sponsor.name}
                      </SelectItem>
                    ))
                  }
                </SelectContent>
              </Select>
            </div>
          </div>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel className="bg-gray-800 hover:bg-gray-700 border-gray-700 text-white">
              Annuler
            </AlertDialogCancel>
            <Button
              onClick={handleArchiveSponsor}
              variant="outline"
              className="border-amber-500 text-amber-500 hover:bg-amber-500/20"
              disabled={archiveSponsorMutation.isPending}
            >
              {archiveSponsorMutation.isPending ? (
                <span className="flex items-center">
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Archivage...
                </span>
              ) : (
                <span className="flex items-center">
                  <Archive className="h-4 w-4 mr-2" />
                  Archiver
                </span>
              )}
            </Button>
            <Button
              onClick={handleReassignSponsor}
              className="bg-blue-600 hover:bg-blue-700"
              disabled={!targetBrandId || reassignSponsorMutation.isPending}
            >
              {reassignSponsorMutation.isPending ? (
                <span className="flex items-center">
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Réassignation...
                </span>
              ) : (
                <span className="flex items-center">
                  <ArrowRightLeft className="h-4 w-4 mr-2" />
                  Réassigner
                </span>
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Modale d'archivage */}
      <AlertDialog open={isArchiveModalOpen} onOpenChange={setIsArchiveModalOpen}>
        <AlertDialogContent className="bg-gray-900 text-white border-gray-800">
          <AlertDialogHeader>
            <AlertDialogTitle>Archiver le sponsor</AlertDialogTitle>
            <AlertDialogDescription>
              Le sponsor <strong>{selectedSponsor?.name}</strong> sera désactivé et ses codes d'accès au portail seront révoqués.
              Il ne sera plus disponible pour les créateurs, mais toutes les vidéos existantes resteront liées.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-gray-800 hover:bg-gray-700 border-gray-700 text-white">
              Annuler
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleArchiveSponsor}
              className="bg-amber-600 hover:bg-amber-700 text-white"
            >
              {archiveSponsorMutation.isPending ? (
                <span className="flex items-center">
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Archivage...
                </span>
              ) : (
                <span className="flex items-center">
                  <Archive className="h-4 w-4 mr-2" />
                  Confirmer l'archivage
                </span>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Modale de désarchivage */}
      <AlertDialog open={isUnarchiveModalOpen} onOpenChange={setIsUnarchiveModalOpen}>
        <AlertDialogContent className="bg-gray-900 text-white border-gray-800">
          <AlertDialogHeader>
            <AlertDialogTitle>Désarchiver ce sponsor?</AlertDialogTitle>
            <AlertDialogDescription>
              {selectedSponsor && (
                <div className="space-y-2 text-gray-300">
                  <p>Le sponsor <strong>{selectedSponsor.name}</strong> sera à nouveau visible pour les créateurs et pourra être utilisé pour les vidéos.</p>
                </div>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel className="bg-gray-800 hover:bg-gray-700 border-gray-700 text-white">
              Annuler
            </AlertDialogCancel>
            <Button
              onClick={handleUnarchiveSponsor}
              className="bg-green-600 hover:bg-green-700"
              disabled={unarchiveSponsorMutation.isPending}
            >
              {unarchiveSponsorMutation.isPending ? (
                <span className="flex items-center">
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Désarchivage...
                </span>
              ) : (
                <span className="flex items-center">
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Désarchiver
                </span>
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Modale de génération de code */}
      <AlertDialog open={isGenerateCodeModalOpen} onOpenChange={setIsGenerateCodeModalOpen}>
        <AlertDialogContent className="bg-gray-900 text-white border-gray-800">
          <AlertDialogHeader>
            <AlertDialogTitle>Générer un nouveau code d'accès?</AlertDialogTitle>
            <AlertDialogDescription>
              {selectedSponsor && (
                <div className="space-y-2 text-gray-300">
                  <p>Un nouveau code d'accès sera généré pour le sponsor <strong>{selectedSponsor.name}</strong>.</p>
                  <p>Ce code permettra d'accéder au portail sponsor pour visualiser les statistiques des vidéos.</p>
                </div>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel className="bg-gray-800 hover:bg-gray-700 border-gray-700 text-white">
              Annuler
            </AlertDialogCancel>
            <Button
              onClick={handleGenerateCode}
              className="bg-blue-600 hover:bg-blue-700"
              disabled={generateCodeMutation.isPending}
            >
              {generateCodeMutation.isPending ? (
                <span className="flex items-center">
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Génération...
                </span>
              ) : (
                <span className="flex items-center">
                  <Key className="h-4 w-4 mr-2" />
                  Générer
                </span>
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Modale d'affichage du code généré */}
      <Dialog open={isCodeDisplayModalOpen} onOpenChange={setIsCodeDisplayModalOpen}>
        <DialogContent className="bg-gray-900 text-white border-gray-800">
          <DialogHeader>
            <DialogTitle>Code d'accès généré</DialogTitle>
            <DialogDescription>
              Partagez ce code avec le sponsor pour lui permettre d'accéder au portail.
            </DialogDescription>
          </DialogHeader>
          <div className="my-4 p-4 bg-gray-800 rounded-md border border-gray-700">
            <div className="flex items-center justify-between">
              <code className="text-lg font-mono text-green-400">{generatedCode}</code>
              <Button
                variant="outline"
                size="icon"
                onClick={() => {
                  if (generatedCode) {
                    navigator.clipboard.writeText(generatedCode);
                    toast({
                      title: "Code copié",
                      description: "Le code d'accès a été copié dans le presse-papier",
                    });
                  }
                }}
                className="ml-2"
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <p className="text-sm text-gray-400 mt-2">
            Ce code expire dans 90 jours. Le sponsor pourra accéder au portail à l'adresse <span className="font-mono text-blue-400">/sponsor/login</span>
          </p>
          <DialogFooter>
            <Button onClick={() => setIsCodeDisplayModalOpen(false)}>Fermer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
} 