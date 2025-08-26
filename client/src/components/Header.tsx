import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LogOut, Settings, ShieldCheck, Menu, X, TrendingUp, Upload, Monitor, Link, Info, HelpCircle, AlertCircle, CheckCircle, Lock, RefreshCw } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useState, useEffect, useCallback } from "react";
import React from "react";
import BeanXLogo from "./BeanXLogo";
import { Badge } from "./ui/badge";
import { canAccessUpload } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./ui/tooltip";

export default function Header() {
  const [location, navigate] = useLocation();
  const { user, logout, isAuthenticated, refreshUser } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  
  // Vérifier si l'utilisateur peut accéder à la page Upload
  const userCanUpload = canAccessUpload(user);
  
  // Référence pour mesurer la hauteur du header
  const headerRef = React.useRef<HTMLElement>(null);
  
  // Refresh user data when component mounts
  useEffect(() => {
    // Appeler refreshUser seulement une fois au montage du composant
    const fetchData = async () => {
      await refreshUser();
    };
    fetchData();
    // Ne pas inclure refreshUser dans les dépendances pour éviter une boucle infinie
  }, []);
  
  // Mesurer la hauteur du header au chargement et au redimensionnement
  useEffect(() => {
    if (headerRef.current) {
      setHeaderHeight(headerRef.current.offsetHeight);
    }
    
    const handleResize = () => {
      if (headerRef.current) {
        setHeaderHeight(headerRef.current.offsetHeight);
      }
    };
    
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Handle refreshing user data
  const handleRefreshUserData = async () => {
    setRefreshing(true);
    await refreshUser();
    setTimeout(() => setRefreshing(false), 1000); // Visual feedback
  };

  const toggleMobileMenu = useCallback(() => {
    setMobileMenuOpen(prevState => !prevState);
  }, []);

  // Fonction de navigation memoizée pour éviter les re-rendus inutiles
  const handleNavigation = useCallback((to: string) => {
    if (location !== to) {
      navigate(to);
    }
  }, [location, navigate]);

  // Fonction de déconnexion memoizée
  const handleLogout = useCallback(async () => {
    await logout();
    navigate("/login");
  }, [logout, navigate]);

  // Obtenir l'icône et la couleur du statut de validation
  const getValidationStatusInfo = () => {
    if (!user) return { icon: null, color: '', text: '' };
    
    switch (user.approvalStatus) {
      case 'approved':
        return { 
          icon: <CheckCircle className="h-4 w-4 mr-2" />, 
          color: 'text-green-500', 
          text: 'Account Validated' 
        };
      case 'rejected':
        return { 
          icon: <AlertCircle className="h-4 w-4 mr-2" />, 
          color: 'text-red-500', 
          text: 'Validation Rejected' 
        };
      case 'pending':
      default:
        return { 
          icon: <Info className="h-4 w-4 mr-2" />, 
          color: 'text-amber-500', 
          text: 'Pending Validation' 
        };
    }
  };

  const validationStatus = getValidationStatusInfo();

  return (
    <header 
      ref={headerRef}
      className="bg-gray-900/95 backdrop-blur-md border-b border-slate-800 shadow-lg fixed top-0 left-0 right-0 z-50 w-full h-[64px] flex items-center"
      style={{ 
        background: 'linear-gradient(180deg, rgba(13,13,15,0.97) 0%, rgba(16,16,22,0.95) 100%)',
        boxShadow: "0 4px 20px rgba(0, 0, 0, 0.3), 0 0 15px rgba(0, 208, 255, 0.05) inset" 
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex justify-between items-center">
        <div className="flex items-center">
          {/* Logo Area */}
          <div className="flex-shrink-0 flex items-center cursor-pointer" onClick={() => handleNavigation("/")}>
            <BeanXLogo 
              height={50}
              className="hover:opacity-80 transition-opacity"
            />
          </div>

          {/* Desktop Navigation - all links visible regardless of auth status */}
          <nav className="hidden md:ml-10 md:flex space-x-6">
            <NavLink to="/" currentPath={location} icon={<Monitor className="h-4 w-4 mr-1" />} onNavigate={handleNavigation}>
              Home
            </NavLink>

            {/* Upload link with conditional tooltip */}
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className={!userCanUpload ? "cursor-not-allowed" : ""}>
                    <NavLink 
                      to="/upload" 
                      currentPath={location} 
                      icon={<Upload className="h-4 w-4 mr-1" />} 
                      onNavigate={handleNavigation}
                      disabled={!userCanUpload}
                      className={!userCanUpload ? "opacity-50" : ""}
                    >
              Upload
                      {!userCanUpload && <Lock className="h-3 w-3 ml-1 text-amber-500" />}
            </NavLink>
                  </div>
                </TooltipTrigger>
                {!userCanUpload && (
                  <TooltipContent className="bg-gray-900 border border-amber-500/30 text-amber-200">
                    <p>Your account is pending validation</p>
                  </TooltipContent>
                )}
              </Tooltip>
            </TooltipProvider>

            <NavLink to="/earnings" currentPath={location} icon={<TrendingUp className="h-4 w-4 mr-1" />} onNavigate={handleNavigation}>
              Earnings
            </NavLink>
            <NavLink to="/connect-accounts" currentPath={location} icon={<Link className="h-4 w-4 mr-1" />} onNavigate={handleNavigation}>
              Connect
            </NavLink>
            <NavLink to="/settings" currentPath={location} icon={<Settings className="h-4 w-4 mr-1" />} onNavigate={handleNavigation}>
              Settings
            </NavLink>
          </nav>
        </div>

        {/* User Profile */}
        <div className="flex items-center space-x-4">
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <div className="h-10 w-10 rounded-full bg-gradient-brand flex items-center justify-center text-white cursor-pointer hover:shadow-lg transition">
                  <span className="text-sm font-medium">
                    {user.displayName
                      ? `${user.displayName.charAt(0)}${user.displayName.split(' ')[1]?.charAt(0) || ''}`
                      : user.username.substring(0, 2).toUpperCase()}
                  </span>
                </div>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>My Account</DropdownMenuLabel>
                
                {/* Statut de validation du compte */}
                {user && (
                  <div className={`px-2 py-1.5 text-sm flex items-center ${validationStatus.color}`}>
                    {validationStatus.icon}
                    <span>{validationStatus.text}</span>
                  </div>
                )}
                
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => handleNavigation("/affiliate")}>
                  <Link className="mr-2 h-4 w-4" />
                  <span>Affiliate</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleNavigation("/settings")}>
                  <Settings className="mr-2 h-4 w-4" />
                  <span>Settings</span>
                </DropdownMenuItem>
                
                <DropdownMenuItem onClick={handleRefreshUserData} disabled={refreshing}>
                  <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
                  <span>Refresh Status</span>
                </DropdownMenuItem>

                <DropdownMenuSeparator />
                <DropdownMenuLabel>Admin</DropdownMenuLabel>
                <DropdownMenuItem onClick={() => handleNavigation("/admin/logos")}>
                  <ShieldCheck className="mr-2 h-4 w-4" />
                  <span>Manage Brand Logos</span>
                </DropdownMenuItem>

                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout}>
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Logout</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button 
              className="bg-gradient-brand text-white px-4 py-2 rounded-lg hover:shadow-lg transition glow-effect"
              onClick={() => handleNavigation(`/auth?redirectTo=${encodeURIComponent(location)}`)}
            >
              Login
            </Button>
          )}

          {/* Mobile menu button */}
          <button
            type="button"
            className="md:hidden inline-flex items-center justify-center p-2 rounded-md text-gray-400 hover:text-white focus:outline-none"
            onClick={toggleMobileMenu}
          >
            <span className="sr-only">Open main menu</span>
            {mobileMenuOpen ? (
              <X className="block h-6 w-6" aria-hidden="true" />
            ) : (
              <Menu className="block h-6 w-6" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile menu, show/hide based on menu state */}
      {mobileMenuOpen && (
        <div className="md:hidden absolute top-[64px] left-0 right-0 z-40">
          <div className="px-2 pt-2 pb-3 space-y-1 bg-gray-900 border-t border-gray-800">
            <MobileNavLink to="/" currentPath={location} icon={<Monitor className="h-4 w-4 mr-2" />} onClick={() => { handleNavigation("/"); setMobileMenuOpen(false); }}>
              Home
            </MobileNavLink>
            
            {/* Upload mobile link with conditional disabled state */}
            <MobileNavLink 
              to="/upload" 
              currentPath={location} 
              icon={<Upload className="h-4 w-4 mr-2" />} 
              onClick={() => { 
                if (userCanUpload) {
                  handleNavigation("/upload"); 
                  setMobileMenuOpen(false);
                }
              }}
              disabled={!userCanUpload}
            >
              Upload
              {!userCanUpload && (
                <span className="ml-2 text-xs text-amber-500 flex items-center">
                  <Lock className="h-3 w-3 mr-1" />
                  Pending Validation
                </span>
              )}
            </MobileNavLink>
            
            <MobileNavLink to="/earnings" currentPath={location} icon={<TrendingUp className="h-4 w-4 mr-2" />} onClick={() => { handleNavigation("/earnings"); setMobileMenuOpen(false); }}>
              Earnings
            </MobileNavLink>
            <MobileNavLink to="/connect-accounts" currentPath={location} icon={<Link className="h-4 w-4 mr-2" />} onClick={() => { handleNavigation("/connect-accounts"); setMobileMenuOpen(false); }}>
              Connect Accounts
            </MobileNavLink>
            <MobileNavLink to="/settings" currentPath={location} icon={<Settings className="h-4 w-4 mr-2" />} onClick={() => { handleNavigation("/settings"); setMobileMenuOpen(false); }}>
              Settings
            </MobileNavLink>
          </div>
        </div>
      )}
    </header>
  );
}

// Desktop navigation link component
interface NavLinkProps {
  to: string;
  currentPath: string;
  children: React.ReactNode;
  icon?: React.ReactNode;
  onNavigate: (to: string) => void;
  disabled?: boolean;
  className?: string;
}

function NavLink({ to, currentPath, children, icon, onNavigate, disabled = false, className = '' }: NavLinkProps) {
  // Utiliser un gestionnaire de clic memoizé pour éviter les re-rendus
  const handleClick = React.useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    if (!disabled) {
    onNavigate(to);
    }
  }, [to, onNavigate, disabled]);

  return (
    <button 
      onClick={handleClick}
      className={`${
        currentPath === to 
          ? "text-white border-b-2 border-brand-blue" 
          : "text-gray-400 hover:text-white"
      } flex items-center px-3 py-2 text-sm font-medium transition-colors duration-200 ${disabled ? 'opacity-60 cursor-not-allowed' : ''} ${className}`}
      disabled={disabled}
    >
      {icon}
      {children}
    </button>
  );
}

// Mobile navigation link component
interface MobileNavLinkProps {
  to: string;
  currentPath: string;
  children: React.ReactNode;
  icon?: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}

function MobileNavLink({ to, currentPath, children, icon, onClick, disabled = false }: MobileNavLinkProps) {
  // Utiliser un gestionnaire de clic memoizé pour éviter les re-rendus
  const handleClick = React.useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    if (!disabled) {
    onClick();
    }
  }, [onClick, disabled]);

  return (
    <button 
      onClick={handleClick}
      className={`${
        currentPath === to 
          ? "bg-gray-800 text-white" 
          : "text-gray-300 hover:bg-gray-700 hover:text-white"
      } flex items-center px-3 py-3 rounded-md text-base font-medium w-full text-left ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
      disabled={disabled}
    >
      {icon}
      {children}
    </button>
  );
}