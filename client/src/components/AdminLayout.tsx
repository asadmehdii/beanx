import React, { ReactNode, useState } from "react";
import { useLocation } from "wouter";
import { useAdminAuth } from "@/hooks/use-admin-auth";
import { Toaster } from "@/components/ui/toaster";
import {
  LogOut,
  Users,
  BarChart3,
  Settings,
  ShieldCheck,
  Building,
  FileText,
  AlertTriangle,
  CreditCard,
  History,
  ChevronLeft,
  ChevronRight,
  Menu,
  FileImage,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

interface AdminLayoutProps {
  children: ReactNode;
  title?: string;
}

export default function AdminLayout({ children, title = "Dashboard" }: AdminLayoutProps) {
  const { admin, logout } = useAdminAuth();
  const [, navigate] = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate("/admin/login");
  };

  const navItems = [
    {
      name: "Dashboard",
      path: "/admin",
      icon: <BarChart3 className="h-5 w-5" />,
    },
    {
      name: "Sponsors",
      path: "/admin/sponsors",
      icon: <Building className="h-5 w-5" />,
    },
    {
      name: "Overlays",
      path: "/admin/overlays",
      icon: <FileImage className="h-5 w-5" />,
    },
    {
      name: "Créateurs",
      path: "/admin/creators",
      icon: <Users className="h-5 w-5" />,
    },
    {
      name: "Prompts IA",
      path: "/admin/prompts",
      icon: <FileText className="h-5 w-5" />,
    },
    {
      name: "Paiements",
      path: "/admin/payments",
      icon: <CreditCard className="h-5 w-5" />,
    },
    {
      name: "Fraudes",
      path: "/admin/fraud",
      icon: <AlertTriangle className="h-5 w-5" />,
    },
    {
      name: "Retraits",
      path: "/admin/withdrawals",
      icon: <CreditCard className="h-5 w-5" />,
    },
    {
      name: "Utilisateurs",
      path: "/admin/users",
      icon: <Users className="h-5 w-5" />,
    },
    {
      name: "Historique",
      path: "/admin/history",
      icon: <History className="h-5 w-5" />,
    },
    {
      name: "Logos",
      path: "/admin/logos",
      icon: <ShieldCheck className="h-5 w-5" />,
    },
    {
      name: "Paramètres",
      path: "/admin/settings",
      icon: <Settings className="h-5 w-5" />,
    },
  ];

  const [location] = useLocation();

  return (
    <div className="flex h-screen bg-gray-900 text-gray-100">
      {/* Sidebar - desktop */}
      <div
        className={cn(
          "hidden md:flex flex-col bg-gray-800 border-r border-gray-700 transition-[opacity,transform,box-shadow] duration-300 will-change-[opacity,transform,box-shadow]",
          sidebarCollapsed ? "w-16" : "w-64"
        )}
      >
        {/* Logo */}
        <div className="flex items-center h-16 px-4 border-b border-gray-700">
          {!sidebarCollapsed && (
            <div className="flex items-center space-x-2">
              <img src="/beanxlogo.png" alt="BeanX" className="h-8 w-8" />
              <span className="font-bold text-xl">BeanX Admin</span>
            </div>
          )}
          {sidebarCollapsed && <img src="/beanxlogo.png" alt="BeanX" className="h-8 w-8 mx-auto" />}
          <Button
            variant="ghost"
            size="icon"
            className={cn("ml-auto", sidebarCollapsed && "mx-auto")}
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          >
            {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-4">
          <ul className="space-y-1 px-2">
            {navItems.map((item) => (
              <li key={item.path}>
                <Button
                  variant={location === item.path ? "secondary" : "ghost"}
                  className={cn(
                    "w-full justify-start",
                    sidebarCollapsed ? "justify-center px-2" : "px-3"
                  )}
                  onClick={() => navigate(item.path)}
                >
                  <span className="flex items-center">
                    {item.icon}
                    {!sidebarCollapsed && <span className="ml-3">{item.name}</span>}
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        </nav>

        {/* User profile */}
        <div className="p-4 border-t border-gray-700">
          <div className={cn("flex items-center", sidebarCollapsed && "justify-center")}>
            <div className="h-8 w-8 rounded-full bg-blue-600 flex items-center justify-center">
              {admin?.displayName?.[0] || admin?.username?.[0] || "A"}
            </div>
            {!sidebarCollapsed && (
              <div className="ml-3 overflow-hidden">
                <p className="text-sm font-medium truncate">{admin?.displayName || admin?.username}</p>
                <p className="text-xs text-gray-400 truncate">{admin?.role}</p>
              </div>
            )}
            {!sidebarCollapsed && (
              <Button
                variant="ghost"
                size="icon"
                className="ml-auto"
                onClick={handleLogout}
              >
                <LogOut className="h-4 w-4" />
              </Button>
            )}
          </div>
          {sidebarCollapsed && (
            <Button
              variant="ghost"
              size="icon"
              className="mt-2 mx-auto w-full flex justify-center"
              onClick={handleLogout}
            >
              <LogOut className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Mobile header */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-20 bg-gray-800 border-b border-gray-700 h-16 flex items-center px-4">
        <Button variant="ghost" size="icon" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
          <Menu className="h-6 w-6" />
        </Button>
        <div className="flex items-center ml-4">
          <img src="/beanxlogo.png" alt="BeanX" className="h-8 w-8" />
          <span className="font-bold text-xl ml-2">BeanX Admin</span>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-10 bg-gray-900/80">
          <div className="fixed inset-y-0 left-0 w-64 bg-gray-800 p-4">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center">
                <img src="/beanxlogo.png" alt="BeanX" className="h-8 w-8" />
                <span className="font-bold text-xl ml-2">BeanX Admin</span>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setMobileMenuOpen(false)}>
                <ChevronLeft className="h-5 w-5" />
              </Button>
            </div>
            <Separator className="my-4" />
            <nav>
              <ul className="space-y-2">
                {navItems.map((item) => (
                  <li key={item.path}>
                    <Button
                      variant={location === item.path ? "secondary" : "ghost"}
                      className="w-full justify-start"
                      onClick={() => {
                        navigate(item.path);
                        setMobileMenuOpen(false);
                      }}
                    >
                      {item.icon}
                      <span className="ml-3">{item.name}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            </nav>
            <Separator className="my-4" />
            <div className="flex items-center">
              <div className="h-8 w-8 rounded-full bg-blue-600 flex items-center justify-center">
                {admin?.displayName?.[0] || admin?.username?.[0] || "A"}
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium">{admin?.displayName || admin?.username}</p>
                <p className="text-xs text-gray-400">{admin?.role}</p>
              </div>
            </div>
            <Button
              variant="ghost"
              className="w-full justify-start mt-4"
              onClick={handleLogout}
            >
              <LogOut className="h-4 w-4 mr-3" />
              <span>Déconnexion</span>
            </Button>
          </div>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="hidden md:flex h-16 items-center px-6 bg-gray-800 border-b border-gray-700">
          <h1 className="text-2xl font-bold">{title}</h1>
        </header>

        {/* Main content area */}
        <main className="flex-1 overflow-auto p-6 pt-20 md:pt-6">
          {children}
        </main>
      </div>

      <Toaster />
    </div>
  );
} 