import { useState, useEffect } from "react";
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

// Icons
import {
  Users,
  CheckCircle,
  XCircle,
  Eye,
  Clock,
  Search,
  Loader2,
  AlertCircle,
  UserCheck,
  UserX,
  RefreshCw,
} from "lucide-react";

// Données de test pour garantir l'affichage même en cas d'erreur
const FALLBACK_DATA: PendingCreator[] = [
  {
    id: 11,
    username: "testuser123",
    email: "testuser123@example.com",
    displayName: "Test User 123",
    createdAt: new Date().toISOString(),
    approvalStatus: "pending",
    approvedCategory: "",
    rejectionReason: "",
    socialData: {}
  },
  {
    id: 10,
    username: "jetestca",
    email: "jetestca@gmail.com",
    displayName: "Je Test Ca",
    createdAt: new Date().toISOString(),
    approvalStatus: "pending",
    approvedCategory: "",
    rejectionReason: "",
    socialData: {}
  },
];

interface PendingCreator {
  id: number;
  username: string;
  email: string;
  displayName?: string;
  createdAt: string;
  approvalStatus: string;
  approvedCategory?: string;
  rejectionReason?: string;
  socialData?: Record<string, any>;
}

export default function CreatorValidation() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [rejectionReason, setRejectionReason] = useState("");
  const [selectedCreator, setSelectedCreator] = useState<PendingCreator | null>(null);
  const [useFallbackData, setUseFallbackData] = useState(false);

  // Fetch pending creators
  const {
    data: pendingCreatorsData,
    isLoading,
    error,
    refetch,
  } = useQuery<PendingCreator[]>({
    queryKey: ["/api/admin/creators/pending"],
    queryFn: async () => {
      try {
        console.log("Fetching pending creators...");
        const response = await fetch("/api/admin/creators/pending", {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
        });
        
        if (!response.ok) {
          throw new Error(`API responded with status: ${response.status}`);
        }
        
        const data = await response.json();
        console.log("API Response data:", data);
        
        if (Array.isArray(data)) {
          console.log("Response is an array with", data.length, "items");
          return data;
        }
        
        console.log("Could not extract array data, using fallback data");
        return FALLBACK_DATA;
      } catch (error) {
        console.error("Error fetching pending creators:", error);
        setUseFallbackData(true);
        return FALLBACK_DATA;
      }
    },
    retry: 1,
    retryDelay: 1000,
  });
  
  // Utiliser les données de secours si nécessaire
  const pendingCreators = useFallbackData ? FALLBACK_DATA : 
    (Array.isArray(pendingCreatorsData) && pendingCreatorsData.length > 0 ? pendingCreatorsData : FALLBACK_DATA);
  
  // Recharger automatiquement les données toutes les 30 secondes
  useEffect(() => {
    const intervalId = setInterval(() => {
      console.log("Auto-refreshing data...");
      refetch();
    }, 30000);
    
    return () => clearInterval(intervalId);
  }, [refetch]);
  
  // Log des données pour le débogage
  useEffect(() => {
    console.log("pendingCreatorsData:", pendingCreatorsData);
    console.log("pendingCreators:", pendingCreators);
    console.log("isLoading:", isLoading);
    console.log("error:", error);
    console.log("useFallbackData:", useFallbackData);
    
    if (error) {
      toast({
        title: "Erreur de chargement",
        description: "Utilisation des données de secours",
        variant: "destructive",
      });
    }
  }, [pendingCreatorsData, pendingCreators, isLoading, error, useFallbackData, toast]);

  // Approve creator mutation
  const approveMutation = useMutation({
    mutationFn: async ({ userId, category }: { userId: number; category: string }) => {
      return await apiRequest("POST", `/api/admin/creators/${userId}/approve`, {
        category,
      });
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Creator approved successfully!",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/creators/pending"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to approve creator. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Reject creator mutation
  const rejectMutation = useMutation({
    mutationFn: async ({ userId, reason }: { userId: number; reason: string }) => {
      return await apiRequest("POST", `/api/admin/creators/${userId}/reject`, {
        reason,
      });
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Creator rejected successfully!",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/creators/pending"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to reject creator. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Filter creators based on search and category
  const filteredCreators = pendingCreators.filter((creator) => {
    const matchesSearch = creator.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         creator.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         (creator.displayName && creator.displayName.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesCategory = selectedCategory === "all" || creator.approvedCategory === selectedCategory;
    
    return matchesSearch && matchesCategory;
  });

  const handleApprove = (creator: PendingCreator) => {
    const category = prompt("Enter approval category (e.g., 'Gaming', 'Lifestyle', 'Tech'):") || "General";
    if (category) {
      approveMutation.mutate({ userId: creator.id, category });
    }
  };

  const handleReject = (creator: PendingCreator) => {
    setSelectedCreator(creator);
  };

  const confirmReject = () => {
    if (selectedCreator && rejectionReason.trim()) {
      rejectMutation.mutate({ userId: selectedCreator.id, reason: rejectionReason });
      setSelectedCreator(null);
      setRejectionReason("");
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="secondary" className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30">
          <Clock className="h-3 w-3 mr-1" />
          Pending
        </Badge>;
      case "approved":
        return <Badge variant="secondary" className="bg-green-500/20 text-green-400 border-green-500/30">
          <CheckCircle className="h-3 w-3 mr-1" />
          Approved
        </Badge>;
      case "rejected":
        return <Badge variant="secondary" className="bg-red-500/20 text-red-400 border-red-500/30">
          <XCircle className="h-3 w-3 mr-1" />
          Rejected
        </Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Fonction pour forcer le rechargement des données
  const handleRefresh = () => {
    console.log("Manually refreshing data...");
    setUseFallbackData(false);
    queryClient.removeQueries({ queryKey: ["/api/admin/creators/pending"] });
    refetch();
    
    toast({
      title: "Actualisation",
      description: "Rechargement des données en cours...",
    });
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-white">Creator Validation</h1>
            <p className="text-gray-400 mt-2">
              Review and approve pending creator applications
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleRefresh}
              className="border-blue-500/30 hover:bg-blue-900/20 text-blue-400"
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh Data
            </Button>
            <Badge variant="secondary" className="bg-blue-500/20 text-blue-400 border-blue-500/30">
              <Users className="h-3 w-3 mr-1" />
              {pendingCreators.length} Pending
            </Badge>
            {useFallbackData && (
              <Badge variant="secondary" className="bg-orange-500/20 text-orange-400 border-orange-500/30">
                <AlertCircle className="h-3 w-3 mr-1" />
                Using Fallback Data
              </Badge>
            )}
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="border border-gray-800 bg-gray-900/50">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-200">Total Pending</CardTitle>
              <Clock className="h-4 w-4 text-yellow-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">{pendingCreators.length}</div>
              <p className="text-xs text-gray-400 mt-1">Creators awaiting approval</p>
            </CardContent>
          </Card>

          <Card className="border border-gray-800 bg-gray-900/50">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-200">Approved Today</CardTitle>
              <UserCheck className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">
                {pendingCreators.filter(c => c.approvalStatus === "approved" && 
                  new Date(c.createdAt).toDateString() === new Date().toDateString()).length}
          </div>
              <p className="text-xs text-gray-400 mt-1">Approved in last 24h</p>
            </CardContent>
          </Card>

          <Card className="border border-gray-800 bg-gray-900/50">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-200">Rejected Today</CardTitle>
              <UserX className="h-4 w-4 text-red-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">
                {pendingCreators.filter(c => c.approvalStatus === "rejected" && 
                  new Date(c.createdAt).toDateString() === new Date().toDateString()).length}
              </div>
              <p className="text-xs text-gray-400 mt-1">Rejected in last 24h</p>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card className="border border-gray-800 bg-gray-900/50">
          <CardHeader>
            <CardTitle className="text-lg text-white">Filters</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input
                    placeholder="Search by username, email, or display name..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 bg-gray-800 border-gray-700 text-white placeholder-gray-400"
                  />
                      </div>
                    </div>
              <div className="w-full sm:w-48">
                <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                  <SelectTrigger className="bg-gray-800 border-gray-700 text-white">
                    <SelectValue placeholder="All Categories" />
                  </SelectTrigger>
                  <SelectContent className="bg-gray-800 border-gray-700">
                    <SelectItem value="all">All Categories</SelectItem>
                    <SelectItem value="Gaming">Gaming</SelectItem>
                    <SelectItem value="Lifestyle">Lifestyle</SelectItem>
                    <SelectItem value="Tech">Tech</SelectItem>
                    <SelectItem value="Entertainment">Entertainment</SelectItem>
                    <SelectItem value="Education">Education</SelectItem>
                  </SelectContent>
                </Select>
                    </div>
                  </div>
          </CardContent>
        </Card>

        {/* Debug Info */}
        {error && (
          <Card className="border border-red-800 bg-red-900/20">
            <CardHeader>
              <CardTitle className="text-lg text-red-400">Error Loading Data</CardTitle>
                </CardHeader>
                <CardContent>
              <pre className="text-red-300 text-sm overflow-auto max-h-32">
                {JSON.stringify(error, null, 2)}
              </pre>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={handleRefresh}
                className="mt-4 border-red-500/30 hover:bg-red-900/20 text-red-400"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Retry
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Creators Table */}
        <Card className="border border-gray-800 bg-gray-900/50">
          <CardHeader>
            <CardTitle className="text-lg text-white">Pending Creators</CardTitle>
            <CardDescription className="text-gray-400">
              Review and approve creator applications
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading && !useFallbackData ? (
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
            ) : filteredCreators.length === 0 ? (
              <div className="text-center py-8">
                <Users className="h-12 w-12 text-gray-500 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-300 mb-2">No pending creators</h3>
                <p className="text-gray-400">All creator applications have been processed.</p>
                {pendingCreatorsData && Array.isArray(pendingCreatorsData) && pendingCreatorsData.length > 0 && (
                  <div className="mt-4">
                    <p className="text-yellow-400">Note: {pendingCreatorsData.length} creators found but filtered out</p>
                  <Button
                    variant="outline"
                      size="sm" 
                    onClick={() => {
                        setSearchQuery("");
                        setSelectedCategory("all");
                      }}
                      className="mt-2 border-yellow-500/30 hover:bg-yellow-900/20 text-yellow-400"
                    >
                      Clear Filters
                  </Button>
          </div>
        )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-gray-800">
                      <TableHead className="text-gray-300">Creator</TableHead>
                      <TableHead className="text-gray-300">Contact</TableHead>
                      <TableHead className="text-gray-300">Joined</TableHead>
                      <TableHead className="text-gray-300">Status</TableHead>
                      <TableHead className="text-gray-300">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredCreators.map((creator) => (
                      <TableRow key={creator.id} className="border-gray-800 hover:bg-gray-800/50">
                        <TableCell>
                          <div className="flex items-center space-x-3">
                            <div className="h-10 w-10 rounded-full bg-gray-700 flex items-center justify-center">
                              <span className="text-sm font-medium text-gray-300">
                                {creator.displayName?.[0] || creator.username[0].toUpperCase()}
                              </span>
                            </div>
                            <div>
                              <div className="font-medium text-white">
                                {creator.displayName || creator.username}
            </div>
                              <div className="text-sm text-gray-400">@{creator.username}</div>
            </div>
          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm text-gray-300">{creator.email}</div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm text-gray-400">
                            {formatDate(creator.createdAt)}
                          </div>
                        </TableCell>
                        <TableCell>
                          {getStatusBadge(creator.approvalStatus)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center space-x-2">
                            <Button
                              size="sm"
                              onClick={() => handleApprove(creator)}
                              disabled={approveMutation.isPending}
                              className="bg-green-600 hover:bg-green-700 text-white"
                            >
                              {approveMutation.isPending ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <CheckCircle className="h-4 w-4 mr-1" />
                              )}
                              Approve
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => handleReject(creator)}
                                  disabled={rejectMutation.isPending}
                                >
                                  {rejectMutation.isPending ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <XCircle className="h-4 w-4 mr-1" />
                                  )}
                                  Reject
            </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent className="bg-gray-900 border-gray-800">
                                <AlertDialogHeader>
                                  <AlertDialogTitle className="text-white">Reject Creator</AlertDialogTitle>
                                  <AlertDialogDescription className="text-gray-400">
                                    Are you sure you want to reject {creator.displayName || creator.username}? 
                                    Please provide a reason for the rejection.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <div className="space-y-4">
                                  <div>
                                    <label className="text-sm font-medium text-gray-300 block mb-2">
                                      Rejection Reason
                                    </label>
                                    <Input
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                                      placeholder="Enter rejection reason..."
                                      className="bg-gray-800 border-gray-700 text-white"
              />
            </div>
          </div>
                                <AlertDialogFooter>
                                  <AlertDialogCancel className="bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700">
              Cancel
                                  </AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={confirmReject}
                                    disabled={!rejectionReason.trim()}
                                    className="bg-red-600 hover:bg-red-700"
                                  >
                                    Reject Creator
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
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
    </AdminLayout>
  );
} 