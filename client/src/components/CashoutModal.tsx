import React, { useState, useEffect } from 'react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { RadioGroup, RadioGroupItem } from './ui/radio-group';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { FaDollarSign, FaBitcoin, FaPaypal, FaDice, FaGamepad } from 'react-icons/fa';
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from 'lucide-react';

interface CashoutModalProps {
  open: boolean;
  onClose: () => void;
  onCashout: (paymentMethod: string) => void;
  availableBalance: number;
  processingCashout: boolean;
}

export default function CashoutModal({
  open,
  onClose,
  onCashout,
  availableBalance,
  processingCashout
}: CashoutModalProps) {
  const [selectedMethod, setSelectedMethod] = useState<string>('PayPal');
  const [selectedCasino, setSelectedCasino] = useState<'stake' | 'rainbet'>('stake');
  const [step, setStep] = useState<'select' | 'details'>('select');
  const [amount, setAmount] = useState<string>('');
  const [paypalEmail, setPaypalEmail] = useState<string>('');
  const [cryptoAddress, setCryptoAddress] = useState<string>('');
  const [casinoUsername, setCasinoUsername] = useState<string>('');
  const [accountInfo, setAccountInfo] = useState<{
    connected: boolean;
    payoutsEnabled?: boolean;
    detailsSubmitted?: boolean;
    requirementsDue?: number;
  } | null>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState(false);
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);
  
  const handleMaxClick = () => {
    setAmount(availableBalance.toString());
  };
  
  const displayAmount = parseFloat(amount) || 0;
  const amountAfterFees = displayAmount * 0.8; // 20% fee
  
  const { toast } = useToast();

  // On open, check Stripe account and branch accordingly
  useEffect(() => {
    const check = async () => {
      if (!open) return;
      setIsLoadingStatus(true);
      try {
        const resp = await fetch('/api/payments/account', {
          method: 'GET',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' }
        });
        if (resp.status === 401 || resp.status === 403) {
          window.location.href = '/login';
          return;
        }
        const data = await resp.json();
        if (resp.ok) {
          if (!data.connected) {
            // No account -> create or onboarding
            const linkResp = await fetch('/api/payments/connect', {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' }
            });
            const linkData = await linkResp.json();
            if (linkResp.ok && linkData.url) {
              window.location.href = linkData.url;
              return;
            }
            toast({ title: 'Unable to start Stripe onboarding', description: linkData?.error || 'Please try again.', variant: 'destructive' });
            return;
          }
          setAccountInfo({
            connected: true,
            payoutsEnabled: !!data.payoutsEnabled,
            detailsSubmitted: !!data.detailsSubmitted,
            requirementsDue: data.requirementsDue ?? 0,
          });
          // Pre-fill amount when eligible
          setAmount(availableBalance.toFixed(2));
        } else {
          setAccountInfo({ connected: false });
        }
      } catch (e) {
        setAccountInfo({ connected: false });
      } finally {
        setIsLoadingStatus(false);
      }
    };
    check();
  }, [open, availableBalance]);

  const needsSetup = !!(accountInfo?.connected && (!accountInfo.detailsSubmitted || (accountInfo.requirementsDue ?? 0) > 0));

  const continueStripeSetup = async () => {
    try {
      setIsCreatingAccount(true);
      const resp = await fetch('/api/payments/connect', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await resp.json();
      if (resp.ok && data.url) {
        window.location.href = data.url;
        return;
      }
      if (resp.status === 401 || resp.status === 403) {
        window.location.href = '/login';
        return;
      }
      toast({ title: 'Stripe setup', description: data?.error || 'Unable to continue setup', variant: 'destructive' });
    } finally {
      setIsCreatingAccount(false);
    }
  };

  // Submit Stripe cashout request via payments/request
  const submitStripeCashoutRequest = async () => {
    try {
      const response = await fetch('/api/payments/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ amount: displayAmount })
      });
      if (response.status === 401 || response.status === 403) {
        window.location.href = '/login';
        return;
      }
      const data = await response.json();
      if (response.ok && data.success) {
        toast({ title: 'Cashout request submitted', description: 'Review in ~4 days.' });
        onCashout('stripe');
        onClose();
      } else if (response.status === 409) {
        // Likely account needs action
        await fetch('/api/payments/account', { method: 'GET', credentials: 'include' });
        toast({ title: 'Action needed', description: data?.message || 'Please complete your Stripe setup.' });
      } else {
        toast({ title: 'Cashout failed', description: data?.message || 'Please try again later.', variant: 'destructive' });
      }
    } catch (error) {
      toast({ title: 'Network error', description: 'Please try again later.', variant: 'destructive' });
    }
  };

  const handleCashout = async () => {
    if (step === 'select') {
      if (selectedMethod === 'stripe') {
        // Move to details form (amount preset)
        setStep('details');
      } else {
        setStep('details');
      }
      return;
    }
    
    // Validation des champs
    if (displayAmount <= 0 || displayAmount > availableBalance) {
      toast({
        title: "Invalid amount",
        description: "Please enter a valid amount to withdraw",
        variant: "destructive",
      });
      return;
    }
    
    if (selectedMethod === 'PayPal' && !paypalEmail) {
      toast({
        title: "Missing information",
        description: "Please enter your PayPal email address",
        variant: "destructive",
      });
      return;
    }
    
    if (selectedMethod === 'Crypto' && !cryptoAddress) {
      toast({
        title: "Missing information",
        description: "Please enter your crypto wallet address",
        variant: "destructive",
      });
      return;
    }
    
    if (selectedMethod === 'Casino' && !casinoUsername) {
      toast({
        title: "Missing information",
        description: "Please enter your casino username",
        variant: "destructive",
      });
      return;
    }
    
    if (selectedMethod === 'stripe') {
      await submitStripeCashoutRequest();
      return;
    }
    
    // Other methods
    if (selectedMethod === 'Casino') {
      onCashout(selectedCasino);
    } else {
      onCashout(selectedMethod);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2
    }).format(amount);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-gray-900 border-gray-800 text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-white">Cash Out Earnings</DialogTitle>
          <DialogDescription className="text-gray-300">
            Available balance: <span className="text-green-400 font-medium">{formatCurrency(availableBalance)}</span>
          </DialogDescription>
        </DialogHeader>

        {isLoadingStatus ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-brand-blue" />
            <span className="ml-2 text-gray-300">Checking account status...</span>
          </div>
        ) : (
          <>
            {needsSetup && (
              <div className="mb-4 p-3 rounded-md border border-yellow-600 bg-yellow-900/30 text-yellow-200 text-sm flex items-center justify-between">
                <span>Complete your Stripe setup to enable payouts.</span>
                <Button size="sm" onClick={continueStripeSetup} disabled={isCreatingAccount} className="bg-blue-600 hover:bg-blue-700">
                  {isCreatingAccount ? 'Opening…' : 'Continue setup'}
                </Button>
              </div>
            )}

            {step === 'select' ? (
              <div className="py-4">
                <h3 className="text-white text-lg font-medium mb-3">Select Payment Method</h3>
                {/* Stripe option */}
                <div
                  className={`p-4 rounded-lg border mb-3 ${
                    selectedMethod === 'stripe' 
                      ? 'border-brand-blue bg-brand-blue/10' 
                      : 'border-gray-700 bg-gray-800/50 hover:bg-gray-800'
                  } cursor-pointer transition-colors`}
                  onClick={() => setSelectedMethod('stripe')}
                >
                  <div className="flex items-center">
                    <div className={`w-5 h-5 rounded-full border ${
                      selectedMethod === 'stripe' ? 'border-brand-blue' : 'border-gray-500'
                    } flex items-center justify-center mr-3`}>
                      {selectedMethod === 'stripe' && (
                        <div className="w-3 h-3 rounded-full bg-brand-blue"></div>
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="font-medium">Stripe</div>
                      <div className="text-xs text-gray-400">Fast and secure payouts to your bank account</div>
                    </div>
                    <div className="text-xs text-gray-400">
                      {accountInfo?.connected ? (
                        !needsSetup ? '✓ Ready' : '⚠️ Setup needed'
                      ) : 'Connect account'}
                    </div>
                  </div>
                </div>
                {/* Other methods */}
                <RadioGroup 
                  defaultValue="PayPal" 
                  value={selectedMethod}
                  onValueChange={setSelectedMethod}
                  className="space-y-3"
                >
                  <div className="flex items-center space-x-2 bg-gray-800 p-4 rounded-lg border border-gray-700 hover:border-blue-500 transition">
                    <RadioGroupItem value="PayPal" id="option-paypal" />
                    <Label htmlFor="option-paypal" className="flex items-center cursor-pointer w-full">
                      <FaPaypal className="h-5 w-5 text-blue-400 mr-3" />
                      <div>
                        <p className="text-white font-medium">PayPal</p>
                        <p className="text-gray-400 text-sm">2-3 business days to process</p>
                      </div>
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2 bg-gray-800 p-4 rounded-lg border border-gray-700 hover:border-blue-500 transition">
                    <RadioGroupItem value="Crypto" id="option-crypto" />
                    <Label htmlFor="option-crypto" className="flex items-center cursor-pointer w-full">
                      <FaBitcoin className="h-5 w-5 text-yellow-500 mr-3" />
                      <div>
                        <p className="text-white font-medium">Crypto Wallet (USDT)</p>
                        <p className="text-gray-400 text-sm">1-2 business days to process</p>
                      </div>
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2 bg-gray-800 p-4 rounded-lg border border-gray-700 hover:border-blue-500 transition">
                    <RadioGroupItem value="Casino" id="option-casino" />
                    <Label htmlFor="option-casino" className="flex items-center cursor-pointer w-full">
                      <FaDice className="h-5 w-5 text-red-500 mr-3" />
                      <div>
                        <p className="text-white font-medium">Casino Balance</p>
                        <p className="text-gray-400 text-sm">Instant processing</p>
                      </div>
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2 bg-gray-800 p-4 rounded-lg border border-gray-700 hover:border-blue-500 transition">
                    <RadioGroupItem value="Bank" id="option-bank" />
                    <Label htmlFor="option-bank" className="flex items-center cursor-pointer w-full">
                      <FaDollarSign className="h-5 w-5 text-green-500 mr-3" />
                      <div>
                        <p className="text-white font-medium">Bank Account</p>
                        <p className="text-gray-400 text-sm">3-5 business days to process</p>
                      </div>
                    </Label>
                  </div>
                </RadioGroup>
              </div>
            ) : (
              <div className="py-4">
                <h3 className="text-white text-lg font-medium mb-3">
                  {selectedMethod === 'PayPal' && 'PayPal Account Details'}
                  {selectedMethod === 'Crypto' && 'Crypto Wallet Details'}
                  {selectedMethod === 'Casino' && 'Casino Account Details'}
                  {selectedMethod === 'Bank' && 'Bank Account Details'}
                  {selectedMethod === 'stripe' && 'Stripe Cashout'}
                </h3>
                {selectedMethod === 'stripe' ? (
                  <div className="space-y-4">
                    <div className="mb-4">
                      <Label htmlFor="amount" className="text-white mb-2 block">Amount to Withdraw</Label>
                      <div className="flex gap-2">
                        <Input
                          id="amount"
                          type="number"
                          placeholder="Enter amount"
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          className="bg-gray-800 border-gray-700 text-white flex-1"
                          min="0"
                          max={availableBalance}
                          step="0.01"
                        />
                        <Button onClick={handleMaxClick} className="bg-blue-600 hover:bg-blue-700 text-white px-3">Max</Button>
                      </div>
                      {displayAmount > 0 && (
                        <div className="mt-2 text-sm">
                          <p className="text-gray-400">Platform fee (20%): -${(displayAmount * 0.20).toFixed(2)}</p>
                          <p className="text-green-400 font-medium">You will receive: ${amountAfterFees.toFixed(2)}</p>
                        </div>
                      )}
                    </div>
                  </div>
                ) : null}

                {selectedMethod === 'PayPal' && (
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="paypal-email" className="text-white mb-2 block">PayPal Email Address</Label>
                      <Input 
                        id="paypal-email"
                        type="email"
                        placeholder="your-email@example.com"
                        value={paypalEmail}
                        onChange={(e) => setPaypalEmail(e.target.value)}
                        className="bg-gray-800 border-gray-700 text-white"
                      />
                    </div>
                    <div className="flex items-center justify-between pt-2">
                      <div className="flex items-center">
                        <FaPaypal className="h-5 w-5 text-blue-400 mr-2" />
                        <span className="text-gray-300 text-sm">PayPal account will be connected</span>
                      </div>
                    </div>
                  </div>
                )}
                
                {selectedMethod === 'Crypto' && (
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="crypto-address" className="text-white mb-2 block">USDT Wallet Address (TRC20)</Label>
                      <Input 
                        id="crypto-address"
                        placeholder="T..."
                        value={cryptoAddress}
                        onChange={(e) => setCryptoAddress(e.target.value)}
                        className="bg-gray-800 border-gray-700 text-white font-mono text-sm"
                      />
                    </div>
                    <div className="flex items-center justify-between pt-2">
                      <div className="flex items-center">
                        <FaBitcoin className="h-5 w-5 text-yellow-500 mr-2" />
                        <span className="text-gray-300 text-sm">Only enter addresses from trusted exchanges</span>
                      </div>
                    </div>
                  </div>
                )}
                
                {selectedMethod === 'Casino' && (
                  <div className="space-y-4">
                    <Tabs defaultValue="stake" className="w-full" onValueChange={(value) => setSelectedCasino(value as 'stake' | 'rainbet')}>
                      <TabsList className="w-full bg-gray-900">
                        <TabsTrigger value="stake" className="flex-1">Stake.com</TabsTrigger>
                        <TabsTrigger value="rainbet" className="flex-1">Rainbet</TabsTrigger>
                      </TabsList>
                      <TabsContent value="stake" className="mt-4">
                        <div>
                          <Label htmlFor="stake-username" className="text-white mb-2 block">Stake.com Username</Label>
                          <Input 
                            id="stake-username"
                            placeholder="Your Stake.com username"
                            value={casinoUsername}
                            onChange={(e) => setCasinoUsername(e.target.value)}
                            className="bg-gray-800 border-gray-700 text-white"
                          />
                        </div>
                      </TabsContent>
                      <TabsContent value="rainbet" className="mt-4">
                        <div>
                          <Label htmlFor="rainbet-username" className="text-white mb-2 block">Rainbet Username</Label>
                          <Input 
                            id="rainbet-username"
                            placeholder="Your Rainbet username"
                            value={casinoUsername}
                            onChange={(e) => setCasinoUsername(e.target.value)}
                            className="bg-gray-800 border-gray-700 text-white"
                          />
                        </div>
                      </TabsContent>
                    </Tabs>
                    <div className="flex items-center justify-between pt-2">
                      <div className="flex items-center">
                        <FaGamepad className="h-5 w-5 text-red-400 mr-2" />
                        <span className="text-gray-300 text-sm">Funds will be available instantly</span>
                      </div>
                    </div>
                  </div>
                )}
                
                {selectedMethod === 'Bank' && (
                  <div className="space-y-4">
                    <p className="text-gray-300">To withdraw to your bank account, you'll need to complete a verification process. After clicking "Continue", you'll receive an email with instructions.</p>
                  </div>
                )}
              </div>
            )}

            <DialogFooter className="flex sm:justify-between">
              {step === 'select' ? (
                <>
                  <Button 
                    variant="outline"
                    onClick={() => onClose()}
                    className="text-gray-300 border-gray-700 hover:bg-gray-800 hover:text-white"
                    disabled={processingCashout}
                  >
                    Cancel
                  </Button>
                  <Button 
                    onClick={handleCashout}
                    className="bg-blue-600 hover:bg-blue-700 text-white"
                    disabled={processingCashout || isCreatingAccount}
                  >
                    {processingCashout || isCreatingAccount ? (
                      <span className="flex items-center">
                        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        {isCreatingAccount ? 'Connecting...' : 'Processing...'}
                      </span>
                    ) : (
                      'Continue'
                    )}
                  </Button>
                </>
              ) : (
                <>
                  <Button 
                    variant="outline"
                    onClick={() => setStep('select')}
                    className="text-gray-300 border-gray-700 hover:bg-gray-800 hover:text-white"
                    disabled={processingCashout}
                  >
                    Back
                  </Button>
                  <Button 
                    onClick={handleCashout}
                    className="bg-blue-600 hover:bg-blue-700 text-white"
                    disabled={processingCashout || !amount || parseFloat(amount) <= 0 || parseFloat(amount) > availableBalance || needsSetup}
                  >
                    {processingCashout ? (
                      <span className="flex items-center">
                        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Processing...
                      </span>
                    ) : (
                      'Cash Out'
                    )}
                  </Button>
                </>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}