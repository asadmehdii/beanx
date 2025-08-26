import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAdminAuth } from "@/hooks/use-admin-auth";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { TestUserCreator } from "@/components/TestUserCreator";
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
  CardFooter,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";

// Icons
import {
  LogOut,
  Users,
  CreditCard,
  DollarSign,
  ArrowUpDown,
  MoreVertical,
  Search,
  Loader2,
  ChevronDown,
  Filter,
  AlertCircle,
  CheckCircle2,
  X,
  TrendingUp,
  AlertTriangle,
  Building,
  Activity,
  ArrowUpRight,
  Clock,
  CheckCircle,
} from "lucide-react";

// Types
import { UserPaymentSummary, Brand, AdminDashboardSummary } from "@shared/schema";

// Dashboard Stats Card Component
interface StatsCardProps {
  title: string;
  value: string | number;
  description: string;
  icon: React.ReactNode;
  trend?: number;
  loading?: boolean;
  color?: "blue" | "green" | "yellow" | "red" | "purple";
}

const StatsCard = ({
  title,
  value,
  description,
  icon,
  trend,
  loading = false,
  color = "blue",
}: StatsCardProps) => {
  const colorClasses = {
    blue: "bg-blue-500/10 text-blue-500 border-blue-500/20",
    green: "bg-green-500/10 text-green-500 border-green-500/20",
    yellow: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",
    red: "bg-red-500/10 text-red-500 border-red-500/20",
    purple: "bg-purple-500/10 text-purple-500 border-purple-500/20",
  };

  return (
    <Card className="border border-gray-800 bg-gray-900/50">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-gray-200">{title}</CardTitle>
        <div className={`rounded-full p-2 ${colorClasses[color]}`}>{icon}</div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-7 w-1/2 bg-gray-800" />
        ) : (
          <div className="text-2xl font-bold text-white">{value}</div>
        )}
        <p className="text-xs text-gray-400 mt-1 flex items-center">
          {description}
          {trend !== undefined && (
            <span
              className={`ml-2 flex items-center text-xs ${
                trend > 0 ? "text-green-500" : trend < 0 ? "text-red-500" : "text-gray-500"
              }`}
            >
              {trend > 0 ? "+" : ""}
              {trend}%
              {trend > 0 ? <ArrowUpRight className="h-3 w-3 ml-0.5" /> : null}
            </span>
          )}
        </p>
      </CardContent>
    </Card>
  );
};

// Activity Item Component
interface ActivityItemProps {
  type: string;
  description: string;
  timestamp: string;
  adminName: string;
}

const ActivityItem = ({ type, description, timestamp, adminName }: ActivityItemProps) => {
  const getActivityIcon = (type: string) => {
    switch (type) {
      case "payment":
        return <CreditCard className="h-4 w-4 text-blue-500" />;
      case "user":
        return <Users className="h-4 w-4 text-green-500" />;
      case "fraud":
        return <AlertTriangle className="h-4 w-4 text-red-500" />;
      case "sponsor":
        return <Building className="h-4 w-4 text-purple-500" />;
      default:
        return <Activity className="h-4 w-4 text-gray-500" />;
    }
  };

  return (
    <div className="flex items-start space-x-3 p-3 rounded-lg hover:bg-gray-800/50 transition-colors">
      <div className="rounded-full p-1.5 bg-gray-800">{getActivityIcon(type)}</div>
      <div className="flex-1 space-y-1">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-gray-200">{description}</p>
          <span className="text-xs text-gray-500 flex items-center">
            <Clock className="h-3 w-3 mr-1" />
            {new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>
        <p className="text-xs text-gray-400">
          par <span className="font-medium text-cyan-400">{adminName}</span>
        </p>
      </div>
    </div>
  );
};

// Main Dashboard Component
export default function AdminDashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBrand, setSelectedBrand] = useState<string>("all");
  const [sortConfig, setSortConfig] = useState<{
    key: string;
    direction: 'asc' | 'desc';
  }>({
    key: 'totalOwed',
    direction: 'desc'
  });
  const [paymentToProcess, setPaymentToProcess] = useState<{
    userId: number;
    brandId: number | null;
    username: string;
    amount: number;
  } | null>(null);
  const [activeTab, setActiveTab] = useState("overview");
  const { admin } = useAdminAuth();

  // Fetch user payments data
  const { 
    data: userPayments, 
    isLoading: paymentsLoading, 
    error: paymentsError 
  } = useQuery<UserPaymentSummary[]>({
    queryKey: ['/api/admin/payments'],
  });

  // Fetch brands data
  const { 
    data: brands, 
    isLoading: brandsLoading 
  } = useQuery<Brand[]>({
    queryKey: ['/api/brands'],
  });

  // Fetch dashboard data
  const {
    data: dashboardData,
    isLoading,
    error,
  } = useQuery<AdminDashboardSummary>({
    queryKey: ["/api/admin/dashboard"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/admin/dashboard");
      return response.json();
    },
    enabled: !!admin,
  });

  // Mark payment as paid mutation
  const markAsPaidMutation = useMutation({
    mutationFn: async ({ 
      userId, 
      brandId, 
      amount, 
      notes 
    }: { 
      userId: number; 
      brandId: number | null; 
      amount: number;
      notes?: string;
    }) => {
      const payload = {
        userId,
        brandId,
        amount,
        notes
      };
      
      const response = await apiRequest('POST', '/api/admin/payments/mark-as-paid', payload);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Payment processed",
        description: "The payment has been successfully marked as paid",
      });
      
      // Invalidate queries to refresh data
      queryClient.invalidateQueries({ queryKey: ['/api/admin/payments'] });
      
      // Reset the state
      setPaymentToProcess(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Payment failed",
        description: `Failed to process payment: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  // Filter and sort the user payments data
  const filteredPayments = userPayments?.filter(user => {
    // Filter by search query (username, email, displayName)
    const searchMatch = 
      user.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (user.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false);
    
    // Filter by selected brand
    const brandMatch = selectedBrand === 'all' || 
      user.brandPayments.some(bp => bp.brandId.toString() === selectedBrand);
    
    return searchMatch && brandMatch;
  }) || [];

  // Sort the filtered payments
  const sortedPayments = [...filteredPayments].sort((a, b) => {
    let aValue, bValue;
    
    if (sortConfig.key === 'totalOwed') {
      aValue = a.totalOwed;
      bValue = b.totalOwed;
    } else if (sortConfig.key === 'username') {
      aValue = a.username;
      bValue = b.username;
    } else if (sortConfig.key.startsWith('brand-')) {
      // Extract brandId from the sort key (format: 'brand-{brandId}')
      const brandId = parseInt(sortConfig.key.split('-')[1]);
      
      // Find the brand payment for each user
      const aBrandPayment = a.brandPayments.find(bp => bp.brandId === brandId);
      const bBrandPayment = b.brandPayments.find(bp => bp.brandId === brandId);
      
      aValue = aBrandPayment?.amountOwed || 0;
      bValue = bBrandPayment?.amountOwed || 0;
    } else {
      aValue = a[sortConfig.key as keyof UserPaymentSummary];
      bValue = b[sortConfig.key as keyof UserPaymentSummary];
    }
    
    if (sortConfig.direction === 'asc') {
      return (aValue || 0) > (bValue || 0) ? 1 : -1;
    } else {
      return (aValue || 0) < (bValue || 0) ? 1 : -1;
    }
  });

  // Request sort handler
  const requestSort = (key: string) => {
    setSortConfig(prevConfig => ({
      key,
      direction: prevConfig.key === key && prevConfig.direction === 'desc' ? 'asc' : 'desc'
    }));
  };

  // Handler for marking all payments as paid for a user
  const handleMarkAllAsPaid = (user: UserPaymentSummary) => {
    setPaymentToProcess({
      userId: user.userId,
      brandId: null, // null means all brands
      username: user.username,
      amount: user.totalOwed
    });
  };

  // Handler for marking single brand payment as paid
  const handleMarkBrandAsPaid = (user: UserPaymentSummary, brandId: number, amount: number) => {
    setPaymentToProcess({
      userId: user.userId,
      brandId,
      username: user.username,
      amount
    });
  };

  // Process the payment
  const processPayment = () => {
    if (!paymentToProcess) return;
    
    markAsPaidMutation.mutate({
      userId: paymentToProcess.userId,
      brandId: paymentToProcess.brandId,
      amount: paymentToProcess.amount,
      notes: `Payment processed by admin on ${new Date().toISOString()}`
    });
  };

  // Placeholder data for development
  const placeholderData: AdminDashboardSummary = {
    totalCreators: 145,
    totalPaymentsSent: 28750.42,
    pendingPayments: 12,
    activeSponsors: 8,
    fraudAlerts: 3,
    recentActivity: [
      {
        type: "payment",
        description: "Paiement de 1250€ validé pour user_4582",
        timestamp: new Date().toISOString(),
        adminName: "Admin",
      },
      {
        type: "user",
        description: "Nouvel utilisateur enregistré: creator_92",
        timestamp: new Date(Date.now() - 35 * 60000).toISOString(),
        adminName: "Système",
      },
      {
        type: "fraud",
        description: "Alerte de fraude sur la vidéo #4582",
        timestamp: new Date(Date.now() - 120 * 60000).toISOString(),
        adminName: "Admin",
      },
      {
        type: "sponsor",
        description: "Nouveau sponsor ajouté: CasinoMax",
        timestamp: new Date(Date.now() - 240 * 60000).toISOString(),
        adminName: "Admin",
      },
    ],
  };

  // Use placeholder data during development or when loading
  const data = dashboardData || placeholderData;

  return (
    <AdminLayout title="Tableau de bord">
      <Tabs defaultValue={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <div className="flex justify-between items-center">
          <TabsList className="bg-gray-800">
            <TabsTrigger value="overview">Vue d'ensemble</TabsTrigger>
            <TabsTrigger value="creators">Créateurs</TabsTrigger>
            <TabsTrigger value="sponsors">Sponsors</TabsTrigger>
          </TabsList>
          
          <div className="flex items-center space-x-2">
            <Badge variant="outline" className="bg-gray-800 text-gray-200 border-gray-700">
              <CheckCircle className="h-3 w-3 mr-1 text-green-500" />
              Système en ligne
            </Badge>
            <Badge variant="outline" className="bg-gray-800 text-gray-200 border-gray-700">
              Dernière mise à jour: {new Date().toLocaleTimeString()}
            </Badge>
          </div>
        </div>

        <TabsContent value="overview" className="space-y-4">
          {/* Stats Cards */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <StatsCard
              title="Créateurs inscrits"
              value={data.totalCreators}
              description="Total des créateurs"
              icon={<Users className="h-4 w-4" />}
              trend={5.2}
              loading={isLoading}
              color="blue"
            />
            <StatsCard
              title="Paiements envoyés"
              value={`${data.totalPaymentsSent.toLocaleString('fr-FR')} €`}
              description="Total cumulé"
              icon={<CreditCard className="h-4 w-4" />}
              trend={12.5}
              loading={isLoading}
              color="green"
            />
            <StatsCard
              title="Paiements en attente"
              value={data.pendingPayments}
              description="À valider"
              icon={<Clock className="h-4 w-4" />}
              loading={isLoading}
              color="yellow"
            />
            <StatsCard
              title="Alertes de fraude"
              value={data.fraudAlerts}
              description="À examiner"
              icon={<AlertTriangle className="h-4 w-4" />}
              loading={isLoading}
              color="red"
            />
          </div>

          {/* Activity Feed and Sponsors */}
          <div className="grid gap-4 md:grid-cols-2">
            {/* Recent Activity */}
            <Card className="border border-gray-800 bg-gray-900/50">
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-white">Activité récente</CardTitle>
                <CardDescription>Dernières actions effectuées sur la plateforme</CardDescription>
              </CardHeader>
              <CardContent className="space-y-1">
                {isLoading ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="flex items-center space-x-3 py-2">
                      <Skeleton className="h-8 w-8 rounded-full bg-gray-800" />
                      <div className="space-y-2">
                        <Skeleton className="h-4 w-48 bg-gray-800" />
                        <Skeleton className="h-3 w-24 bg-gray-800" />
                      </div>
                    </div>
                  ))
                ) : (
                  data.recentActivity.map((activity, i) => (
                    <ActivityItem
                      key={i}
                      type={activity.type}
                      description={activity.description}
                      timestamp={activity.timestamp}
                      adminName={activity.adminName}
                    />
                  ))
                )}
              </CardContent>
            </Card>

            {/* Sponsors Overview */}
            <Card className="border border-gray-800 bg-gray-900/50">
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-white">Sponsors actifs</CardTitle>
                <CardDescription>Vue d'ensemble des sponsors</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-gray-200">Sponsors actifs</span>
                    <Badge className="bg-blue-600">{data.activeSponsors}</Badge>
                  </div>
                  
                  <div className="space-y-2">
                    {isLoading ? (
                      Array.from({ length: 3 }).map((_, i) => (
                        <div key={i} className="flex items-center justify-between py-2">
                          <div className="flex items-center space-x-2">
                            <Skeleton className="h-8 w-8 rounded bg-gray-800" />
                            <Skeleton className="h-4 w-24 bg-gray-800" />
                          </div>
                          <Skeleton className="h-4 w-16 bg-gray-800" />
                        </div>
                      ))
                    ) : (
                      <>
                        <div className="flex items-center justify-between p-2 rounded-lg bg-gray-800/50">
                          <div className="flex items-center space-x-2">
                            <div className="h-8 w-8 rounded bg-purple-500/20 flex items-center justify-center">
                              <Building className="h-4 w-4 text-purple-500" />
                            </div>
                            <span className="font-medium text-gray-200">Stake</span>
                          </div>
                          <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20">
                            Actif
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between p-2 rounded-lg bg-gray-800/50">
                          <div className="flex items-center space-x-2">
                            <div className="h-8 w-8 rounded bg-blue-500/20 flex items-center justify-center">
                              <Building className="h-4 w-4 text-blue-500" />
                            </div>
                            <span className="font-medium text-gray-200">Rainbet</span>
                          </div>
                          <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20">
                            Actif
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between p-2 rounded-lg bg-gray-800/50">
                          <div className="flex items-center space-x-2">
                            <div className="h-8 w-8 rounded bg-yellow-500/20 flex items-center justify-center">
                              <Building className="h-4 w-4 text-yellow-500" />
                            </div>
                            <span className="font-medium text-gray-200">CasinoMax</span>
                          </div>
                          <Badge variant="outline" className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20">
                            En attente
                          </Badge>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="creators" className="space-y-4">
          <Card className="border border-gray-800 bg-gray-900/50">
            <CardHeader>
              <CardTitle className="text-lg font-semibold text-white">Statistiques des créateurs</CardTitle>
              <CardDescription>Vue d'ensemble des performances des créateurs</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-gray-400">
                Cette section affichera des statistiques détaillées sur les créateurs, leurs vidéos et leurs revenus.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sponsors" className="space-y-4">
          <Card className="border border-gray-800 bg-gray-900/50">
            <CardHeader>
              <CardTitle className="text-lg font-semibold text-white">Performance des sponsors</CardTitle>
              <CardDescription>Vue d'ensemble des performances par sponsor</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-gray-400">
                Cette section affichera des statistiques détaillées sur les performances des sponsors, les vidéos générées et les vues obtenues.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Payment confirmation dialog */}
      <AlertDialog open={!!paymentToProcess} onOpenChange={(open) => !open && setPaymentToProcess(null)}>
        <AlertDialogContent className="bg-gray-800 border-gray-700 text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Payment</AlertDialogTitle>
            <AlertDialogDescription className="text-gray-400">
              {paymentToProcess?.brandId
                ? `Are you sure you want to mark the payment of $${paymentToProcess?.amount.toFixed(2)} for ${
                    brands?.find(b => b.id === paymentToProcess.brandId)?.name
                  } as paid to ${paymentToProcess?.username}?`
                : `Are you sure you want to mark all payments ($${paymentToProcess?.amount.toFixed(2)}) as paid to ${paymentToProcess?.username}?`
              }
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-gray-700 text-white hover:bg-gray-600">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-green-600 hover:bg-green-700 text-white"
              onClick={processPayment}
              disabled={markAsPaidMutation.isPending}
            >
              {markAsPaidMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Processing...
                </>
              ) : (
                <>Confirm Payment</>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}