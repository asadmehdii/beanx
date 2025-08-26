import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  User,
  Settings,
  Wallet,
  Shield,
  AlertTriangle,
  LogOut,
  ChevronRight,
  UserCircle,
  Languages,
  Key,
  CreditCard,
  Globe,
  Share2,
  BrushIcon,
  Video,
  Upload,
  CheckCircle2,
  XCircle,
  Loader2,
  AlertCircle,
  CheckCircle,
} from "lucide-react";
import { useLocation } from "wouter";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export default function SettingsPage() {
  const { user, updateUser, logout } = useAuth();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  
  // User profile states
  const [displayName, setDisplayName] = useState(user?.displayName || "");
  const [email, setEmail] = useState(user?.email || "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [profilePicture, setProfilePicture] = useState(user?.profilePicture || "");
  
  // Social links states
  const [tiktokProfile, setTiktokProfile] = useState(user?.socialData?.tiktok || "");
  const [youtubeProfile, setYoutubeProfile] = useState(user?.socialData?.youtube || "");
  const [instagramProfile, setInstagramProfile] = useState(user?.socialData?.instagram || "");
  const [creatorHandle, setCreatorHandle] = useState(user?.socialData?.creatorHandle || "");
  
  // Security states
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [recentLogins] = useState([
    { device: "Chrome on Windows", location: "Paris, France", time: "2 hours ago", current: true },
    { device: "Safari on iPhone", location: "Paris, France", time: "Yesterday", current: false },
    { device: "Firefox on MacBook", location: "Lyon, France", time: "3 days ago", current: false },
  ]);
  
  // Preferences states
  const [language, setLanguage] = useState("en");
  const [defaultResolution, setDefaultResolution] = useState("1080p");
  const [overlayEnabled, setOverlayEnabled] = useState(true);
  
  // UI States
  const [isLoading, setIsLoading] = useState(false);
  const [profileErrors, setProfileErrors] = useState({
    displayName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  
  // Payment Methods state (normally would be fetched from API)
  const [paymentMethods] = useState([
    { type: "stripe", connected: true, account: "••••@gmail.com" },
    { type: "paypal", connected: false },
    { type: "crypto", connected: false },
  ]);
  
  const handleSaveProfile = async () => {
    // Validate fields
    const errors = {
      displayName: displayName.trim() === "" ? "Display name is required" : "",
      email: !/^\S+@\S+\.\S+$/.test(email) ? "Valid email is required" : "",
      password: password && password.length < 8 ? "Password must be at least 8 characters" : "",
      confirmPassword: password !== confirmPassword ? "Passwords do not match" : "",
    };
    
    setProfileErrors(errors);
    
    // Check if there are validation errors
    if (Object.values(errors).some(error => error !== "")) {
      return;
    }
    
    setIsLoading(true);
    
    try {
      // Simulate API request
      await new Promise(resolve => setTimeout(resolve, 800));
      
      // Combine all updates
      const updates = {
        displayName,
        email,
        ...(password ? { password } : {}),
        profilePicture,
        socialData: {
          tiktok: tiktokProfile,
          youtube: youtubeProfile,
          instagram: instagramProfile,
          creatorHandle
        },
        preferences: {
          language,
          defaultResolution,
          overlayEnabled
        }
      };
      
      await updateUser(updates);
      
      toast({
        title: "Settings Updated",
        description: "Your account settings have been saved successfully.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update settings. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleProfilePictureChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    // Normally would upload to storage, for now just creating object URL
    const imageUrl = URL.createObjectURL(file);
    setProfilePicture(imageUrl);
  };
  
  const handleDeleteAccount = async () => {
    // Implement account deletion logic
    toast({
      title: "Account Deletion Requested",
      description: "Please check your email to confirm account deletion.",
    });
  };
  
  const connectPaymentMethod = (type: string) => {
    // Navigate to connect page or open modal based on payment type
    toast({
      title: "Connect Payment Method",
      description: `Redirecting to connect ${type} account...`,
    });
  };

  return (
    <div className="container max-w-5xl py-8 mx-auto">
      <h1 className="text-3xl font-bold neon-text-gradient mb-8 text-center">Account Settings</h1>

      <Tabs defaultValue="account" className="space-y-8 w-full">
        <TabsList className="grid grid-cols-5 gap-2 bg-transparent mx-auto max-w-4xl">
          <TabsTrigger value="account" className="data-[state=active]:beanx-accent hover:beanx-shadow">
            <User className="mr-2 h-4 w-4" />
            Account
          </TabsTrigger>
          <TabsTrigger value="monetization" className="data-[state=active]:beanx-accent hover:beanx-shadow">
            <Wallet className="mr-2 h-4 w-4" />
            Monetization
          </TabsTrigger>
          <TabsTrigger value="security" className="data-[state=active]:beanx-accent hover:beanx-shadow">
            <Shield className="mr-2 h-4 w-4" />
            Security
          </TabsTrigger>
          <TabsTrigger value="profile" className="data-[state=active]:beanx-accent hover:beanx-shadow">
            <UserCircle className="mr-2 h-4 w-4" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="preferences" className="data-[state=active]:beanx-accent hover:beanx-shadow">
            <Settings className="mr-2 h-4 w-4" />
            Preferences
          </TabsTrigger>
        </TabsList>

        {/* 1. Account Settings */}
        <TabsContent value="account" className="w-full max-w-3xl mx-auto">
          <Card className="beanx-card">
            <CardHeader>
              <CardTitle className="beanx-title">Account Information</CardTitle>
              <CardDescription>Update your personal account details</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div>
                  <Label htmlFor="displayName">Display Name</Label>
                  <Input
                    id="displayName"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="bg-gray-800/60 hover-glow mt-1"
                    placeholder="Your display name"
                  />
                  {profileErrors.displayName && (
                    <p className="text-red-500 text-sm mt-1">{profileErrors.displayName}</p>
                  )}
                </div>
                
                <div>
                  <Label htmlFor="email">Email Address</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="bg-gray-800/60 hover-glow mt-1"
                    placeholder="your.email@example.com"
                  />
                  {profileErrors.email && (
                    <p className="text-red-500 text-sm mt-1">{profileErrors.email}</p>
                  )}
                </div>

                {/* Creator Validation Status */}
                <div className="border-t border-gray-700/50 pt-4 mt-4">
                  <h3 className="text-lg font-medium mb-3 text-blue-300">Creator Status</h3>
                  
                  {user?.approvalStatus === 'pending' && (
                    <div className="p-3 rounded-md bg-amber-500/10 border border-amber-500/30 flex items-start">
                      <AlertCircle className="h-5 w-5 text-amber-500 mt-0.5 mr-2 flex-shrink-0" />
                      <div>
                        <p className="text-amber-200 font-medium">Pending Validation</p>
                        <p className="text-amber-200/70 text-sm">
                          Your account is being reviewed by our team. You'll be able to access all campaigns after manual validation (24-48h).
                        </p>
                      </div>
                    </div>
                  )}
                  
                  {user?.approvalStatus === 'approved' && (
                    <div className="p-3 rounded-md bg-green-500/10 border border-green-500/30 flex items-start">
                      <CheckCircle className="h-5 w-5 text-green-500 mt-0.5 mr-2 flex-shrink-0" />
                      <div>
                        <p className="text-green-200 font-medium">Approved Creator</p>
                        <p className="text-green-200/70 text-sm">
                          Your account has been validated. Category: <span className="font-medium">{user?.approvedCategory || 'General'}</span>
                        </p>
                      </div>
                    </div>
                  )}
                  
                  {user?.approvalStatus === 'rejected' && (
                    <div className="p-3 rounded-md bg-red-500/10 border border-red-500/30 flex items-start">
                      <XCircle className="h-5 w-5 text-red-500 mt-0.5 mr-2 flex-shrink-0" />
                      <div>
                        <p className="text-red-200 font-medium">Validation Failed</p>
                        <p className="text-red-200/70 text-sm">
                          {user?.rejectionReason || 'Your account validation was rejected. Please contact support for more information.'}
                        </p>
                      </div>
                    </div>
                  )}
                  
                  {!user?.approvalStatus && (
                    <div className="p-3 rounded-md bg-blue-500/10 border border-blue-500/30">
                      <p className="text-blue-200">
                        Connect your social media accounts to complete your creator profile validation.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="border-t border-gray-800/60 pt-6">
                <h3 className="text-lg font-medium mb-4 text-blue-300">Change Password</h3>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="password">New Password (optional)</Label>
                    <Input
                      id="password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="bg-gray-800/60 hover-glow mt-1"
                      placeholder="Leave blank to keep current password"
                    />
                    {profileErrors.password && (
                      <p className="text-red-500 text-sm mt-1">{profileErrors.password}</p>
                    )}
                  </div>
                  
                  <div>
                    <Label htmlFor="confirmPassword">Confirm New Password</Label>
                    <Input
                      id="confirmPassword"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="bg-gray-800/60 hover-glow mt-1"
                      disabled={!password}
                      placeholder="Confirm new password"
                    />
                    {profileErrors.confirmPassword && (
                      <p className="text-red-500 text-sm mt-1">{profileErrors.confirmPassword}</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="border-t border-gray-800/60 pt-6">
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" className="w-full text-blue-400 border-blue-600 hover:bg-blue-900/30">
                      Delete Account
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="glassmorphism">
                    <AlertDialogHeader>
                      <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This action cannot be undone. Your account and all associated data will be permanently deleted.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={handleDeleteAccount} className="beanx-button">
                        Continue
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </CardContent>
            <CardFooter className="border-t border-gray-800/60 pt-6">
              <Button 
                onClick={handleSaveProfile}
                disabled={isLoading}
                className="ml-auto beanx-button"
              >
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Changes
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>

        {/* 2. Monetization & Payment Settings */}
        <TabsContent value="monetization" className="w-full max-w-3xl mx-auto">
          <Card className="beanx-card">
            <CardHeader>
              <CardTitle className="beanx-title">Monetization & Payment Settings</CardTitle>
              <CardDescription>Manage your payout methods and wallet connections</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                {/* Stripe Connection */}
                <div className="p-4 bg-gray-800/60 rounded-lg border border-gray-700/60 hover:border-blue-500/30 transition-colors">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-3">
                      <CreditCard className="h-5 w-5 text-blue-400" />
                      <div>
                        <h3 className="font-medium">Stripe Account</h3>
                        <p className="text-sm text-gray-400">Fast payouts directly to your bank account</p>
                      </div>
                    </div>
                    {paymentMethods.find(m => m.type === "stripe")?.connected ? (
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-300">{paymentMethods.find(m => m.type === "stripe")?.account}</span>
                        <div className="bg-blue-500/20 p-1 rounded-full">
                          <CheckCircle2 className="h-4 w-4 text-blue-400" />
                        </div>
                      </div>
                    ) : (
                      <Button 
                        variant="outline"
                        className="border-blue-500/40 text-blue-400 hover:bg-blue-950/40"
                        onClick={() => connectPaymentMethod('stripe')}
                      >
                        Connect
                      </Button>
                    )}
                  </div>
                </div>

                {/* PayPal Connection */}
                <div className="p-4 bg-gray-800/60 rounded-lg border border-gray-700/60 hover:border-blue-500/30 transition-colors">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-3">
                      <Wallet className="h-5 w-5 text-blue-400" />
                      <div>
                        <h3 className="font-medium">PayPal</h3>
                        <p className="text-sm text-gray-400">Receive payments to your PayPal account</p>
                      </div>
                    </div>
                    {paymentMethods.find(m => m.type === "paypal")?.connected ? (
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-300">{paymentMethods.find(m => m.type === "paypal")?.account}</span>
                        <div className="bg-blue-500/20 p-1 rounded-full">
                          <CheckCircle2 className="h-4 w-4 text-blue-400" />
                        </div>
                      </div>
                    ) : (
                      <Button 
                        variant="outline"
                        className="border-blue-500/40 text-blue-400 hover:bg-blue-950/40"
                        onClick={() => connectPaymentMethod('paypal')}
                      >
                        Connect
                      </Button>
                    )}
                  </div>
                </div>

                {/* Crypto Connection */}
                <div className="p-4 bg-gray-800/60 rounded-lg border border-gray-700/60 hover:border-blue-500/30 transition-colors">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-3">
                      <Globe className="h-5 w-5 text-blue-400" />
                      <div>
                        <h3 className="font-medium">Crypto Wallet</h3>
                        <p className="text-sm text-gray-400">Connect Solana or other wallets for crypto payments</p>
                      </div>
                    </div>
                    {paymentMethods.find(m => m.type === "crypto")?.connected ? (
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-300">{paymentMethods.find(m => m.type === "crypto")?.account}</span>
                        <div className="bg-blue-500/20 p-1 rounded-full">
                          <CheckCircle2 className="h-4 w-4 text-blue-400" />
                        </div>
                      </div>
                    ) : (
                      <Button 
                        variant="outline"
                        className="border-blue-500/40 text-blue-400 hover:bg-blue-950/40"
                        onClick={() => connectPaymentMethod('crypto')}
                      >
                        Connect
                      </Button>
                    )}
                  </div>
                </div>

                <div className="mt-4">
                  <div className="flex items-center gap-2 mb-2 text-yellow-500">
                    <AlertTriangle className="h-4 w-4" />
                    <span className="font-medium">Tax Information</span>
                  </div>
                  <p className="text-sm text-gray-400 mb-2">
                    Complete your tax details to avoid withholding on your payouts.
                  </p>
                  <Button 
                    variant="outline" 
                    className="w-full border-yellow-500/40 text-yellow-400 hover:bg-yellow-900/20"
                    onClick={() => navigate("/settings/tax-information")}
                  >
                    Complete Tax Information
                  </Button>
                </div>
              </div>

              <div className="border-t border-gray-800/60 pt-6">
                <Button 
                  onClick={() => navigate("/earnings")}
                  className="w-full beanx-button"
                >
                  <Wallet className="mr-2 h-4 w-4" />
                  View Earnings Dashboard
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 3. Security */}
        <TabsContent value="security" className="w-full max-w-3xl mx-auto">
          <Card className="beanx-card">
            <CardHeader>
              <CardTitle className="beanx-title">Security Settings</CardTitle>
              <CardDescription>Manage your account security and active sessions</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between p-4 bg-gray-800/60 rounded-lg border border-gray-700/60">
                <div className="flex items-center gap-2">
                  <Shield className="h-5 w-5 text-blue-400" />
                  <Label className="font-medium">Two-Factor Authentication</Label>
                </div>
                <Switch
                  checked={twoFactorEnabled}
                  onCheckedChange={setTwoFactorEnabled}
                />
              </div>
              <p className="text-sm text-gray-400">
                Two-factor authentication adds an extra layer of security to your account. When enabled, you'll need to provide a verification code in addition to your password when signing in.
              </p>

              <div className="border-t border-gray-800/60 pt-6">
                <h3 className="text-lg font-medium mb-4 text-blue-300">Recent Logins</h3>
                <div className="space-y-3">
                  {recentLogins.map((login, index) => (
                    <div key={index} className="p-3 bg-gray-800/60 rounded-lg flex justify-between items-center">
                      <div>
                        <p className="font-medium">{login.device}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <p className="text-sm text-gray-400">{login.location}</p>
                          <span className="text-xs bg-gray-700/80 px-2 py-0.5 rounded-full">{login.time}</span>
                        </div>
                      </div>
                      {login.current && (
                        <span className="text-xs bg-blue-500/20 text-blue-300 px-2 py-1 rounded-full">
                          Current
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t border-gray-800/60 pt-6">
                <Button 
                  variant="outline" 
                  className="w-full border-red-500/30 text-red-400 hover:bg-red-900/20"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Logout from All Devices
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 4. Profile & Branding */}
        <TabsContent value="profile" className="w-full max-w-3xl mx-auto">
          <Card className="beanx-card">
            <CardHeader>
              <CardTitle className="beanx-title">Profile & Branding</CardTitle>
              <CardDescription>Customize how you appear to viewers and brands</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Profile Picture */}
              <div className="flex flex-col items-center space-y-4">
                <Avatar className="h-32 w-32">
                  <AvatarImage src={profilePicture} />
                  <AvatarFallback className="bg-blue-900/30 text-blue-300 text-2xl">
                    {displayName?.charAt(0) || user?.username?.charAt(0) || "U"}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <Label 
                    htmlFor="picture-upload" 
                    className="cursor-pointer beanx-button px-4 py-2 inline-flex items-center"
                  >
                    <Upload className="mr-2 h-4 w-4" />
                    Upload Profile Picture
                  </Label>
                  <input
                    id="picture-upload"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleProfilePictureChange}
                  />
                </div>
              </div>

              <div className="border-t border-gray-800/60 pt-6">
                <h3 className="text-lg font-medium mb-4 text-blue-300">Creator Identity</h3>
                <div>
                  <Label htmlFor="creatorHandle">Creator Handle</Label>
                  <Input
                    id="creatorHandle"
                    value={creatorHandle}
                    onChange={(e) => setCreatorHandle(e.target.value)}
                    className="bg-gray-800/60 hover-glow mt-1"
                    placeholder="@yourhandle"
                  />
                  <p className="text-xs text-gray-400 mt-2">
                    Your unique creator handle used for tracking and branding purposes
                  </p>
                </div>
              </div>

              <div className="border-t border-gray-800/60 pt-6">
                <h3 className="text-lg font-medium mb-4 text-blue-300">Social Links</h3>
                <div className="space-y-4">
                  {/* TikTok Profile */}
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-black flex items-center justify-center">
                      <svg viewBox="0 0 24 24" className="w-6 h-6" fill="currentColor">
                        <path d="M19.321 5.562a5.122 5.122 0 01-.443-.258 6.228 6.228 0 01-1.138-.967 6.291 6.291 0 01-1.132-1.835c-.032-.08-.06-.159-.086-.239h.004v-.003A6.316 6.316 0 0116.2 0h-3.38v16.906c0 .167-.009.331-.026.493v.016a3.555 3.555 0 01-.573 1.623 3.607 3.607 0 01-1.97 1.446 3.628 3.628 0 01-2.09.124 3.6 3.6 0 01-1.89-1.147 3.55 3.55 0 01-.905-2.371 3.55 3.55 0 01.745-2.177 3.605 3.605 0 011.76-1.344 3.626 3.626 0 012.09-.124v-3.48a7.073 7.073 0 00-1.645.263 7.098 7.098 0 00-3.27 2.025 7.004 7.004 0 00-1.714 3.082A6.947 6.947 0 003.95 20.46a7.066 7.066 0 004.246 1.234c.535 0 1.067-.063 1.588-.19a7.09 7.09 0 003.244-1.653 6.998 6.998 0 002.076-3.116 7 7 0 00.28-1.947V9.05c.697.372 1.425.657 2.181.851a9.57 9.57 0 002.742.41V6.93a6.177 6.177 0 01-1.013-.088 6.213 6.213 0 01-1.695-.603 6.174 6.174 0 01-1.431-1.013l.152.336z" />
                      </svg>
                    </div>
                    <div className="flex-1">
                      <Label htmlFor="tiktokProfile">TikTok</Label>
                      <Input
                        id="tiktokProfile"
                        value={tiktokProfile}
                        onChange={(e) => setTiktokProfile(e.target.value)}
                        className="bg-gray-800/60 hover-glow mt-1"
                        placeholder="@username"
                      />
                    </div>
                  </div>
                  
                  {/* YouTube Profile */}
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-red-600 flex items-center justify-center">
                      <svg viewBox="0 0 24 24" className="w-6 h-6" fill="white">
                        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                      </svg>
                    </div>
                    <div className="flex-1">
                      <Label htmlFor="youtubeProfile">YouTube</Label>
                      <Input
                        id="youtubeProfile"
                        value={youtubeProfile}
                        onChange={(e) => setYoutubeProfile(e.target.value)}
                        className="bg-gray-800/60 hover-glow mt-1"
                        placeholder="channel-name or @handle"
                      />
                    </div>
                  </div>
                  
                  {/* Instagram Profile */}
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-purple-600 via-pink-600 to-orange-500 flex items-center justify-center">
                      <svg viewBox="0 0 24 24" className="w-6 h-6" fill="white">
                        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" />
                      </svg>
                    </div>
                    <div className="flex-1">
                      <Label htmlFor="instagramProfile">Instagram</Label>
                      <Input
                        id="instagramProfile"
                        value={instagramProfile}
                        onChange={(e) => setInstagramProfile(e.target.value)}
                        className="bg-gray-800/60 hover-glow mt-1"
                        placeholder="@username"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
            <CardFooter className="border-t border-gray-800/60 pt-6">
              <Button 
                onClick={handleSaveProfile}
                disabled={isLoading}
                className="ml-auto beanx-button"
              >
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Profile
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>

        {/* 5. Language & Preferences */}
        <TabsContent value="preferences" className="w-full max-w-3xl mx-auto">
          <Card className="beanx-card">
            <CardHeader>
              <CardTitle className="beanx-title">Language & Preferences</CardTitle>
              <CardDescription>Customize your experience and content creation defaults</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div>
                  <Label htmlFor="language" className="mb-2 block">Language</Label>
                  <select 
                    id="language"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full bg-gray-800/60 border border-gray-700/60 hover:border-blue-500/30 rounded-lg py-2 px-3 hover-glow transition-colors"
                  >
                    <option value="en">English</option>
                    <option value="fr">Français</option>
                    <option value="es">Español</option>
                    <option value="de">Deutsch</option>
                    <option value="it">Italiano</option>
                  </select>
                </div>
              </div>

              <div className="border-t border-gray-800/60 pt-6">
                <h3 className="text-lg font-medium mb-4 text-blue-300">Video Upload Defaults</h3>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="resolution" className="mb-2 block">Default Upload Resolution</Label>
                    <select 
                      id="resolution"
                      value={defaultResolution}
                      onChange={(e) => setDefaultResolution(e.target.value)}
                      className="w-full bg-gray-800/60 border border-gray-700/60 hover:border-blue-500/30 rounded-lg py-2 px-3 hover-glow transition-colors"
                    >
                      <option value="1080p">1080p (Full HD)</option>
                      <option value="720p">720p (HD)</option>
                      <option value="480p">480p (SD)</option>
                    </select>
                    <p className="text-xs text-gray-400 mt-2">
                      Higher quality requires more bandwidth and processing time
                    </p>
                  </div>
                  
                  <div className="flex items-center justify-between p-4 bg-gray-800/60 rounded-lg border border-gray-700/60">
                    <div>
                      <Label className="font-medium">Branded Overlay</Label>
                      <p className="text-sm text-gray-400">Show brand logo overlay on all your videos by default</p>
                    </div>
                    <Switch
                      checked={overlayEnabled}
                      onCheckedChange={setOverlayEnabled}
                    />
                  </div>
                </div>
              </div>
            </CardContent>
            <CardFooter className="border-t border-gray-800/60 pt-6">
              <Button 
                onClick={handleSaveProfile}
                disabled={isLoading}
                className="ml-auto beanx-button"
              >
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Preferences
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}