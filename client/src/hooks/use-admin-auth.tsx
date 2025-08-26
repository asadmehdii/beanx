import { createContext, ReactNode, useContext, useState, useEffect } from "react";
import {
  useQuery,
  useMutation,
  UseMutationResult,
  useQueryClient,
} from "@tanstack/react-query";
import { AdminUser } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type AdminAuthContextType = {
  admin: AdminUser | null;
  isLoading: boolean;
  error: Error | null;
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
};

type LoginCredentials = {
  username: string;
  password: string;
};

export const AdminAuthContext = createContext<AdminAuthContextType | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);

  // Query to get the current admin
  const {
    data: admin,
    error,
    isLoading,
    isSuccess,
  } = useQuery<AdminUser | null, Error>({
    queryKey: ["/api/admin/me"],
    queryFn: async () => {
      try {
        const response = await fetch("/api/admin/me", {
          credentials: "include",
        });
        
        if (response.status === 401) {
          return null;
        }
        
        if (!response.ok) {
          throw new Error("Failed to fetch admin data");
        }
        
        return await response.json();
      } catch (error) {
        console.error("Error fetching admin data:", error);
        return null;
      }
    },
  });

  // Update authentication state when admin data changes
  useEffect(() => {
    console.log("Admin data updated:", admin);
    setIsAuthenticated(!!admin);
  }, [admin]);

  // Login function
  const login = async (username: string, password: string): Promise<boolean> => {
    try {
      console.log("Attempting login for admin:", username);
      const response = await apiRequest("POST", "/api/admin/login", {
        username,
        password,
      });
      
      const adminData = await response.json();
      console.log("Login success, admin data:", adminData);
      
      // Invalidate the query first to force a refetch
      await queryClient.invalidateQueries({ queryKey: ["/api/admin/me"] });
      
      // Set the data
      queryClient.setQueryData(["/api/admin/me"], adminData);
      setIsAuthenticated(true);
      
      return true;
    } catch (error) {
      console.error("Login error:", error);
      toast({
        title: "Login failed",
        description: (error as Error).message || "Invalid credentials",
        variant: "destructive",
      });
      return false;
    }
  };

  // Logout function
  const logout = async (): Promise<void> => {
    try {
      await apiRequest("POST", "/api/admin/logout");
      queryClient.setQueryData(["/api/admin/me"], null);
      setIsAuthenticated(false);
      
      toast({
        title: "Logged out",
        description: "You have been successfully logged out",
      });
    } catch (error) {
      console.error("Logout error:", error);
      toast({
        title: "Logout failed",
        description: (error as Error).message,
        variant: "destructive",
      });
    }
  };

  return (
    <AdminAuthContext.Provider
      value={{
        admin: admin || null,
        isLoading,
        error,
        isAuthenticated,
        login,
        logout,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const context = useContext(AdminAuthContext);
  if (!context) {
    throw new Error("useAdminAuth must be used within an AdminAuthProvider");
  }
  return context;
}