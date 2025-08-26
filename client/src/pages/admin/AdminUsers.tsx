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
  Edit,
  ArrowUpDown,
  Filter,
} from "lucide-react";

interface User {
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
  isApproved: boolean;
  approvalStatus: string;
}

export default function AdminUsers() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [rejectionReason, setRejectionReason] = useState("");
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [sortConfig, setSortConfig] = useState<{
    key: string;
    direction: 'asc' | 'desc';
  }>({
    key: 'createdAt',
    direction: 'desc',
  });

  // Fetch users
  const {
    data: usersData,
    isLoading,
    refetch,
  } = useQuery<User[]>({
    queryKey: ["/api/admin/users"],
    queryFn: async () => {
      try {
        const response = await apiRequest("GET", "/api/admin/users");
        // Vérifier si la réponse est déjà un tableau
        if (Array.isArray(response)) {
          return response;
        }
        // Sinon, essayer d'extraire les données
        const data = response && typeof response === 'object' && 'data' in response ? response.data : response;
        return Array.isArray(data) ? data : [];
      } catch (error) {
        console.error("Error fetching users:", error);
        return [];
      }
    },
  });
  
  // S'assurer que users est toujours un tableau
  const users = Array.isArray(usersData) ? usersData : [];

  // Approve user mutation
  const approveMutation = useMutation({
    mutationFn: async ({ userId, category }: { userId: number; category: string }) => {
      return await apiRequest("POST", `/api/admin/creators/${userId}/approve`, {
        category,
      });
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "User approved successfully!",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to approve user. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Reject user mutation
  const rejectMutation = useMutation({
    mutationFn: async ({ userId, reason }: { userId: number; reason: string }) => {
      return await apiRequest("POST", `/api/admin/creators/${userId}/reject`, {
        reason,
      });
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "User rejected successfully!",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to reject user. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Filter users based on search and status
  const filteredUsers = users.filter((user) => {
    const matchesSearch = user.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         (user.displayName && user.displayName.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesStatus = selectedStatus === "all" || user.approvalStatus === selectedStatus;
    
    return matchesSearch && matchesStatus;
  });

  // Sort users
  const sortedUsers = [...filteredUsers].sort((a, b) => {
    if (!sortConfig) return 0;
    const key = sortConfig.key as keyof User;
    
    const aValue = a[key];
    const bValue = b[key];
    
    // Handle null/undefined values
    if (aValue === null || aValue === undefined) return sortConfig.direction === 'asc' ? -1 : 1;
    if (bValue === null || bValue === undefined) return sortConfig.direction === 'asc' ? 1 : -1;
    
    if (aValue < bValue) {
      return sortConfig.direction === 'asc' ? -1 : 1;
    }
    if (aValue > bValue) {
      return sortConfig.direction === 'asc' ? 1 : -1;
    }
    return 0;
  });

  const requestSort = (key: string) => {
    setSortConfig({
      key,
      direction: sortConfig?.key === key && sortConfig?.direction === 'asc' ? 'desc' : 'asc',
    });
  };

  const handleApprove = (user: User) => {
    const category = prompt("Enter approval category (e.g., 'Gaming', 'Lifestyle', 'Tech'):") || "General";
    if (category) {
      approveMutation.mutate({ userId: user.id, category });
    }
  };

  const handleReject = (user: User) => {
    setSelectedUser(user);
  };

  const confirmReject = () => {
    if (selectedUser && rejectionReason.trim()) {
      rejectMutation.mutate({ userId: selectedUser.id, reason: rejectionReason });
      setSelectedUser(null);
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
    });
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-white">User Management</h1>
            <p className="text-gray-400 mt-2">
              Manage all users and their validation status
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <Badge variant="secondary" className="bg-blue-500/20 text-blue-400 border-blue-500/30">
              <Users className="h-3 w-3 mr-1" />
              {users.length} Users
            </Badge>
          </div>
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
                <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                  <SelectTrigger className="bg-gray-800 border-gray-700 text-white">
                    <SelectValue placeholder="All Statuses" />
                  </SelectTrigger>
                  <SelectContent className="bg-gray-800 border-gray-700">
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Users Table */}
        <Card className="border border-gray-800 bg-gray-900/50">
          <CardHeader>
            <CardTitle className="text-lg text-white">Users</CardTitle>
            <CardDescription className="text-gray-400">
              Manage and validate user accounts
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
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
            ) : sortedUsers.length === 0 ? (
              <div className="text-center py-8">
                <Users className="h-12 w-12 text-gray-500 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-300 mb-2">No users found</h3>
                <p className="text-gray-400">Try adjusting your filters</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-gray-800">
                      <TableHead className="text-gray-300 cursor-pointer" onClick={() => requestSort('username')}>
                        <div className="flex items-center">
                          User
                          {sortConfig.key === 'username' && (
                            <ArrowUpDown className={`ml-1 h-3 w-3 ${sortConfig.direction === 'asc' ? 'transform rotate-180' : ''}`} />
                          )}
                        </div>
                      </TableHead>
                      <TableHead className="text-gray-300 cursor-pointer" onClick={() => requestSort('createdAt')}>
                        <div className="flex items-center">
                          Joined
                          {sortConfig.key === 'createdAt' && (
                            <ArrowUpDown className={`ml-1 h-3 w-3 ${sortConfig.direction === 'asc' ? 'transform rotate-180' : ''}`} />
                          )}
                        </div>
                      </TableHead>
                      <TableHead className="text-gray-300 cursor-pointer" onClick={() => requestSort('totalVideos')}>
                        <div className="flex items-center">
                          Videos
                          {sortConfig.key === 'totalVideos' && (
                            <ArrowUpDown className={`ml-1 h-3 w-3 ${sortConfig.direction === 'asc' ? 'transform rotate-180' : ''}`} />
                          )}
                        </div>
                      </TableHead>
                      <TableHead className="text-gray-300 cursor-pointer" onClick={() => requestSort('approvalStatus')}>
                        <div className="flex items-center">
                          Status
                          {sortConfig.key === 'approvalStatus' && (
                            <ArrowUpDown className={`ml-1 h-3 w-3 ${sortConfig.direction === 'asc' ? 'transform rotate-180' : ''}`} />
                          )}
                        </div>
                      </TableHead>
                      <TableHead className="text-gray-300">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedUsers.map((user) => (
                      <TableRow key={user.id} className="border-gray-800 hover:bg-gray-800/50">
                        <TableCell>
                          <div className="flex items-center space-x-3">
                            <div className="h-10 w-10 rounded-full bg-gray-700 flex items-center justify-center">
                              <span className="text-sm font-medium text-gray-300">
                                {user.displayName?.[0] || user.username[0].toUpperCase()}
                              </span>
                            </div>
                            <div>
                              <div className="font-medium text-white">
                                {user.displayName || user.username}
                              </div>
                              <div className="text-sm text-gray-400">{user.email}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm text-gray-400">
                            {formatDate(user.createdAt)}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm text-gray-300">{user.totalVideos}</div>
                        </TableCell>
                        <TableCell>
                          {getStatusBadge(user.approvalStatus)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center space-x-2">
                            {user.approvalStatus !== 'approved' && (
                              <Button
                                size="sm"
                                onClick={() => handleApprove(user)}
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
                            )}
                            {user.approvalStatus !== 'rejected' && (
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button
                                    size="sm"
                                    variant="destructive"
                                    onClick={() => handleReject(user)}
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
                                    <AlertDialogTitle className="text-white">Reject User</AlertDialogTitle>
                                    <AlertDialogDescription className="text-gray-400">
                                      Are you sure you want to reject {user.displayName || user.username}? 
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
                                      Reject User
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              className="border-gray-700 text-gray-300 hover:bg-gray-800"
                              onClick={() => window.location.href = `/admin/users/${user.id}`}
                            >
                              <Eye className="h-4 w-4 mr-1" />
                              View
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
    </AdminLayout>
  );
} 
 
 
 
 