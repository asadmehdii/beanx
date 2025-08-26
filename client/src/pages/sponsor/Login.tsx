import React, { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSponsorAuth } from "@/hooks/use-sponsor-auth";

export default function SponsorLogin() {
  const { login, isAuthenticated, isLoading } = useSponsorAuth();
  const [, navigate] = useLocation();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Redirect if already authenticated
  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      navigate("/sponsor/overview");
    }
  }, [isAuthenticated, isLoading, navigate]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    
    try {
      const ok = await login(code.trim());
      if (ok) {
        // Navigation will happen via the useEffect in useSponsorAuth
      } else {
        setError("Invalid or expired code");
      }
    } catch (err) {
      setError("Error during login. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // If already authenticated, don't render the form
  if (isAuthenticated) {
    return null; // Will be redirected by the useEffect
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <form onSubmit={onSubmit} className="w-full max-w-md p-6 rounded-2xl border border-gray-800 bg-gray-900/70">
        <h1 className="text-xl font-semibold mb-4">Brand Portal Login</h1>
        <label className="block text-sm mb-2">Access code</label>
        <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Enter your code" className="mb-4" />
        {error && <div className="text-red-400 text-sm mb-2">{error}</div>}
        <Button type="submit" disabled={loading || !code} className="w-full">
          {loading ? "Signing in..." : "Sign in"}
        </Button>
      </form>
    </div>
  );
} 