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
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

// Icons
import {
  Users,
  Search,
  MoreHorizontal,
  Eye,
  Ban,
  AlertTriangle,
  CheckCircle,
  ExternalLink,
  Clock,
  ArrowUpDown,
  Filter,
  User,
  Shield,
  Video,
  DollarSign,
  Calendar,
} from "lucide-react";

// Types
interface UserManagementSummary {
  id: number;
  username: string;
  email: string;
  displayName: string | null;
  status: string;
  createdAt: string;
  totalVideos: number;
  totalEarnings: number;
  stripeAccountId: string | null;
  kycStatus: string;
  fraudFlags: number;
}

// User Status Badge Component
const UserStatusBadge = ({ status }: { status: string }) => {
  switch (status) {
    case "active":
      return (
        <Badge className="bg-green-500/20 text-green-500 border-green-500/20">
          <CheckCircle className="h-3 w-3 mr-1" />
          Actif
        </Badge>
      );
    case "suspended":
      return (
        <Badge className="bg-red-500/20 text-red-500 border-red-500/20">
          <Ban className="h-3 w-3 mr-1" />
          Suspendu
        </Badge>
      );
    case "pending":
      return (
        <Badge className="bg-yellow-500/20 text-yellow-500 border-yellow-500/20">
          <Clock className="h-3 w-3 mr-1" />
          En attente
        </Badge>
      );
    default:
      return (
        <Badge className="bg-gray-500/20 text-gray-400 border-gray-500/20">
          {status}
        </Badge>
      );
  }
};

// KYC Status Badge Component
const KycStatusBadge = ({ status }: { status: string }) => {
  switch (status) {
    case "verified":
      return (
        <Badge className="bg-green-500/20 text-green-500 border-green-500/20">
          <CheckCircle className="h-3 w-3 mr-1" />
          Vérifié
        </Badge>
      );
    case "pending":
      return (
        <Badge className="bg-yellow-500/20 text-yellow-500 border-yellow-500/20">
          <Clock className="h-3 w-3 mr-1" />
          En cours
        </Badge>
      );
    case "rejected":
      return (
        <Badge className="bg-red-500/20 text-red-500 border-red-500/20">
          <AlertTriangle className="h-3 w-3 mr-1" />
          Rejeté
        </Badge>
      );
    case "unverified":
      return (
        <Badge className="bg-gray-500/20 text-gray-400 border-gray-500/20">
          Non vérifié
        </Badge>
      );
    default:
      return (
        <Badge className="bg-gray-500/20 text-gray-400 border-gray-500/20">
          {status}
        </Badge>
      );
  }
};

// User Detail Dialog Component
interface UserDetailProps {
  user: UserManagementSummary;
}

const UserDetail = ({ user }: UserDetailProps) => {
  return (
    <div className="space-y-6">
      {/* User Header */}
      <div className="flex items-center space-x-4">
        <div className="h-16 w-16 rounded-full bg-blue-600 flex items-center justify-center text-white text-xl">
          {user.displayName?.[0] || user.username[0]}
        </div>
        <div>
          <h2 className="text-xl font-bold text-white">{user.displayName || user.username}</h2>
          <p className="text-gray-400">{user.email}</p>
          <div className="flex items-center space-x-2 mt-1">
            <UserStatusBadge status={user.status} />
            <KycStatusBadge status={user.kycStatus} />
          </div>
        </div>
      </div>

      {/* User Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border border-gray-800 bg-gray-900/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-200">Vidéos</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center">
              <Video className="h-4 w-4 text-blue-500 mr-2" />
              <span className="text-2xl font-bold text-white">{user.totalVideos}</span>
            </div>
          </CardContent>
        </Card>
        
        <Card className="border border-gray-800 bg-gray-900/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-200">Revenus</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center">
              <DollarSign className="h-4 w-4 text-green-500 mr-2" />
              <span className="text-2xl font-bold text-white">
                {user.totalEarnings.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
              </span>
            </div>
          </CardContent>
        </Card>
        
        <Card className="border border-gray-800 bg-gray-900/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-200">Inscription</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center">
              <Calendar className="h-4 w-4 text-purple-500 mr-2" />
              <span className="text-lg font-bold text-white">
                {new Date(user.createdAt).toLocaleDateString()}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* User Details */}
      <Card className="border border-gray-800 bg-gray-900/50">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-white">Détails du compte</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <h3 className="text-sm font-medium text-gray-400">ID Utilisateur</h3>
              <p className="text-white">{user.id}</p>
            </div>
            <div>
              <h3 className="text-sm font-medium text-gray-400">Nom d'utilisateur</h3>
              <p className="text-white">{user.username}</p>
            </div>
            <div>
              <h3 className="text-sm font-medium text-gray-400">Email</h3>
              <p className="text-white">{user.email}</p>
            </div>
            <div>
              <h3 className="text-sm font-medium text-gray-400">Nom affiché</h3>
              <p className="text-white">{user.displayName || "-"}</p>
            </div>
            <div>
              <h3 className="text-sm font-medium text-gray-400">ID Stripe</h3>
              <p className="text-white">{user.stripeAccountId || "-"}</p>
            </div>
            <div>
              <h3 className="text-sm font-medium text-gray-400">Alertes de fraude</h3>
              <p className="text-white">
                {user.fraudFlags > 0 ? (
                  <span className="text-red-500 flex items-center">
                    <AlertTriangle className="h-4 w-4 mr-1" />
                    {user.fraudFlags} alerte{user.fraudFlags > 1 ? "s" : ""}
                  </span>
                ) : (
                  "Aucune"
                )}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex justify-between">
        <div className="space-x-2">
          <Button variant="outline" className="border-gray-700 hover:bg-gray-800">
            <Eye className="h-4 w-4 mr-2" />
            Voir les vidéos
          </Button>
          <Button variant="outline" className="border-gray-700 hover:bg-gray-800">
            <DollarSign className="h-4 w-4 mr-2" />
            Voir les paiements
          </Button>
        </div>
        
        {user.status === "active" ? (
          <Button variant="destructive">
            <Ban className="h-4 w-4 mr-2" />
            Suspendre l'utilisateur
          </Button>
        ) : (
          <Button variant="default" className="bg-green-600 hover:bg-green-700">
            <CheckCircle className="h-4 w-4 mr-2" />
            Réactiver l'utilisateur
          </Button>
        )}
      </div>
    </div>
  );
};

// Main Users Component
export default function AdminUsers() {
  const { admin } = useAdminAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [kycFilter, setKycFilter] = useState("all");
  const [sortConfig, setSortConfig] = useState<{
    key: string;
    direction: "asc" | "desc";
  }>({
    key: "createdAt",
    direction: "desc",
  });
  const [selectedUser, setSelectedUser] = useState<UserManagementSummary | null>(null);
  const [isUserDetailOpen, setIsUserDetailOpen] = useState(false);

  // Fetch users data
  const {
    data: users,
    isLoading,
  } = useQuery<UserManagementSummary[]>({
    queryKey: ["/api/admin/users"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/admin/users");
      return response.json();
    },
    enabled: !!admin,
  });

  // Update user status mutation
  const updateUserStatusMutation = useMutation({
    mutationFn: async ({ userId, status }: { userId: number; status: string }) => {
      const response = await apiRequest("PUT", `/api/admin/users/${userId}/status`, { status });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Statut mis à jour",
        description: "Le statut de l'utilisateur a été mis à jour avec succès",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: `Erreur lors de la mise à jour du statut: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  // Handle user status update
  const handleUpdateStatus = (userId: number, status: string) => {
    updateUserStatusMutation.mutate({ userId, status });
  };

  // Handle sorting
  const requestSort = (key: string) => {
    let direction: "asc" | "desc" = "asc";
    if (sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
  };

  // Filter and sort users
  const filteredUsers = users
    ? users
        .filter((user) => {
          // Filter by status
          if (statusFilter !== "all" && user.status !== statusFilter) {
            return false;
          }
          
          // Filter by KYC status
          if (kycFilter !== "all" && user.kycStatus !== kycFilter) {
            return false;
          }
          
          // Filter by search query (username, email, etc.)
          if (searchQuery) {
            const query = searchQuery.toLowerCase();
            return (
              user.username.toLowerCase().includes(query) ||
              user.email.toLowerCase().includes(query) ||
              (user.displayName?.toLowerCase().includes(query) || false) ||
              (user.stripeAccountId?.toLowerCase().includes(query) || false)
            );
          }
          
          return true;
        })
        .sort((a, b) => {
          // Handle sorting
          const aValue = a[sortConfig.key as keyof UserManagementSummary];
          const bValue = b[sortConfig.key as keyof UserManagementSummary];
          
          // Handle null/undefined values
          if (aValue === null || aValue === undefined) return sortConfig.direction === "asc" ? -1 : 1;
          if (bValue === null || bValue === undefined) return sortConfig.direction === "asc" ? 1 : -1;
          
          if (aValue < bValue) {
            return sortConfig.direction === "asc" ? -1 : 1;
          }
          if (aValue > bValue) {
            return sortConfig.direction === "asc" ? 1 : -1;
          }
          return 0;
        })
    : [];

  // Placeholder data for development
  const placeholderUsers: UserManagementSummary[] = [
    {
      id: 1,
      username: "creator_101",
      email: "creator101@example.com",
      displayName: "Creator 101",
      status: "active",
      createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
      totalVideos: 24,
      totalEarnings: 1250.75,
      stripeAccountId: "acct_1AbCdEfGhIjKlMnO",
      kycStatus: "verified",
      fraudFlags: 0,
    },
    {
      id: 2,
      username: "creator_102",
      email: "creator102@example.com",
      displayName: "Creator 102",
      status: "active",
      createdAt: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString(),
      totalVideos: 18,
      totalEarnings: 950.25,
      stripeAccountId: "acct_2AbCdEfGhIjKlMnO",
      kycStatus: "pending",
      fraudFlags: 0,
    },
    {
      id: 3,
      username: "creator_103",
      email: "creator103@example.com",
      displayName: "Creator 103",
      status: "suspended",
      createdAt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(),
      totalVideos: 32,
      totalEarnings: 1875.50,
      stripeAccountId: "acct_3AbCdEfGhIjKlMnO",
      kycStatus: "verified",
      fraudFlags: 3,
    },
    {
      id: 4,
      username: "creator_104",
      email: "creator104@example.com",
      displayName: "Creator 104",
      status: "active",
      createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      totalVideos: 7,
      totalEarnings: 320.00,
      stripeAccountId: null,
      kycStatus: "unverified",
      fraudFlags: 0,
    },
  ];

  // Use placeholder data during development or when loading
  const displayedUsers = filteredUsers.length > 0 ? filteredUsers : placeholderUsers;

  return (
    <AdminLayout title="Gestion des Utilisateurs">
      <div className="space-y-6">
        {/* Filters and search */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="relative w-full md:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-500" />
            <Input
              type="text"
              placeholder="Rechercher un utilisateur..."
              className="pl-8 bg-gray-800 border-gray-700 text-white w-full"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          
          <div className="flex flex-col md:flex-row gap-2 w-full md:w-auto">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="bg-gray-800 border-gray-700 text-white w-full md:w-40">
                <SelectValue placeholder="Statut" />
              </SelectTrigger>
              <SelectContent className="bg-gray-800 border-gray-700 text-white">
                <SelectItem value="all">Tous les statuts</SelectItem>
                <SelectItem value="active">Actifs</SelectItem>
                <SelectItem value="suspended">Suspendus</SelectItem>
                <SelectItem value="pending">En attente</SelectItem>
              </SelectContent>
            </Select>
            
            <Select value={kycFilter} onValueChange={setKycFilter}>
              <SelectTrigger className="bg-gray-800 border-gray-700 text-white w-full md:w-40">
                <SelectValue placeholder="KYC" />
              </SelectTrigger>
              <SelectContent className="bg-gray-800 border-gray-700 text-white">
                <SelectItem value="all">Tous KYC</SelectItem>
                <SelectItem value="verified">Vérifiés</SelectItem>
                <SelectItem value="pending">En cours</SelectItem>
                <SelectItem value="unverified">Non vérifiés</SelectItem>
                <SelectItem value="rejected">Rejetés</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Users Table */}
        <Card className="border border-gray-800 bg-gray-900/50">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-white">Utilisateurs</CardTitle>
            <CardDescription>
              Gérez les utilisateurs de la plateforme et leurs accès.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex items-center justify-between py-4">
                    <div className="flex items-center space-x-4">
                      <Skeleton className="h-10 w-10 rounded-full bg-gray-800" />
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
                      <TableHead
                        className="text-gray-400 cursor-pointer"
                        onClick={() => requestSort("username")}
                      >
                        <div className="flex items-center">
                          Utilisateur
                          {sortConfig.key === "username" && (
                            <ArrowUpDown className={`ml-1 h-4 w-4 ${sortConfig.direction === "asc" ? "rotate-180" : ""}`} />
                          )}
                        </div>
                      </TableHead>
                      <TableHead
                        className="text-gray-400 cursor-pointer"
                        onClick={() => requestSort("status")}
                      >
                        <div className="flex items-center">
                          Statut
                          {sortConfig.key === "status" && (
                            <ArrowUpDown className={`ml-1 h-4 w-4 ${sortConfig.direction === "asc" ? "rotate-180" : ""}`} />
                          )}
                        </div>
                      </TableHead>
                      <TableHead
                        className="text-gray-400 cursor-pointer"
                        onClick={() => requestSort("kycStatus")}
                      >
                        <div className="flex items-center">
                          KYC
                          {sortConfig.key === "kycStatus" && (
                            <ArrowUpDown className={`ml-1 h-4 w-4 ${sortConfig.direction === "asc" ? "rotate-180" : ""}`} />
                          )}
                        </div>
                      </TableHead>
                      <TableHead
                        className="text-gray-400 cursor-pointer text-right"
                        onClick={() => requestSort("totalVideos")}
                      >
                        <div className="flex items-center justify-end">
                          Vidéos
                          {sortConfig.key === "totalVideos" && (
                            <ArrowUpDown className={`ml-1 h-4 w-4 ${sortConfig.direction === "asc" ? "rotate-180" : ""}`} />
                          )}
                        </div>
                      </TableHead>
                      <TableHead
                        className="text-gray-400 cursor-pointer text-right"
                        onClick={() => requestSort("totalEarnings")}
                      >
                        <div className="flex items-center justify-end">
                          Revenus
                          {sortConfig.key === "totalEarnings" && (
                            <ArrowUpDown className={`ml-1 h-4 w-4 ${sortConfig.direction === "asc" ? "rotate-180" : ""}`} />
                          )}
                        </div>
                      </TableHead>
                      <TableHead
                        className="text-gray-400 cursor-pointer"
                        onClick={() => requestSort("fraudFlags")}
                      >
                        <div className="flex items-center">
                          Alertes
                          {sortConfig.key === "fraudFlags" && (
                            <ArrowUpDown className={`ml-1 h-4 w-4 ${sortConfig.direction === "asc" ? "rotate-180" : ""}`} />
                          )}
                        </div>
                      </TableHead>
                      <TableHead className="text-gray-400 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {displayedUsers.map((user) => (
                      <TableRow key={user.id} className="border-gray-800 hover:bg-gray-800/50">
                        <TableCell className="font-medium">
                          <div className="flex items-center space-x-2">
                            <div className="h-8 w-8 rounded-full bg-blue-600 flex items-center justify-center text-white">
                              {user.displayName?.[0] || user.username[0]}
                            </div>
                            <div>
                              <p className="text-white">{user.displayName || user.username}</p>
                              <p className="text-xs text-gray-400">{user.email}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <UserStatusBadge status={user.status} />
                        </TableCell>
                        <TableCell>
                          <KycStatusBadge status={user.kycStatus} />
                        </TableCell>
                        <TableCell className="text-right">{user.totalVideos}</TableCell>
                        <TableCell className="text-right font-medium">
                          {user.totalEarnings.toLocaleString("fr-FR", {
                            style: "currency",
                            currency: "EUR",
                          })}
                        </TableCell>
                        <TableCell>
                          {user.fraudFlags > 0 ? (
                            <Badge className="bg-red-500/20 text-red-500 border-red-500/20">
                              {user.fraudFlags}
                            </Badge>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end space-x-2">
                            <Button
                              variant="outline"
                              size="sm"
                              className="border-blue-700 hover:bg-blue-900/30 text-blue-500"
                              onClick={() => {
                                setSelectedUser(user);
                                setIsUserDetailOpen(true);
                              }}
                            >
                              <Eye className="h-3.5 w-3.5 mr-1" />
                              <span className="text-xs">Détails</span>
                            </Button>
                            
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent className="bg-gray-800 border-gray-700 text-white">
                                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                <DropdownMenuSeparator className="bg-gray-700" />
                                {user.status === "active" ? (
                                  <DropdownMenuItem
                                    className="hover:bg-gray-700 cursor-pointer text-red-500 focus:text-red-500"
                                    onClick={() => handleUpdateStatus(user.id, "suspended")}
                                  >
                                    <Ban className="h-4 w-4 mr-2" />
                                    Suspendre
                                  </DropdownMenuItem>
                                ) : (
                                  <DropdownMenuItem
                                    className="hover:bg-gray-700 cursor-pointer text-green-500 focus:text-green-500"
                                    onClick={() => handleUpdateStatus(user.id, "active")}
                                  >
                                    <CheckCircle className="h-4 w-4 mr-2" />
                                    Réactiver
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem
                                  className="hover:bg-gray-700 cursor-pointer"
                                  onClick={() => window.open(`/admin/users/${user.id}/videos`, "_blank")}
                                >
                                  <Video className="h-4 w-4 mr-2" />
                                  Voir les vidéos
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="hover:bg-gray-700 cursor-pointer"
                                  onClick={() => window.open(`/admin/users/${user.id}/payments`, "_blank")}
                                >
                                  <DollarSign className="h-4 w-4 mr-2" />
                                  Voir les paiements
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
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

      {/* User Detail Dialog */}
      <Dialog open={isUserDetailOpen} onOpenChange={setIsUserDetailOpen}>
        <DialogContent className="bg-gray-900 text-white border-gray-800 max-w-3xl">
          <DialogHeader>
            <DialogTitle>Détails de l'utilisateur</DialogTitle>
            <DialogDescription>
              Informations détaillées sur l'utilisateur et ses activités.
            </DialogDescription>
          </DialogHeader>
          {selectedUser && <UserDetail user={selectedUser} />}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
} 