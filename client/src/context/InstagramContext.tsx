import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiRequest } from '@/lib/utils';

// Types
export interface InstagramAccount {
  ig_user_id: string;
  page_id: string;
  page_name: string;
  page_access_token: string;
}

export interface AccountInfo {
  isBusinessOrCreator: boolean;
  accountType: string;
  username: string;
}

interface InstagramContextType {
  accounts: InstagramAccount[];
  isLoading: boolean;
  error: string | null;
  lastFetched: number | null;
  fetchAccounts: () => Promise<void>;
  accountInfo: Record<string, AccountInfo>;
  checkAccountType: (igUserId: string) => Promise<AccountInfo | null>;
  clearCache: () => void;
}

// Contexte
const InstagramContext = createContext<InstagramContextType | undefined>(undefined);

// Durée de validité du cache en millisecondes (15 minutes)
const CACHE_DURATION = 15 * 60 * 1000;

// Hook personnalisé pour utiliser le contexte
export const useInstagram = () => {
  const context = useContext(InstagramContext);
  if (!context) {
    throw new Error('useInstagram must be used within an InstagramProvider');
  }
  return context;
};

// Provider
export const InstagramProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [accounts, setAccounts] = useState<InstagramAccount[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFetched, setLastFetched] = useState<number | null>(null);
  const [accountInfo, setAccountInfo] = useState<Record<string, AccountInfo>>({});

  // Fonction pour récupérer les comptes Instagram
  const fetchAccounts = useCallback(async (force: boolean = false) => {
    // FONCTIONNALITÉ INSTAGRAM TEMPORAIREMENT DÉSACTIVÉE
    console.log('📱 Instagram API calls disabled - feature temporarily unavailable');
    setIsLoading(false);
    setError(null);
    setAccounts([]);
    return;

    // Code désactivé temporairement
    /*
    if (isLoading && !force) {
      console.log('📱 Instagram accounts fetch already in progress...');
      return;
    }

    // Cache intelligent: Ne pas refetch si récemment récupéré (moins de 5 minutes)
    if (!force && lastFetched && Date.now() - lastFetched < 300000) {
      console.log('📱 Using cached Instagram accounts...');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      console.log('📱 Fetching Instagram accounts...');
      
      // Ajouter un timeout pour éviter les blocages
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      const response = await apiRequest('/api/instagram/accounts', {
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (response.success && response.instagramAccounts) {
        console.log('✅ Instagram accounts fetched successfully:', response.instagramAccounts.length);
        setAccounts(response.instagramAccounts);
        setLastFetched(Date.now());
      } else {
        console.error('❌ Error fetching Instagram accounts:', response.message);
        setError(response.message || 'Erreur lors de la récupération des comptes Instagram');
      }
    } catch (err: any) {
      if (err.name === 'AbortError') {
        console.error('❌ Instagram accounts fetch timed out');
        setError('La requête a pris trop de temps. Veuillez réessayer.');
      } else {
        console.error('❌ Error fetching Instagram accounts:', err);
        setError('Erreur de connexion. Veuillez vérifier votre connexion Internet.');
      }
    } finally {
      setIsLoading(false);
    }
    */
  }, [accounts.length, isLoading, lastFetched]);

  // Fonction pour vérifier le type de compte Instagram
  const checkAccountType = useCallback(async (igUserId: string): Promise<AccountInfo | null> => {
    // FONCTIONNALITÉ INSTAGRAM TEMPORAIREMENT DÉSACTIVÉE
    console.log('📱 Instagram account type check disabled - feature temporarily unavailable');
    return null;

    // Code désactivé temporairement
    /*
    // Vérifier si l'information est déjà en cache
    if (accountInfo[igUserId]) {
      console.log(`🔄 Using cached account info for ${igUserId}`);
      return accountInfo[igUserId];
    }

    try {
      console.log(`📱 Checking account type for ${igUserId}...`);
      const response = await apiRequest(`/api/instagram/check-account/${igUserId}`);

      if (response.success) {
        const info: AccountInfo = {
          isBusinessOrCreator: response.isBusinessOrCreator,
          accountType: response.accountType,
          username: response.username
        };

        // Mettre à jour le cache
        setAccountInfo(prev => ({
          ...prev,
          [igUserId]: info
        }));

        return info;
      } else {
        console.error('❌ Error checking account type:', response.message);
        return null;
      }
    } catch (err) {
      console.error('❌ Error checking account type:', err);
      return null;
    }
    */
  }, [accountInfo]);

  // Fonction pour effacer le cache
  const clearCache = useCallback(() => {
    setAccounts([]);
    setLastFetched(null);
    setAccountInfo({});
    console.log('🧹 Instagram cache cleared');
  }, []);

  // Valeur du contexte
  const value = {
    accounts,
    isLoading,
    error,
    lastFetched,
    fetchAccounts: (force: boolean = false) => fetchAccounts(force),
    accountInfo,
    checkAccountType,
    clearCache
  };

  return (
    <InstagramContext.Provider value={value}>
      {children}
    </InstagramContext.Provider>
  );
}; 