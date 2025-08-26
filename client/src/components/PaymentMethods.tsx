import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Wallet, CreditCard, Gamepad2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

export default function PaymentMethods() {
  const [paymentMethod, setPaymentMethod] = useState("crypto");
  const [walletAddress, setWalletAddress] = useState("");
  const [metaMaskConnected, setMetaMaskConnected] = useState(false);
  const [paypalConnected, setPaypalConnected] = useState(false);
  const [casinoOption, setCasinoOption] = useState("stake");
  const [casinoConnected, setCasinoConnected] = useState(false);
  const { toast } = useToast();

  // Function to connect to MetaMask (simulation)
  const connectMetaMask = async () => {
    // In a real implementation, this would use the MetaMask API
    // For now, we'll simulate a successful connection
    try {
      // Simulating API call
      await apiRequest("POST", "/api/connect/metamask", { connection: true });
      
      setMetaMaskConnected(true);
      toast({
        title: "MetaMask Connected",
        description: "Your MetaMask wallet has been successfully connected.",
      });
    } catch (error) {
      toast({
        title: "Connection Failed",
        description: "Failed to connect to MetaMask. Please try again.",
        variant: "destructive"
      });
    }
  };

  // Function to connect to PayPal (simulation)
  const connectPayPal = async () => {
    try {
      // Simulating API call
      await apiRequest("POST", "/api/connect/paypal", { connection: true });
      
      setPaypalConnected(true);
      toast({
        title: "PayPal Connected",
        description: "Your PayPal account has been successfully connected.",
      });
    } catch (error) {
      toast({
        title: "Connection Failed",
        description: "Failed to connect to PayPal. Please try again.",
        variant: "destructive"
      });
    }
  };

  // Function to connect to Casino (simulation)
  const connectCasino = async () => {
    try {
      // Simulating API call
      await apiRequest("POST", "/api/connect/casino", { 
        casinoName: casinoOption,
        connection: true 
      });
      
      setCasinoConnected(true);
      toast({
        title: "Casino Account Connected",
        description: `Your ${casinoOption.charAt(0).toUpperCase() + casinoOption.slice(1)} account has been successfully connected.`,
      });
    } catch (error) {
      toast({
        title: "Connection Failed",
        description: "Failed to connect to casino account. Please try again.",
        variant: "destructive"
      });
    }
  };

  // Function to handle wallet address input
  const handleWalletAddressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setWalletAddress(e.target.value);
  };

  // Function to save wallet address
  const saveWalletAddress = async () => {
    if (!walletAddress.trim()) {
      toast({
        title: "Error",
        description: "Please enter a valid wallet address",
        variant: "destructive"
      });
      return;
    }

    try {
      // Simulating API call
      await apiRequest("POST", "/api/connect/crypto-wallet", { 
        walletAddress,
        connection: true 
      });
      
      toast({
        title: "Wallet Address Saved",
        description: "Your crypto wallet address has been saved successfully.",
      });
    } catch (error) {
      toast({
        title: "Failed to Save",
        description: "Failed to save wallet address. Please try again.",
        variant: "destructive"
      });
    }
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Payout Methods</CardTitle>
        <CardDescription>
          Choose how you want to receive your earnings
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="crypto" className="w-full" onValueChange={setPaymentMethod}>
          <TabsList className="grid grid-cols-3 mb-6">
            <TabsTrigger value="crypto" className="flex items-center gap-2">
              <Wallet className="h-4 w-4" />
              <span>Crypto</span>
            </TabsTrigger>
            <TabsTrigger value="paypal" className="flex items-center gap-2">
              <CreditCard className="h-4 w-4" />
              <span>PayPal</span>
            </TabsTrigger>
            <TabsTrigger value="casino" className="flex items-center gap-2">
              <Gamepad2 className="h-4 w-4" />
              <span>Casino</span>
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="crypto" className="space-y-4">
            <div className="space-y-4">
              <div>
                <Label htmlFor="walletAddress">Wallet Address</Label>
                <Input
                  id="walletAddress"
                  placeholder="Enter your crypto wallet address"
                  className="mt-1"
                  value={walletAddress}
                  onChange={handleWalletAddressChange}
                />
              </div>
              <div className="flex gap-2">
                <Button onClick={saveWalletAddress}>
                  Save Wallet
                </Button>
                <Button 
                  variant={metaMaskConnected ? "outline" : "default"}
                  onClick={connectMetaMask}
                  className="flex items-center gap-2"
                >
                  {metaMaskConnected ? "MetaMask Connected" : "Connect MetaMask"}
                </Button>
              </div>
              <div className="mt-2 text-sm text-gray-500">
                {metaMaskConnected && <p className="text-green-500">✓ MetaMask wallet connected</p>}
                <p>Supported cryptocurrencies: Bitcoin (BTC), Ethereum (ETH), USDT (ERC20)</p>
              </div>
            </div>
          </TabsContent>
          
          <TabsContent value="paypal" className="space-y-4">
            <div>
              <p className="mb-4">
                Connect your PayPal account to receive payouts directly to your PayPal balance.
              </p>
              <Button 
                onClick={connectPayPal}
                className="w-full sm:w-auto"
                variant={paypalConnected ? "outline" : "default"}
              >
                {paypalConnected ? "PayPal Account Connected" : "Connect PayPal Account"}
              </Button>
              {paypalConnected && (
                <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-md">
                  <p className="text-green-600 text-sm">
                    ✓ Your PayPal account has been connected successfully.
                  </p>
                </div>
              )}
            </div>
          </TabsContent>
          
          <TabsContent value="casino" className="space-y-4">
            <div>
              <p className="mb-4">
                Connect your casino account to receive payouts directly to your casino balance.
              </p>
              <div className="my-4">
                <Label className="text-base font-medium mb-2 block">Select Casino</Label>
                <RadioGroup 
                  defaultValue="stake" 
                  value={casinoOption} 
                  onValueChange={setCasinoOption}
                  className="flex flex-col space-y-3"
                >
                  <div className="flex items-center space-x-3">
                    <RadioGroupItem value="stake" id="stake" />
                    <Label htmlFor="stake" className="font-normal cursor-pointer">Stake</Label>
                  </div>
                  <div className="flex items-center space-x-3">
                    <RadioGroupItem value="rainbet" id="rainbet" />
                    <Label htmlFor="rainbet" className="font-normal cursor-pointer">Rainbet</Label>
                  </div>
                </RadioGroup>
              </div>
              <Button 
                onClick={connectCasino}
                variant={casinoConnected ? "outline" : "default"}
              >
                {casinoConnected 
                  ? `${casinoOption.charAt(0).toUpperCase() + casinoOption.slice(1)} Account Connected` 
                  : "Connect / Create Account"}
              </Button>
              {casinoConnected && (
                <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-md">
                  <p className="text-green-600 text-sm">
                    ✓ Your {casinoOption.charAt(0).toUpperCase() + casinoOption.slice(1)} account has been connected successfully.
                  </p>
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}