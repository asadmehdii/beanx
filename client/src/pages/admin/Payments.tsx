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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

// Icons
import {
  CreditCard,
  Search,
  MoreHorizontal,
  CheckCircle,
  DollarSign,
  ExternalLink,
  Filter,
  ArrowUpDown,
  Eye,
  AlertCircle,
  Ban,
  Clock,
  Calendar,
  Edit,
} from "lucide-react";

// Types
import { UserPaymentSummary, PaymentRecord } from "@shared/schema";

// Extended PaymentRecord type for admin view with relations
interface AdminPaymentRecord extends PaymentRecord {
  user?: {
    id: number;
    username: string;
    email: string;
    displayName: string | null;
  };
  brand?: {
    id: number;
    name: string;
  };
  video?: {
    id: number;
    title: string;
    views: number;
    postUrl: string;
  };
}

// Type for API response that may not include relations
type PaymentApiResponse = PaymentRecord;

// Payment Status Badge Component
const PaymentStatusBadge = ({ status }: { status: string }) => {
  switch (status) {
    case "pending":
      return (
        <Badge className="bg-yellow-500/20 text-yellow-500 border-yellow-500/20">
          <Clock className="h-3 w-3 mr-1" />
          En attente
        </Badge>
      );
    case "validated":
      return (
        <Badge className="bg-blue-500/20 text-blue-500 border-blue-500/20">
          <CheckCircle className="h-3 w-3 mr-1" />
          Validé
        </Badge>
      );
    case "paid":
      return (
        <Badge className="bg-green-500/20 text-green-500 border-green-500/20">
          <DollarSign className="h-3 w-3 mr-1" />
          Payé
        </Badge>
      );
    case "cancelled":
      return (
        <Badge className="bg-red-500/20 text-red-500 border-red-500/20">
          <Ban className="h-3 w-3 mr-1" />
          Annulé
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

// Payment Notes Dialog Component
interface PaymentNotesProps {
  paymentId: number;
  onSubmit: (notes: string) => void;
  isSubmitting: boolean;
  initialNotes?: string;
}

const PaymentNotes = ({ paymentId, onSubmit, isSubmitting, initialNotes = "" }: PaymentNotesProps) => {
  const [notes, setNotes] = useState(initialNotes);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(notes);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Textarea
        placeholder="Ajouter des notes concernant ce paiement..."
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        rows={5}
        className="bg-gray-800 border-gray-700 text-white resize-none"
      />
      <DialogFooter>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Enregistrement..." : "Enregistrer les notes"}
        </Button>
      </DialogFooter>
    </form>
  );
};

// Main Payments Component
export default function AdminPayments() {
  const { admin } = useAdminAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortConfig, setSortConfig] = useState<{
    key: string;
    direction: "asc" | "desc";
  }>({
    key: "createdAt",
    direction: "desc",
  });
  const [selectedPayment, setSelectedPayment] = useState<PaymentRecord | null>(null);
  const [isNotesDialogOpen, setIsNotesDialogOpen] = useState(false);
  const [isViewVideoDialogOpen, setIsViewVideoDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("all");

  // Fetch payments data
  const {
    data: payments,
    isLoading,
  } = useQuery<PaymentApiResponse[]>({
    queryKey: ["/api/admin/payments"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/admin/payments");
      return response.json();
    },
    enabled: !!admin,
  });

  // Validate payment mutation
  const validatePaymentMutation = useMutation({
    mutationFn: async (paymentId: number) => {
      const response = await apiRequest("PUT", `/api/admin/payments/${paymentId}/validate`);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Paiement validé",
        description: "Le paiement a été validé avec succès",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/payments"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: `Erreur lors de la validation du paiement: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  // Mark payment as paid mutation
  const markAsPaidMutation = useMutation({
    mutationFn: async (paymentId: number) => {
      const response = await apiRequest("PUT", `/api/admin/payments/${paymentId}/mark-paid`);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Paiement marqué comme payé",
        description: "Le paiement a été marqué comme payé avec succès",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/payments"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: `Erreur lors du marquage du paiement: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  // Update payment notes mutation
  const updateNotesMutation = useMutation({
    mutationFn: async ({ paymentId, notes }: { paymentId: number; notes: string }) => {
      const response = await apiRequest("PUT", `/api/admin/payments/${paymentId}/notes`, { notes });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Notes mises à jour",
        description: "Les notes du paiement ont été mises à jour avec succès",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/payments"] });
      setIsNotesDialogOpen(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur",
        description: `Erreur lors de la mise à jour des notes: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  // Handle payment validation
  const handleValidatePayment = (paymentId: number) => {
    validatePaymentMutation.mutate(paymentId);
  };

  // Handle marking payment as paid
  const handleMarkAsPaid = (paymentId: number) => {
    markAsPaidMutation.mutate(paymentId);
  };

  // Handle updating payment notes
  const handleUpdateNotes = (notes: string) => {
    if (selectedPayment) {
      updateNotesMutation.mutate({ paymentId: selectedPayment.id, notes });
    }
  };

  // Handle sorting
  const requestSort = (key: string) => {
    let direction: "asc" | "desc" = "asc";
    if (sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
  };

  // Filter and sort payments
  const filteredPayments = payments
    ? payments
        .filter((payment) => {
          // Filter by status
          if (statusFilter !== "all" && payment.status !== statusFilter) {
            return false;
          }
          
          // Filter by search query (username, email, etc.)
          if (searchQuery) {
            const query = searchQuery.toLowerCase();
            return (
              payment.userId.toString().includes(query) ||
              payment.amount.toString().includes(query) ||
              payment.status.toLowerCase().includes(query)
            );
          }
          
          return true;
        })
        .sort((a, b) => {
          // Handle sorting
          let aValue: any = a[sortConfig.key as keyof PaymentRecord];
          let bValue: any = b[sortConfig.key as keyof PaymentRecord];
          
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

  // Filter payments by tab
  const tabFilteredPayments = activeTab === "all" 
    ? filteredPayments 
    : filteredPayments.filter(payment => payment.status === activeTab);

  // Placeholder data for development
  const placeholderPayments: AdminPaymentRecord[] = [
    {
      id: 1,
      userId: 101,
      brandId: 1,
      amount: 250.75,
      status: "pending",
      notes: "",
      paymentMethod: "stripe",
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      updatedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      paidAt: null,
      paidByAdminId: null,
      user: {
        id: 101,
        username: "creator_101",
        email: "creator101@example.com",
        displayName: "Creator 101",
      },
      brand: {
        id: 1,
        name: "Stake",
      },
      video: {
        id: 201,
        title: "Gaming Highlights",
        views: 25000,
        postUrl: "https://example.com/video/201",
      },
    },
    {
      id: 2,
      userId: 102,
      brandId: 2,
      amount: 180.50,
      status: "validated",
      notes: "Paiement validé le 15/04/2025",
      paymentMethod: "stripe",
      createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      updatedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      paidAt: null,
      paidByAdminId: null,
      user: {
        id: 102,
        username: "creator_102",
        email: "creator102@example.com",
        displayName: "Creator 102",
      },
      brand: {
        id: 2,
        name: "Rainbet",
      },
      video: {
        id: 202,
        title: "Casino Review",
        views: 18000,
        postUrl: "https://example.com/video/202",
      },
    },
    {
      id: 3,
      userId: 103,
      brandId: 1,
      amount: 320.25,
      status: "paid",
      notes: "Paiement effectué le 10/04/2025",
      paymentMethod: "paypal",
      paidAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
      createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
      updatedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
      paidByAdminId: 1,
      user: {
        id: 103,
        username: "creator_103",
        email: "creator103@example.com",
        displayName: "Creator 103",
      },
      brand: {
        id: 1,
        name: "Stake",
      },
      video: {
        id: 203,
        title: "Best Slots Wins",
        views: 32000,
        postUrl: "https://example.com/video/203",
      },
    },
  ];

  // Use placeholder data during development or when loading
  const displayedPayments = tabFilteredPayments.length > 0 ? tabFilteredPayments : placeholderPayments;

  // Calculate counts for tabs
  const pendingCount = filteredPayments.filter(p => p.status === "pending").length;
  const validatedCount = filteredPayments.filter(p => p.status === "validated").length;
  const paidCount = filteredPayments.filter(p => p.status === "paid").length;

  return (
    <AdminLayout title="Paiements des créateurs">
      <div className="space-y-6">
        {/* Tabs and filters */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full md:w-auto">
            <TabsList className="bg-gray-800 w-full md:w-auto">
              <TabsTrigger value="all">
                Tous
                <Badge className="ml-2 bg-gray-700">{filteredPayments.length}</Badge>
              </TabsTrigger>
              <TabsTrigger value="pending">
                En attente
                <Badge className="ml-2 bg-yellow-600">{pendingCount}</Badge>
              </TabsTrigger>
              <TabsTrigger value="validated">
                Validés
                <Badge className="ml-2 bg-blue-600">{validatedCount}</Badge>
              </TabsTrigger>
              <TabsTrigger value="paid">
                Payés
                <Badge className="ml-2 bg-green-600">{paidCount}</Badge>
              </TabsTrigger>
            </TabsList>
          </Tabs>
          
          <div className="flex flex-col md:flex-row gap-2 w-full md:w-auto">
            <div className="relative w-full md:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-500" />
              <Input
                type="text"
                placeholder="Rechercher..."
                className="pl-8 bg-gray-800 border-gray-700 text-white w-full"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="bg-gray-800 border-gray-700 text-white w-full md:w-40">
                <SelectValue placeholder="Filtrer par statut" />
              </SelectTrigger>
              <SelectContent className="bg-gray-800 border-gray-700 text-white">
                <SelectItem value="all">Tous les statuts</SelectItem>
                <SelectItem value="pending">En attente</SelectItem>
                <SelectItem value="validated">Validés</SelectItem>
                <SelectItem value="paid">Payés</SelectItem>
                <SelectItem value="cancelled">Annulés</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Payments Table */}
        <Card className="border border-gray-800 bg-gray-900/50">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-white">Paiements</CardTitle>
            <CardDescription>
              Gérez les paiements des créateurs pour leurs vidéos monétisées.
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
                          Créateur
                          {sortConfig.key === "username" && (
                            <ArrowUpDown className={`ml-1 h-4 w-4 ${sortConfig.direction === "asc" ? "rotate-180" : ""}`} />
                          )}
                        </div>
                      </TableHead>
                      <TableHead
                        className="text-gray-400 cursor-pointer"
                        onClick={() => requestSort("brandName")}
                      >
                        <div className="flex items-center">
                          Sponsor
                          {sortConfig.key === "brandName" && (
                            <ArrowUpDown className={`ml-1 h-4 w-4 ${sortConfig.direction === "asc" ? "rotate-180" : ""}`} />
                          )}
                        </div>
                      </TableHead>
                      <TableHead
                        className="text-gray-400 cursor-pointer text-right"
                        onClick={() => requestSort("amount")}
                      >
                        <div className="flex items-center justify-end">
                          Montant
                          {sortConfig.key === "amount" && (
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
                        onClick={() => requestSort("createdAt")}
                      >
                        <div className="flex items-center">
                          Date
                          {sortConfig.key === "createdAt" && (
                            <ArrowUpDown className={`ml-1 h-4 w-4 ${sortConfig.direction === "asc" ? "rotate-180" : ""}`} />
                          )}
                        </div>
                      </TableHead>
                      <TableHead className="text-gray-400 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {displayedPayments.map((payment) => (
                      <TableRow key={payment.id} className="border-gray-800 hover:bg-gray-800/50">
                        <TableCell className="font-medium">
                          <div className="flex items-center space-x-2">
                            <div className="h-8 w-8 rounded-full bg-blue-600 flex items-center justify-center text-white">
                              {payment.userId.toString()[0] || "U"}
                            </div>
                            <div>
                              <p className="text-white">User {payment.userId}</p>
                              <p className="text-xs text-gray-400">ID: {payment.userId}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>Brand {payment.brandId}</TableCell>
                        <TableCell className="text-right font-medium">
                          {payment.amount.toLocaleString("fr-FR", {
                            style: "currency",
                            currency: "EUR",
                          })}
                        </TableCell>
                        <TableCell>
                          <PaymentStatusBadge status={payment.status} />
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center text-gray-400">
                            <Calendar className="h-3 w-3 mr-1" />
                            <span className="text-sm">
                              {payment.createdAt ? new Date(payment.createdAt).toLocaleDateString() : "N/A"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end space-x-2">
                            {payment.status === "pending" && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="border-blue-700 hover:bg-blue-900/30 text-blue-500"
                                onClick={() => handleValidatePayment(payment.id)}
                              >
                                <CheckCircle className="h-3.5 w-3.5 mr-1" />
                                <span className="text-xs">Valider</span>
                              </Button>
                            )}
                            
                            {payment.status === "validated" && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="border-green-700 hover:bg-green-900/30 text-green-500"
                                onClick={() => handleMarkAsPaid(payment.id)}
                              >
                                <DollarSign className="h-3.5 w-3.5 mr-1" />
                                <span className="text-xs">Marquer payé</span>
                              </Button>
                            )}
                            
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent className="bg-gray-800 border-gray-700 text-white">
                                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                <DropdownMenuSeparator className="bg-gray-700" />
                                {false && (
                                  <DropdownMenuItem
                                    className="hover:bg-gray-700 cursor-pointer"
                                    onClick={() => {
                                      setSelectedPayment(payment);
                                      setIsViewVideoDialogOpen(true);
                                    }}
                                  >
                                    <Eye className="h-4 w-4 mr-2" />
                                    Voir la vidéo
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem
                                  className="hover:bg-gray-700 cursor-pointer"
                                  onClick={() => {
                                    setSelectedPayment(payment);
                                    setIsNotesDialogOpen(true);
                                  }}
                                >
                                  <Edit className="h-4 w-4 mr-2" />
                                  Ajouter des notes
                                </DropdownMenuItem>
                                {false && (
                                  <DropdownMenuItem
                                    className="hover:bg-gray-700 cursor-pointer"
                                    onClick={() => window.open("#", "_blank")}
                                  >
                                    <ExternalLink className="h-4 w-4 mr-2" />
                                    Ouvrir le post
                                  </DropdownMenuItem>
                                )}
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

      {/* Payment Notes Dialog */}
      <Dialog open={isNotesDialogOpen} onOpenChange={setIsNotesDialogOpen}>
        <DialogContent className="bg-gray-900 text-white border-gray-800">
          <DialogHeader>
            <DialogTitle>Notes de paiement</DialogTitle>
            <DialogDescription>
              Ajoutez ou modifiez des notes pour ce paiement.
            </DialogDescription>
          </DialogHeader>
          {selectedPayment && (
            <PaymentNotes
              paymentId={selectedPayment.id}
              onSubmit={handleUpdateNotes}
              isSubmitting={updateNotesMutation.isPending}
              initialNotes={selectedPayment.notes || ""}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* View Video Dialog */}
      <Dialog open={isViewVideoDialogOpen} onOpenChange={setIsViewVideoDialogOpen}>
        <DialogContent className="bg-gray-900 text-white border-gray-800 max-w-3xl">
          <DialogHeader>
            <DialogTitle>Détails de la vidéo</DialogTitle>
            <DialogDescription>
              Informations sur la vidéo associée à ce paiement.
            </DialogDescription>
          </DialogHeader>
          {false && (
            <div className="space-y-4">
              <div className="aspect-video bg-black/50 rounded-lg flex items-center justify-center">
                <div className="text-center">
                  <p className="text-lg font-medium text-white">Video Title</p>
                  <p className="text-sm text-gray-400">
                    0 vues
                  </p>
                  <Button
                    variant="outline"
                    className="mt-4"
                    onClick={() => window.open("#", "_blank")}
                  >
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Voir la vidéo sur la plateforme
                  </Button>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <h3 className="text-sm font-medium text-gray-400">Créateur</h3>
                  <p className="text-white">User {selectedPayment?.userId}</p>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-gray-400">Sponsor</h3>
                  <p className="text-white">Brand {selectedPayment?.brandId}</p>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-gray-400">Montant</h3>
                  <p className="text-white">
                    {selectedPayment?.amount.toLocaleString("fr-FR", {
                      style: "currency",
                      currency: "EUR",
                    })}
                  </p>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-gray-400">Statut</h3>
                  <PaymentStatusBadge status={selectedPayment?.status || "pending"} />
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
} 