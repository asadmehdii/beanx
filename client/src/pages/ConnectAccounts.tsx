import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useInstagram } from "@/context/InstagramContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { SiTiktok, SiYoutube, SiFacebook } from "react-icons/si";
import { Loader2, CheckCircle, XCircle, RefreshCw, AlertCircle, Info } from "lucide-react";

// Define connected account type
interface ConnectedAccount {
  connected: boolean;
  username: string;
  connectedAt: string;
  metadata: any;
}

// Define response type
interface ConnectedAccountsResponse {
  connectedAccounts: {
    tiktok?: ConnectedAccount;
    google?: ConnectedAccount; // For YouTube
    youtube?: ConnectedAccount; // New dedicated YouTube connection
    facebook?: ConnectedAccount; // For Instagram (Meta platform)
  }
}

export default function ConnectAccounts() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { refreshUser } = useAuth();
  const { clearCache } = useInstagram(); // Utiliser le contexte Instagram
  const { search } = window.location;
  const params = new URLSearchParams(search);
  const successPlatform = params.get('success');
  const errorPlatform = params.get('error');
  const status = params.get('status');
  
  // State for success/error alerts
  const [alert, setAlert] = useState<{ type: 'success' | 'error', message: string } | null>(null);
  // State for validation info message
  const [showValidationInfo, setShowValidationInfo] = useState<boolean>(false);
  
  // Refresh user data when component mounts
  useEffect(() => {
    // Appeler refreshUser seulement une fois au montage du composant
    const fetchData = async () => {
      await refreshUser();
    };
    fetchData();
    // Ne pas inclure refreshUser dans les dépendances pour éviter une boucle infinie
  }, []);
  
  // Handle query parameters for OAuth callbacks
  useEffect(() => {
    if (successPlatform) {
      setAlert({ 
        type: 'success', 
        message: `Successfully connected your ${formatPlatformName(successPlatform)} account!` 
      });
      setShowValidationInfo(true);
      
      // Refresh user data after successful connection
      refreshUser();
      
      // Clear Instagram cache if Facebook was connected
      if (successPlatform === 'facebook') {
        clearCache();
      }
      
      // Remove query params after displaying message
      window.history.replaceState({}, document.title, "/connect-accounts");
    } else if (errorPlatform) {
      setAlert({ 
        type: 'error', 
        message: `Failed to connect your ${formatPlatformName(errorPlatform.replace('_auth_failed', ''))} account. Please try again.` 
      });
      
      // Remove query params after displaying message
      window.history.replaceState({}, document.title, "/connect-accounts");
    } else if (status === 'yt_connected') {
      setAlert({
        type: 'success',
        message: 'YouTube connected successfully! You can now upload videos directly to YouTube.'
      });
      setShowValidationInfo(true);
      
      // Refresh connected accounts data and user data
      refetch();
      refreshUser();
      
      // Remove query params after displaying message
      window.history.replaceState({}, document.title, "/connect-accounts");
    } else if (status === 'tiktok_connected') {
      setAlert({
        type: 'success',
        message: '🎉 TikTok account connected!'
      });
      setShowValidationInfo(true);
      
      // Refresh connected accounts data and user data
      refetch();
      refreshUser();
      
      // Remove query params after displaying message
      window.history.replaceState({}, document.title, "/connect-accounts");
    } else if (status === 'facebook_connected') {
      setAlert({
        type: 'success',
        message: '🎉 Facebook account connected! You can now publish to Instagram Reels.'
      });
      setShowValidationInfo(true);
      
      // Refresh connected accounts data and user data
      refetch();
      refreshUser();
      
      // Clear Instagram cache when Facebook is connected
      clearCache();
      
      // Remove query params after displaying message
      window.history.replaceState({}, document.title, "/connect-accounts");
    } else if (status === 'youtube_connected') {
      setAlert({
        type: 'success',
        message: '🎉 YouTube account connected! You can now upload videos directly to YouTube.'
      });
      setShowValidationInfo(true);
      
      // Refresh connected accounts data and user data
      refetch();
      refreshUser();
      
      // Remove query params after displaying message
      window.history.replaceState({}, document.title, "/connect-accounts");
    }
  }, [successPlatform, errorPlatform, status, refreshUser, clearCache]);
  
  // Format platform name for display
  const formatPlatformName = (platform: string): string => {
    switch (platform) {
      case 'tiktok': return 'TikTok';
      case 'google': return 'YouTube';
      case 'youtube': return 'YouTube';
      case 'facebook': return 'Facebook';
      default: return platform;
    }
  };
  
  // Query to fetch connected accounts
  const { data, isLoading, error, refetch } = useQuery<ConnectedAccountsResponse>({
    queryKey: ['/api/connected-accounts'],
    refetchOnWindowFocus: false,
  });
  
  // Mutation to disconnect an account
  const disconnectMutation = useMutation({
    mutationFn: async (platform: string) => {
      await apiRequest('POST', `/api/disconnect-account/${platform}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/connected-accounts'] });
      toast({
        title: 'Account disconnected',
        description: 'Your account has been successfully disconnected.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error',
        description: `Failed to disconnect account: ${error.message}`,
        variant: 'destructive',
      });
    },
  });
  
  // Handle account connection
  const handleConnect = (platform: string) => {
    // Special case for YouTube with our new dedicated endpoint
    if (platform === 'youtube') {
      window.location.href = '/connect/youtube';
      return;
    }
    
    // Special case for TikTok with our new dedicated endpoint
    if (platform === 'tiktok') {
      window.location.href = '/connect/tiktok';
      return;
    }
    
    // Special case for Facebook with our new dedicated endpoint
    if (platform === 'facebook') {
      window.location.href = '/connect/facebook';
      return;
    }
    
    // Special URL format for Google OAuth with flowName parameter
    if (platform === 'google') {
      window.location.href = '/api/auth/google?flowName=GeneralOAuthFlow';
    } else {
      // Redirect to the appropriate OAuth endpoint for other platforms
      window.location.href = `/api/auth/${platform}`;
    }
  };
  
  // Handle account disconnection
  const handleDisconnect = (platform: string) => {
    // Show a confirmation toast before proceeding
    toast({
      title: `Disconnecting ${formatPlatformName(platform)}`,
      description: "Please wait while we disconnect your account...",
    });
    
    // Clear Instagram cache if disconnecting Facebook
    if (platform === 'facebook') {
      clearCache();
    }
    
    // Execute the disconnect mutation
    disconnectMutation.mutate(platform);
  };
  
  // Helper to get platform-specific icon
  const getPlatformIcon = (platform: string) => {
    switch (platform) {
      case 'tiktok': return <SiTiktok className="h-6 w-6 text-white" />;
      case 'google': return <SiYoutube className="h-6 w-6 text-red-500" />;
      case 'youtube': return <SiYoutube className="h-6 w-6 text-red-500" />;
      case 'facebook': return <SiFacebook className="h-6 w-6 text-blue-500" />;
      default: return null;
    }
  };
  
  // Helper to get platform-specific colors
  const getPlatformColor = (platform: string) => {
    switch (platform) {
      case 'tiktok': return 'bg-black hover:bg-gray-800 text-white';
      case 'google': return 'bg-red-600 hover:bg-red-700 text-white';
      case 'youtube': return 'bg-red-600 hover:bg-red-700 text-white';
      case 'facebook': return 'bg-blue-600 hover:bg-blue-700 text-white';
      default: return 'bg-gray-200 hover:bg-gray-300 text-gray-800';
    }
  };
  
  // Render an account card
  const renderAccountCard = (platform: string, account?: ConnectedAccount) => {
    const isConnected = account?.connected || false;
    const username = account?.username || '';
    const buttonColor = getPlatformColor(platform);
    const connectedDate = account?.connectedAt ? new Date(account.connectedAt).toLocaleDateString() : '';
    
    return (
      <Card className="w-full max-w-md mx-auto dark-card glass-effect-dark shadow-lg border border-gray-800">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <div className="flex items-center space-x-2">
            {getPlatformIcon(platform)}
            <CardTitle className="text-white">{formatPlatformName(platform)}</CardTitle>
          </div>
          {isConnected && (
            <div className="flex items-center text-sm text-green-400">
              <CheckCircle className="h-4 w-4 mr-1" />
              Connected
            </div>
          )}
        </CardHeader>
        <CardContent>
          <div className="min-h-16 mt-2 text-gray-300">
            {isConnected ? (
              <div>
                <div className="text-sm font-medium text-gray-400">Connected account:</div>
                <div className="text-lg font-semibold text-white">{username}</div>
                {connectedDate && (
                  <div className="text-xs text-gray-500 mt-1">
                    Connected on {connectedDate}
                  </div>
                )}
              </div>
            ) : (
              <div>
                {platform === 'google' || platform === 'youtube' ? (
                  <>
                    <p>Connect your YouTube account to access YouTube features. This will allow you to:</p>
                    <ul className="list-disc pl-5 mt-2 space-y-1 text-sm">
                      <li>Upload videos directly to YouTube</li>
                      <li>Publish as YouTube Shorts</li>
                      <li>Track video performance</li>
                    </ul>
                  </>
                ) : platform === 'facebook' ? (
                  <>
                    <p>Connect your Facebook account to access Instagram features. This will allow you to:</p>
                    <ul className="list-disc pl-5 mt-2 space-y-1 text-sm">
                      <li>Publish videos to Instagram Reels</li>
                      <li>Manage your Instagram content</li>
                    </ul>
                  </>
                ) : (
                  <p>Connect your {formatPlatformName(platform)} account to post directly from our platform.</p>
                )}
              </div>
            )}
          </div>
        </CardContent>
        <CardFooter className="flex flex-col">
          {isConnected ? (
            <Button 
              variant="outline" 
              className="w-full border border-gray-700 hover:bg-gray-800 text-gray-300" 
              onClick={() => handleDisconnect(platform)}
              disabled={disconnectMutation.isPending}
            >
              {disconnectMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Disconnecting...
                </>
              ) : (
                <>
                  <XCircle className="mr-2 h-4 w-4 text-red-400" />
                  Disconnect
                </>
              )}
            </Button>
          ) : (
            <>
              <Button 
                className={`w-full ${buttonColor} glow-effect-sm`} 
                onClick={() => handleConnect(platform)}
              >
                <div className="mr-2">{getPlatformIcon(platform)}</div>
                Connect with {formatPlatformName(platform)}
              </Button>
              {platform === 'facebook' && (
                <p className="text-xs text-gray-400 mt-2 text-center">
                  Required to publish videos on Instagram Reels.
                </p>
              )}
            </>
          )}
        </CardFooter>
      </Card>
    );
  };
  
  return (
    <div className="container max-w-5xl py-8 mx-auto flex flex-col items-center">
      <div className="w-full flex flex-col items-center mb-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold gradient-text">Connect Your Accounts</h1>
          <p className="text-gray-300 mt-1">
            Connect your social media accounts to post directly from our platform
          </p>
        </div>
        <Button 
          variant="ghost"
          size="sm" 
          onClick={() => refetch()} 
          disabled={isLoading}
          className="glass-effect border border-gray-800 hover:bg-gray-800 mt-4"
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''} text-brand-blue`} />
          Refresh
        </Button>
      </div>
      
      {/* Display alert for OAuth callbacks */}
      {alert && (
        <Alert 
          variant={alert.type === 'success' ? 'default' : 'destructive'} 
          className={`mb-6 w-full max-w-3xl ${
            alert.type === 'success' 
              ? 'bg-green-900 bg-opacity-30 border border-green-800 text-green-300' 
              : 'bg-red-900 bg-opacity-30 border border-red-800 text-red-300'
          }`}
        >
          <AlertCircle className={`h-4 w-4 ${alert.type === 'success' ? 'text-green-400' : 'text-red-400'}`} />
          <AlertTitle>
            {alert.type === 'success' ? 'Success!' : 'Error!'}
          </AlertTitle>
          <AlertDescription>
            {alert.message}
          </AlertDescription>
        </Alert>
      )}

      {/* Display validation info message */}
      {showValidationInfo && (
        <Alert 
          variant="default" 
          className="mb-6 w-full max-w-3xl bg-blue-900 bg-opacity-30 border border-blue-800 text-blue-300"
        >
          <Info className="h-4 w-4 text-blue-400" />
          <AlertTitle>Important Information</AlertTitle>
          <AlertDescription>
            Your account will be reviewed by our team within the next 48 hours. Once validated, you will have access to all campaigns matching your creator category. You can continue to use the platform in the meantime.
          </AlertDescription>
        </Alert>
      )}
      
      {/* Display error if API request fails */}
      {error && (
        <Alert 
          variant="destructive" 
          className="mb-6 w-full max-w-3xl bg-red-900 bg-opacity-30 border border-red-800 text-red-300"
        >
          <AlertCircle className="h-4 w-4 text-red-400" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>
            Failed to load connected accounts: {(error as Error).message}
          </AlertDescription>
        </Alert>
      )}
      
      {/* Accounts grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6 w-full max-w-4xl">
        {/* TikTok */}
        {renderAccountCard('tiktok', data?.connectedAccounts?.tiktok)}
        
        {/* YouTube - Use our new dedicated YouTube connection */}
        {renderAccountCard('youtube', data?.connectedAccounts?.youtube || data?.connectedAccounts?.google)}
        
        {/* Facebook (for Instagram) - Moved to where Twitter was */}
        {renderAccountCard('facebook', data?.connectedAccounts?.facebook)}
        
        {/* Instructions - Moved to where Facebook was */}
        <Card className="w-full max-w-md mx-auto dark-card glass-effect-dark shadow-lg border border-gray-800">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <div className="flex items-center space-x-2">
              <AlertCircle className="h-6 w-6 text-blue-400" />
              <CardTitle className="text-white">Why Connect Your Accounts?</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="min-h-16 mt-2 text-gray-300">
              <ul className="list-disc pl-5 space-y-2">
                <li>One-click publishing to all your platforms</li>
                <li>No need to manually enter API keys</li>
                <li>Secure OAuth for enhanced security</li>
                <li>Automatic token refreshing</li>
              </ul>
              <div className="mt-4 text-sm text-gray-400">
                All connections are encrypted and securely stored.
              </div>
      </div>
          </CardContent>
          <CardFooter className="flex flex-col">
        <Button 
              className="w-full bg-blue-600 hover:bg-blue-700 text-white glow-effect-sm"
              onClick={() => refetch()}
        >
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh Connections
        </Button>
          </CardFooter>
        </Card>
      </div>
      
      {/* Instructions - Removed the YouTube specific connection button and kept only the main instructions */}
      <div className="mt-12 bg-gray-900 p-6 rounded-lg glass-effect w-full max-w-4xl hidden">
        <h2 className="text-xl font-semibold mb-3 text-white">Why Connect Your Accounts?</h2>
        <ul className="list-disc pl-5 space-y-2 text-gray-300">
          <li>One-click publishing to all your social media platforms</li>
          <li>No need to manually enter API keys or credentials</li>
          <li>Safely connect through official OAuth for enhanced security</li>
          <li>Automatic access token refreshing - no need to reconnect regularly</li>
        </ul>
        <div className="mt-4 text-sm text-gray-400">
          All account connections are encrypted and securely stored. We only request the permissions 
          needed to post content on your behalf. You can disconnect your accounts at any time.
        </div>
      </div>
    </div>
  );
}