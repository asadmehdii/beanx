import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useLocation } from "wouter";

interface SponsorMe {
  id: number;
  name: string;
  logoUrl?: string;
  defaultCpm?: number;
}

type SponsorAuthContextType = {
  brand: SponsorMe | null | undefined;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (code: string) => Promise<boolean>;
  logout: () => Promise<void>;
};

const SponsorAuthContext = createContext<SponsorAuthContextType | null>(null);

export function SponsorAuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [, navigate] = useLocation();

  const { data: brand, isLoading } = useQuery<SponsorMe | null>({
    queryKey: ["/api/sponsor/me"],
    queryFn: async () => {
      const res = await fetch("/api/sponsor/me", { credentials: "include" });
      if (res.status === 401) return null;
      if (!res.ok) throw new Error("Failed to fetch sponsor info");
      return res.json();
    },
  });

  // Redirect to Overview page when authenticated
  useEffect(() => {
    if (brand && window.location.pathname === "/sponsor/login") {
      navigate("/sponsor/overview");
    }
  }, [brand, navigate]);

  // Set isAuthenticated based on brand existence
  useEffect(() => {
    setIsAuthenticated(!!brand);
  }, [brand]);

  const login = async (code: string): Promise<boolean> => {
    try {
      const res = await apiRequest("POST", "/api/sponsor/auth/login", { code });
      if (!res.ok) throw new Error("Login failed");
      await queryClient.invalidateQueries({ queryKey: ["/api/sponsor/me"] });
      return true;
    } catch (e) {
      return false;
    }
  };

  const logout = async () => {
    try {
      // Prefer new endpoint that clears cookie explicitly
      await apiRequest("POST", "/api/sponsor/logout");
    } catch (e) {
      // Fallback to legacy route
      try { await apiRequest("POST", "/api/sponsor/auth/logout"); } catch {}
    }
    await queryClient.invalidateQueries({ queryKey: ["/api/sponsor/me"] });
    navigate("/sponsor/login");
  };

  return (
    <SponsorAuthContext.Provider value={{ brand, isAuthenticated, isLoading, login, logout }}>
      {children}
    </SponsorAuthContext.Provider>
  );
}

export function useSponsorAuth() {
  const ctx = useContext(SponsorAuthContext);
  if (!ctx) throw new Error("useSponsorAuth must be used within SponsorAuthProvider");
  return ctx;
} 