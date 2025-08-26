import React from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { 
  Table, 
  TableBody, 
  TableCaption, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Loader2 } from "lucide-react";

// Interface pour les requêtes de paiement
interface PaymentRecord {
  id: number;
  amount: number;
  createdAt: string;
  status: 'pending' | 'confirmed' | 'rejected';
  paymentMethod: string;
  notes?: string;
}

export default function PaymentHistory() {
  const { data: payments, isLoading } = useQuery<PaymentRecord[]>({
    queryKey: ['/api/payments/history'],
  });

  if (isLoading) {
    return (
      <div className="dark-box glass-effect-dark rounded-xl p-6 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-blue mx-auto" />
        <p className="text-gray-300 mt-2">Loading payment history...</p>
      </div>
    );
  }

  if (!payments || payments.length === 0) {
    return (
      <div className="dark-box glass-effect-dark rounded-xl p-6 text-center">
        <h3 className="text-xl font-medium mb-2 text-white">No Payments Yet</h3>
        <p className="text-gray-300">
          Your payment history will appear here once you've processed a cashout.
        </p>
      </div>
    );
  }

  // Helper function to get badge styling based on status
  const getStatusBadgeStyle = (status: string) => {
    switch (status) {
      case 'confirmed':
        return 'bg-green-500/20 text-green-500 hover:bg-green-500/30';
      case 'pending':
        return 'bg-brand-blue/20 text-brand-blue hover:bg-brand-blue/30';
      case 'rejected':
        return 'bg-red-500/20 text-red-500 hover:bg-red-500/30';
      default:
        return 'bg-gray-500/20 text-gray-400 hover:bg-gray-500/30';
    }
  };

  // Helper function to format status display
  const formatStatus = (status: string) => {
    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  return (
    <div className="dark-box glass-effect-dark rounded-xl overflow-hidden">
      <div className="p-6 border-b border-gray-800">
        <h2 className="text-lg font-medium text-white">Payment History</h2>
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableCaption>
            A history of your payment transactions
          </TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.map((payment) => (
              <TableRow key={payment.id}>
                <TableCell className="font-medium">
                  {format(new Date(payment.createdAt), "MMM d, yyyy")}
                </TableCell>
                <TableCell className="text-green-400">${payment.amount.toFixed(2)}</TableCell>
                <TableCell>
                  {payment.paymentMethod === 'stripe' ? 'Stripe' : payment.paymentMethod}
                </TableCell>
                <TableCell>
                  <Badge className={getStatusBadgeStyle(payment.status)}>
                    {formatStatus(payment.status)}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}