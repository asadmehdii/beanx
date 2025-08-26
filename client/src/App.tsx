import { Switch, Route, useLocation, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import NotFound from "@/pages/not-found";
import Layout from "@/components/Layout";
import Home from "@/pages/Home";
import Upload from "@/pages/Upload";
import Preview from "@/pages/Preview";
import Publish from "@/pages/Publish";
import Earnings from "@/pages/Earnings";
import ConnectAccounts from "@/pages/ConnectAccounts";
import Settings from "@/pages/Settings";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import AdminLogos from "@/pages/AdminLogos";
import AdminLogin from "@/pages/AdminLogin";
import AdminDashboard from "@/pages/AdminDashboard";
import CreatorValidation from "@/pages/admin/CreatorValidation";
import AdminUsers from "@/pages/admin/AdminUsers";
import AIPrompts from "@/pages/admin/AIPrompts";
import AdminSponsors from "@/pages/admin/Sponsors";
import AdminOverlays from "@/pages/admin/Overlays";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { AdminAuthProvider } from "@/hooks/use-admin-auth";
import { AdminProtectedRoute } from "@/lib/admin-protected-route";
import { ReactNode, useEffect } from "react";
import TestCashout from "@/components/TestCashout";
import { ThemeProvider } from "./lib/theme-provider";
import Affiliate from './pages/Affiliate';
import { VideosProvider } from "./context/VideosContext";
import { InstagramProvider } from "./context/InstagramContext";
import { TooltipProvider } from "./components/ui/tooltip";
import SponsorLogin from "@/pages/sponsor/Login";
import SponsorOverview from "@/pages/sponsor/Overview";
import SponsorVideos from "@/pages/sponsor/Videos";
import { SponsorAuthProvider, useSponsorAuth } from "@/hooks/use-sponsor-auth";
import PublicLanding from "@/pages/PublicLanding";
import PublicLayout from "@/components/PublicLayout";
import AdminFraud from "@/pages/admin/Fraud";
import AdminWithdrawals from "@/pages/admin/Withdrawals";


// Footer pages
import FAQ from './pages/footerPages/FAQ';
import AboutUs from './pages/static/AboutUs';
import PrivacyPolicy from './pages/footerPages/PrivacyPolicy';
import TermsOfService from './pages/footerPages/TermsOfService';


// Auth overlay component that shows a login message over protected content
function AuthOverlay({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  const [location, navigate] = useLocation();

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-950">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-brand-blue border-t-transparent"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="relative min-h-screen">
        {/* Render the blurred page content in the background */}
        <div className="filter blur-sm pointer-events-none opacity-30">
          {children}
        </div>
        
        {/* Auth overlay */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="max-w-2xl mx-auto p-6 rounded-lg border border-blue-500/20 bg-black/80 shadow-2xl z-50">
            <h2 className="text-2xl font-bold text-white mb-4">Login Required</h2>
            <p className="text-gray-300 mb-6">You need to be logged in to access this feature and view your personal data.</p>
            <button
              onClick={() => navigate(`/auth?redirectTo=${encodeURIComponent(location)}`)}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-md transition-colors"
            >
              Login to Continue
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

// Sponsor auth protection - redirects to login if not authenticated
function SponsorProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading, brand } = useSponsorAuth();
  const [, navigate] = useLocation();

  // Force redirect on client-side if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      navigate("/sponsor/login");
    }
  }, [isAuthenticated, isLoading, navigate]);

  // Immediate redirect if we know we're not authenticated
  if (!isLoading && !isAuthenticated) {
    // Double protection to ensure no rendering happens
    return null;
  }

  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-950">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-brand-blue border-t-transparent"></div>
      </div>
    );
  }

  return isAuthenticated && brand ? <>{children}</> : null;
}

// Public route that redirects to home if already authenticated
function PublicAuthRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  const [location, navigate] = useLocation();
  const params = new URLSearchParams(window.location.search);
  const redirectTo = params.get('redirectTo') || '/';

  useEffect(() => {
    if (!loading && isAuthenticated) {
      navigate(redirectTo);
    }
  }, [isAuthenticated, loading, navigate, redirectTo]);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-950">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-brand-blue border-t-transparent"></div>
      </div>
    );
  }

  return !isAuthenticated ? <>{children}</> : null;
}

// Route that only allows authenticated users, redirects to landing if not authenticated
function PrivateRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      navigate("/");
    }
  }, [isAuthenticated, loading, navigate]);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-950">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-brand-blue border-t-transparent"></div>
      </div>
    );
  }

  return isAuthenticated ? <>{children}</> : null;
}

// Route that only allows non-authenticated users, redirects to home if authenticated
function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!loading && isAuthenticated) {
      navigate("/home");
    }
  }, [isAuthenticated, loading, navigate]);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-950">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-brand-blue border-t-transparent"></div>
      </div>
    );
  }

  return !isAuthenticated ? <>{children}</> : null;
}

function Router() {
  return (
    <Switch>
      {/* Auth routes - these use their own layout */}
      <Route path="/auth" component={() => <PublicAuthRoute><Login /></PublicAuthRoute>} />
      <Route path="/login" component={() => <PublicAuthRoute><Login /></PublicAuthRoute>} />
      <Route path="/register" component={() => <PublicAuthRoute><Register /></PublicAuthRoute>} />

      {/* Public landing page - only visible when not authenticated */}
      <Route path="/" component={() => <PublicOnlyRoute><PublicLayout><PublicLanding /></PublicLayout></PublicOnlyRoute>} />
      
      {/* Dashboard home - only visible when authenticated */}
      <Route path="/home" component={() => <PrivateRoute><Layout><Home /></Layout></PrivateRoute>} />
      
      {/* Public pages - accessible to all users */}
      <Route path="/faq" component={FAQ} />
      <Route path="/about-us" component={AboutUs} />
      <Route path="/privacy-policy" component={PrivacyPolicy} />
      <Route path="/terms-of-service" component={TermsOfService} />
      
      {/* Protected routes - require authentication but visible to all */}
      <Route path="/upload" component={() => (
        <Layout>
          <Upload />
        </Layout>
      )} />
      <Route path="/preview" component={() => (
        <Layout>
          <AuthOverlay>
            <Preview />
          </AuthOverlay>
        </Layout>
      )} />
      <Route path="/publish" component={() => (
        <Layout>
          <AuthOverlay>
            <Publish />
          </AuthOverlay>
        </Layout>
      )} />
      <Route path="/earnings" component={() => (
        <Layout>
          <AuthOverlay>
            <Earnings />
          </AuthOverlay>
        </Layout>
      )} />
      <Route path="/connect-accounts" component={() => (
        <Layout>
          <AuthOverlay>
            <ConnectAccounts />
          </AuthOverlay>
        </Layout>
      )} />
      <Route path="/settings" component={() => (
        <Layout>
          <AuthOverlay>
            <Settings />
          </AuthOverlay>
        </Layout>
      )} />
      <Route path="/affiliate" component={() => (
        <Layout>
          <AuthOverlay>
            <Affiliate />
          </AuthOverlay>
        </Layout>
      )} />

      {/* Admin routes - these are protected by admin authentication */}
      <Route path="/admin/login" component={AdminLogin} />
      <Route path="/admin/dashboard" component={() => (
        <AdminProtectedRoute>
          <AdminDashboard />
        </AdminProtectedRoute>
      )} />
      <Route path="/admin/creators" component={() => (
        <AdminProtectedRoute>
          <CreatorValidation />
        </AdminProtectedRoute>
      )} />
      <Route path="/admin/users" component={() => (
        <AdminProtectedRoute>
          <AdminUsers />
        </AdminProtectedRoute>
      )} />
      <Route path="/admin/prompts" component={() => (
        <AdminProtectedRoute>
          <AIPrompts />
        </AdminProtectedRoute>
      )} />
      <Route path="/admin/sponsors" component={() => (
        <AdminProtectedRoute>
          <AdminSponsors />
        </AdminProtectedRoute>
      )} />
      <Route path="/admin/overlays" component={() => (
        <AdminProtectedRoute>
          <AdminOverlays />
        </AdminProtectedRoute>
      )} />
      <Route path="/admin/fraud" component={() => (
        <AdminProtectedRoute>
          <AdminFraud />
        </AdminProtectedRoute>
      )} />
      <Route path="/admin/withdrawals" component={() => (
        <AdminProtectedRoute>
          <AdminWithdrawals />
        </AdminProtectedRoute>
      )} />
      <Route path="/admin/logos" component={AdminLogos} />
      
      {/* Sponsor portal */}
      <Route path="/sponsor/login" component={() => (
        <SponsorAuthProvider>
          <SponsorLogin />
        </SponsorAuthProvider>
      )} />
      <Route path="/sponsor/overview" component={() => (
        <SponsorAuthProvider>
          <SponsorProtectedRoute>
            <SponsorOverview />
          </SponsorProtectedRoute>
        </SponsorAuthProvider>
      )} />
      <Route path="/sponsor/videos" component={() => (
        <SponsorAuthProvider>
          <SponsorProtectedRoute>
            <SponsorVideos />
          </SponsorProtectedRoute>
        </SponsorAuthProvider>
      )} />

      {/* 404 page - must be at the end */}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AdminAuthProvider>
          <ThemeProvider>
            <TooltipProvider>
              <VideosProvider>
                <InstagramProvider>
                  <Router />
                  <Toaster />
                </InstagramProvider>
              </VideosProvider>
            </TooltipProvider>
          </ThemeProvider>
        </AdminAuthProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;