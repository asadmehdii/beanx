import { useState } from 'react';
import { Button } from "@/components/ui/button";
import CashoutModal from './CashoutModal';
import { useToast } from '@/hooks/use-toast';

export default function TestCashout() {
  const [open, setOpen] = useState(false);
  const [processingCashout, setProcessingCashout] = useState(false);
  const { toast } = useToast();

  const handleCashout = async (method: string) => {
    setProcessingCashout(true);
    toast({
      title: "Cashout Method",
      description: `You selected: ${method}`
    });
    
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    setOpen(false);
    setProcessingCashout(false);
    
    toast({
      title: "Cashout Success",
      description: "Your cashout was processed successfully!"
    });
  };

  return (
    <div className="p-8 flex flex-col items-center justify-center min-h-screen">
      <h1 className="text-3xl font-bold mb-6">Test Cashout Modal</h1>
      
      <Button 
        onClick={() => setOpen(true)}
        className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg text-lg"
      >
        Open Cashout Modal
      </Button>
      
      <CashoutModal
        open={open}
        onClose={() => setOpen(false)}
        availableBalance={35.4}
        onCashout={handleCashout}
        processingCashout={processingCashout}
      />
    </div>
  );
}