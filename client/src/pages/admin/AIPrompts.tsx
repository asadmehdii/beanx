import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import AdminLayout from "@/components/AdminLayout";

// UI Components
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

// Icons
import {
  FileText,
  Plus,
  Pencil,
  Trash,
  Search,
  Loader2,
  Check,
  X,
  Filter,
} from "lucide-react";

interface AiPrompt {
  id: number;
  brandId: number;
  prompt: string;
  isActive: boolean;
  type: string;
  createdAt: string;
  updatedAt: string;
  brandName?: string;
  brandLogo?: string;
}

interface Brand {
  id: number;
  name: string;
  logoUrl: string;
}

export default function AIPrompts() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [brandFilter, setBrandFilter] = useState<string>("all");
  const [isPromptDialogOpen, setIsPromptDialogOpen] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState<AiPrompt | null>(null);
  const [newPrompt, setNewPrompt] = useState({
    brandId: "",
    prompt: "",
    type: "validation",
    isActive: true,
  });
  const [promptToDelete, setPromptToDelete] = useState<number | null>(null);

  // Fetch AI prompts
  const {
    data: prompts = [],
    isLoading: isLoadingPrompts,
    error: promptsError,
  } = useQuery<AiPrompt[]>({
    queryKey: ["/api/admin/prompts"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/admin/prompts");
      return response.json();
    },
  });

  // Fetch brands for dropdown
  const {
    data: brands = [],
    isLoading: isLoadingBrands,
  } = useQuery<Brand[]>({
    queryKey: ["/api/brands"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/brands");
      return response.json();
    },
  });

  // Create prompt mutation
  const createPromptMutation = useMutation({
    mutationFn: async (data: { brandId: number; prompt: string; type: string; isActive: boolean }) => {
      return await apiRequest("POST", "/api/admin/prompts", data);
    },
    onSuccess: () => {
      toast({
        title: "Succès",
        description: "Le prompt IA a été créé avec succès.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/prompts"] });
      resetForm();
      setIsPromptDialogOpen(false);
    },
    onError: (error) => {
      toast({
        title: "Erreur",
        description: "Impossible de créer le prompt IA.",
        variant: "destructive",
      });
    },
  });

  // Update prompt mutation
  const updatePromptMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<AiPrompt> }) => {
      return await apiRequest("PUT", `/api/admin/prompts/${id}`, data);
    },
    onSuccess: () => {
      toast({
        title: "Succès",
        description: "Le prompt IA a été mis à jour avec succès.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/prompts"] });
      resetForm();
      setIsPromptDialogOpen(false);
    },
    onError: (error) => {
      toast({
        title: "Erreur",
        description: "Impossible de mettre à jour le prompt IA.",
        variant: "destructive",
      });
    },
  });

  // Delete prompt mutation
  const deletePromptMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest("DELETE", `/api/admin/prompts/${id}`);
    },
    onSuccess: () => {
      toast({
        title: "Succès",
        description: "Le prompt IA a été supprimé avec succès.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/prompts"] });
      setPromptToDelete(null);
    },
    onError: (error) => {
      toast({
        title: "Erreur",
        description: "Impossible de supprimer le prompt IA.",
        variant: "destructive",
      });
    },
  });

  // Filter prompts based on search and brand filter
  const filteredPrompts = prompts.filter((prompt) => {
    const matchesSearch = 
      prompt.prompt.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (prompt.brandName && prompt.brandName.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesBrand = brandFilter === "all" || prompt.brandId.toString() === brandFilter;
    
    return matchesSearch && matchesBrand;
  });

  // Reset form
  const resetForm = () => {
    setNewPrompt({
      brandId: "",
      prompt: "",
      type: "validation",
      isActive: true,
    });
    setEditingPrompt(null);
  };

  // Handle opening edit dialog
  const handleEdit = (prompt: AiPrompt) => {
    setEditingPrompt(prompt);
    setNewPrompt({
      brandId: prompt.brandId.toString(),
      prompt: prompt.prompt,
      type: prompt.type,
      isActive: prompt.isActive,
    });
    setIsPromptDialogOpen(true);
  };

  // Handle form submission
  const handleSubmit = () => {
    if (!newPrompt.brandId || !newPrompt.prompt) {
      toast({
        title: "Erreur",
        description: "Veuillez remplir tous les champs obligatoires.",
        variant: "destructive",
      });
      return;
    }

    if (editingPrompt) {
      updatePromptMutation.mutate({
        id: editingPrompt.id,
        data: {
          prompt: newPrompt.prompt,
          type: newPrompt.type,
          isActive: newPrompt.isActive,
        },
      });
    } else {
      createPromptMutation.mutate({
        brandId: parseInt(newPrompt.brandId),
        prompt: newPrompt.prompt,
        type: newPrompt.type,
        isActive: newPrompt.isActive
      });
    }
  };

  // Format date
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("fr-FR", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Get unique brands from prompts for filter
  const uniqueBrands = Array.from(new Set(prompts.map((p) => p.brandId)))
    .map((brandId) => {
      const brand = prompts.find((p) => p.brandId === brandId);
      return {
        id: brandId,
        name: brand?.brandName || `Brand ${brandId}`,
      };
    });

  return (
    <AdminLayout title="Prompts IA">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-white">Prompts IA</h1>
            <p className="text-gray-400 mt-2">
              Gérez les prompts IA associés aux sponsors pour la validation des vidéos
            </p>
          </div>
          <Button
            onClick={() => {
              resetForm();
              setIsPromptDialogOpen(true);
            }}
            className="bg-blue-600 hover:bg-blue-700"
          >
            <Plus className="h-4 w-4 mr-2" />
            Nouveau Prompt
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="border border-gray-800 bg-gray-900/50">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-200">Total Prompts</CardTitle>
              <FileText className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">{prompts.length}</div>
              <p className="text-xs text-gray-400 mt-1">Prompts IA configurés</p>
            </CardContent>
          </Card>

          <Card className="border border-gray-800 bg-gray-900/50">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-200">Prompts Actifs</CardTitle>
              <Check className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">
                {prompts.filter(p => p.isActive).length}
              </div>
              <p className="text-xs text-gray-400 mt-1">Prompts actuellement actifs</p>
            </CardContent>
          </Card>

          <Card className="border border-gray-800 bg-gray-900/50">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-200">Sponsors</CardTitle>
              <Filter className="h-4 w-4 text-purple-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">
                {uniqueBrands.length}
              </div>
              <p className="text-xs text-gray-400 mt-1">Sponsors avec prompts configurés</p>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card className="border border-gray-800 bg-gray-900/50">
          <CardHeader>
            <CardTitle className="text-lg text-white">Filtres</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input
                    placeholder="Rechercher par prompt ou sponsor..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 bg-gray-800 border-gray-700 text-white placeholder-gray-400"
                  />
                </div>
              </div>
              <div className="w-full sm:w-48">
                <Select value={brandFilter} onValueChange={setBrandFilter}>
                  <SelectTrigger className="bg-gray-800 border-gray-700 text-white">
                    <SelectValue placeholder="Tous les sponsors" />
                  </SelectTrigger>
                  <SelectContent className="bg-gray-800 border-gray-700">
                    <SelectItem value="all">Tous les sponsors</SelectItem>
                    {uniqueBrands.map((brand) => (
                      <SelectItem key={brand.id} value={brand.id.toString()}>
                        {brand.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Prompts Table */}
        <Card className="border border-gray-800 bg-gray-900/50">
          <CardHeader>
            <CardTitle className="text-lg text-white">Prompts IA</CardTitle>
            <CardDescription className="text-gray-400">
              Liste des prompts IA configurés pour les sponsors
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingPrompts ? (
              <div className="space-y-4">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="flex items-center space-x-4">
                    <Skeleton className="h-12 w-12 rounded-full" />
                    <div className="space-y-2 flex-1">
                      <Skeleton className="h-4 w-1/4" />
                      <Skeleton className="h-3 w-1/3" />
                    </div>
                    <Skeleton className="h-8 w-20" />
                  </div>
                ))}
              </div>
            ) : promptsError ? (
              <div className="text-center py-8">
                <p className="text-red-400">Erreur lors du chargement des prompts</p>
              </div>
            ) : filteredPrompts.length === 0 ? (
              <div className="text-center py-8">
                <FileText className="h-12 w-12 text-gray-500 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-300 mb-2">Aucun prompt trouvé</h3>
                <p className="text-gray-400">Aucun prompt ne correspond à vos critères de recherche.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-gray-800">
                      <TableHead className="text-gray-300">Sponsor</TableHead>
                      <TableHead className="text-gray-300">Prompt</TableHead>
                      <TableHead className="text-gray-300">Type</TableHead>
                      <TableHead className="text-gray-300">Statut</TableHead>
                      <TableHead className="text-gray-300">Date de création</TableHead>
                      <TableHead className="text-gray-300">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPrompts.map((prompt) => (
                      <TableRow key={prompt.id} className="border-gray-800 hover:bg-gray-800/50">
                        <TableCell>
                          <div className="flex items-center space-x-3">
                            {prompt.brandLogo ? (
                              <img
                                src={prompt.brandLogo}
                                alt={prompt.brandName}
                                className="h-8 w-8 rounded object-contain bg-white/10 p-1"
                              />
                            ) : (
                              <div className="h-8 w-8 rounded bg-gray-700 flex items-center justify-center">
                                <span className="text-sm font-medium text-gray-300">
                                  {prompt.brandName?.[0] || "B"}
                                </span>
                              </div>
                            )}
                            <span className="text-white">{prompt.brandName || `Sponsor #${prompt.brandId}`}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="max-w-md truncate text-gray-300">
                            {prompt.prompt}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              prompt.type === "validation"
                                ? "bg-blue-900/20 text-blue-400 border-blue-500/30"
                                : "bg-purple-900/20 text-purple-400 border-purple-500/30"
                            }
                          >
                            {prompt.type === "validation" ? "Validation" : prompt.type}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {prompt.isActive ? (
                            <Badge className="bg-green-900/20 text-green-400 border-green-500/30">
                              <Check className="h-3 w-3 mr-1" />
                              Actif
                            </Badge>
                          ) : (
                            <Badge className="bg-gray-800/50 text-gray-400 border-gray-600/30">
                              <X className="h-3 w-3 mr-1" />
                              Inactif
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="text-sm text-gray-400">
                            {formatDate(prompt.createdAt)}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center space-x-2">
                            <Button
                              size="sm"
                              variant="outline"
                              className="border-blue-500/30 hover:bg-blue-900/20 text-blue-400"
                              onClick={() => handleEdit(prompt)}
                            >
                              <Pencil className="h-3 w-3 mr-1" />
                              Modifier
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="border-red-500/30 hover:bg-red-900/20 text-red-400"
                              onClick={() => setPromptToDelete(prompt.id)}
                            >
                              <Trash className="h-3 w-3 mr-1" />
                              Supprimer
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create/Edit Prompt Dialog */}
      <Dialog open={isPromptDialogOpen} onOpenChange={setIsPromptDialogOpen}>
        <DialogContent className="bg-gray-900 border-gray-800 text-white max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingPrompt ? "Modifier le prompt IA" : "Créer un nouveau prompt IA"}
            </DialogTitle>
            <DialogDescription className="text-gray-400">
              {editingPrompt
                ? "Modifiez les détails du prompt IA existant."
                : "Créez un nouveau prompt IA pour un sponsor."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="brandId">Sponsor</Label>
              <Select
                value={newPrompt.brandId}
                onValueChange={(value) => setNewPrompt({ ...newPrompt, brandId: value })}
                disabled={!!editingPrompt}
              >
                <SelectTrigger className="bg-gray-800 border-gray-700 text-white">
                  <SelectValue placeholder="Sélectionnez un sponsor" />
                </SelectTrigger>
                <SelectContent className="bg-gray-800 border-gray-700">
                  {isLoadingBrands ? (
                    <SelectItem value="loading" disabled>
                      Chargement des sponsors...
                    </SelectItem>
                  ) : (
                    brands?.map((brand) => (
                      <SelectItem key={brand.id} value={brand.id.toString()}>
                        {brand.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="type">Type de prompt</Label>
              <Select
                value={newPrompt.type}
                onValueChange={(value) => setNewPrompt({ ...newPrompt, type: value })}
              >
                <SelectTrigger className="bg-gray-800 border-gray-700 text-white">
                  <SelectValue placeholder="Sélectionnez un type" />
                </SelectTrigger>
                <SelectContent className="bg-gray-800 border-gray-700">
                  <SelectItem value="validation">Validation</SelectItem>
                  <SelectItem value="content-generation">Génération de contenu</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="prompt">Prompt IA</Label>
              <Textarea
                id="prompt"
                value={newPrompt.prompt}
                onChange={(e) => setNewPrompt({ ...newPrompt, prompt: e.target.value })}
                placeholder="Entrez le prompt IA..."
                className="bg-gray-800 border-gray-700 text-white h-32"
              />
            </div>
            <div className="flex items-center space-x-2">
              <Switch
                id="isActive"
                checked={newPrompt.isActive}
                onCheckedChange={(checked) => setNewPrompt({ ...newPrompt, isActive: checked })}
              />
              <Label htmlFor="isActive">Prompt actif</Label>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                resetForm();
                setIsPromptDialogOpen(false);
              }}
              className="border-gray-700 text-gray-300 hover:bg-gray-800"
            >
              Annuler
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={createPromptMutation.isPending || updatePromptMutation.isPending}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {(createPromptMutation.isPending || updatePromptMutation.isPending) && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              {editingPrompt ? "Mettre à jour" : "Créer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={promptToDelete !== null} onOpenChange={() => setPromptToDelete(null)}>
        <AlertDialogContent className="bg-gray-900 border-gray-800 text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Êtes-vous sûr ?</AlertDialogTitle>
            <AlertDialogDescription className="text-gray-400">
              Cette action est irréversible. Le prompt IA sera définitivement supprimé.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              className="border-gray-700 text-gray-300 hover:bg-gray-800"
              onClick={() => setPromptToDelete(null)}
            >
              Annuler
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={() => {
                if (promptToDelete !== null) {
                  deletePromptMutation.mutate(promptToDelete);
                }
              }}
              disabled={deletePromptMutation.isPending}
            >
              {deletePromptMutation.isPending && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
} 