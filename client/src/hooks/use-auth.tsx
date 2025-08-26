import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useToast } from './use-toast';

interface User {
  id: number;
  username: string;
  email: string;
  displayName?: string;
  profilePicture?: string;
  socialData?: {
    tiktok?: string;
    youtube?: string;
    instagram?: string;
    creatorHandle?: string;
  };
  isApproved?: boolean;
  approvalStatus?: 'pending' | 'approved' | 'rejected';
  approvedCategory?: string;
  rejectionReason?: string;
}

interface UpdateUserData {
  displayName?: string;
  email?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<boolean>;
  register: (username: string, email: string, password: string, displayName?: string) => Promise<boolean>;
  logout: () => Promise<void>;
  updateUser: (userData: UpdateUserData) => Promise<boolean>;
  refreshUser: () => Promise<void>;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  // Check if the user is logged in on initial load
  useEffect(() => {
    const checkAuth = async () => {
      try {
        // Réduire les logs pour éviter de polluer le terminal
        // console.log('Checking authentication status...');
        const response = await fetch('/api/auth/me', {
          credentials: 'include' // Important for cookies/session
        });
        
        if (response.ok) {
          const data = await response.json();
          // console.log('Authentication status:', data);
          setUser(data.user);
        } else {
          // console.log('Not authenticated, status:', response.status);
          // Nettoyer l'utilisateur si pas authentifié
          setUser(null);
        }
      } catch (error) {
        console.error('Authentication check failed:', error);
        // Nettoyer l'utilisateur en cas d'erreur
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, []);

  // Function to refresh user data
  const refreshUser = async (): Promise<void> => {
    try {
      // Réduire les logs pour éviter de polluer le terminal
      // console.log('Refreshing user data...');
      const response = await fetch('/api/auth/me', {
        credentials: 'include'
      });
      
      if (response.ok) {
        const data = await response.json();
        // console.log('User data refreshed:', data);
        setUser(data.user);
      } else {
        console.log('Failed to refresh user data, status:', response.status);
      }
    } catch (error) {
      console.error('User refresh failed:', error);
    }
  };

  // Login function
  const login = async (username: string, password: string): Promise<boolean> => {
    try {
      setLoading(true);
      
      console.log('Attempting login for:', username);
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
        credentials: 'include' // Important pour les cookies/session
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        console.error('Login failed:', data.message);
        throw new Error(data.message || 'Login failed');
      }
      
      console.log('Login successful for:', username);
      
      // Vérifier que l'utilisateur est bien dans la réponse
      if (!data.user) {
        console.error('No user in login response:', data);
        throw new Error('Invalid response from server');
      }
      
      // Mettre à jour l'état utilisateur
      setUser(data.user);
      
      toast({
        title: 'Login successful',
        description: 'Welcome back!',
      });
      return true;
    } catch (error) {
      console.error('Login error:', error);
      toast({
        title: 'Login failed',
        description: 'An unexpected error occurred',
        variant: 'destructive',
      });
      return false;
    } finally {
      setLoading(false);
    }
  };

  // Register function
  const register = async (
    username: string,
    email: string,
    password: string,
    displayName?: string
  ): Promise<boolean> => {
    try {
      console.log('Attempting registration for:', username);
      
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username, email, password, displayName }),
        credentials: 'include', // Important for cookies/session
      });

      const data = await response.json();
      console.log('Registration response:', data);

      if (!response.ok) {
        toast({
          title: 'Registration failed',
          description: data.message || 'Could not create account',
          variant: 'destructive',
        });
        return false;
      }

      setUser(data.user);
      toast({
        title: 'Registration successful',
        description: 'Your account has been created',
      });
      return true;
    } catch (error) {
      console.error('Registration error:', error);
      toast({
        title: 'Registration failed',
        description: 'An unexpected error occurred',
        variant: 'destructive',
      });
      return false;
    }
  };

  // Logout function
  const logout = async (): Promise<void> => {
    try {
      setLoading(true);
      
      // Envoyer la requête de déconnexion
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include'
      });
      
      if (!response.ok) {
        console.error('Logout failed:', response.statusText);
      } else {
        console.log('Logout successful');
      }
      
      // Nettoyer l'état utilisateur
      setUser(null);
      
      // Ne pas forcer un rechargement de la page, la navigation sera gérée par le composant
    } catch (error) {
      console.error('Logout error:', error);
      // Toujours nettoyer l'état utilisateur, même en cas d'erreur
      setUser(null);
    } finally {
      setLoading(false);
    }
  };
  
  // Update user function
  const updateUser = async (userData: UpdateUserData): Promise<boolean> => {
    try {
      if (!user) {
        toast({
          title: 'Update failed',
          description: 'You must be logged in to update your profile',
          variant: 'destructive',
        });
        return false;
      }
      
      console.log('Updating user profile:', userData);
      
      const response = await fetch('/api/auth/update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(userData),
        credentials: 'include',
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        toast({
          title: 'Update failed',
          description: data.message || 'Could not update profile',
          variant: 'destructive',
        });
        return false;
      }
      
      // Update the local user state with the new data
      setUser(prev => prev ? { ...prev, ...userData } : null);
      
      return true;
    } catch (error) {
      console.error('Profile update error:', error);
      toast({
        title: 'Update failed',
        description: 'An unexpected error occurred',
        variant: 'destructive',
      });
      return false;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        updateUser,
        refreshUser,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}