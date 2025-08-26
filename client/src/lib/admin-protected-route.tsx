import { ReactNode, useEffect } from "react";
import { useLocation } from "wouter";
import { useAdminAuth } from "@/hooks/use-admin-auth";

interface ProtectedRouteProps {
  children: ReactNode;
  requiredRole?: "admin" | "owner" | "support";
}

export const AdminProtectedRoute = ({ 
  children, 
  requiredRole 
}: ProtectedRouteProps) => {
  const { admin, isLoading, isAuthenticated } = useAdminAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    // Wait for loading to complete before redirecting
    if (!isLoading) {
      // If not authenticated, redirect to admin login
      if (!isAuthenticated) {
        navigate("/admin/login");
        return;
      }

      // If role check is required and user doesn't have the required role
      if (requiredRole && admin?.role !== requiredRole) {
        // Redirect to admin dashboard with insufficient permissions
        navigate("/admin?error=insufficient_permissions");
        return;
      }
    }
  }, [admin, isLoading, isAuthenticated, navigate, requiredRole]);

  // Show loading state while checking authentication
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-900">
        <div className="flex flex-col items-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
          <p className="mt-4 text-gray-400">Vérification de l'authentification...</p>
        </div>
      </div>
    );
  }

  // If authenticated and has required role (or no role required), render children
  return isAuthenticated ? <>{children}</> : null;
};