import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';

export interface Brand {
  id: number;
  name: string;
  logoUrl?: string;
  payoutPerMillion?: number; // USD per million for UI
  bonus?: string;
  tag?: string;
  active?: boolean;
  criteriaLine1?: string;
  criteriaLine2?: string;
  criteriaLine3?: string;
  // Optional fields that may arrive from API
  cpmThousandCents?: number;
}

export function useBrands(activeOnly: boolean = true) {
  const { data, isLoading, error, refetch } = useQuery<Brand[]>({
    queryKey: ['/api/brands', activeOnly],
    queryFn: async () => {
      const response = await apiRequest('GET', `/api/brands?activeOnly=${activeOnly ? '1' : '0'}`);
      const data = await response.json();
      // Normalize payoutPerMillion to USD (not cents) for the UI
      const normalized = (data || []).map((b: any) => {
        const usdPerMillion = (b.cpmThousandCents !== undefined && b.cpmThousandCents !== null)
          ? Number(b.cpmThousandCents) * 10
          : Math.round(Number(b.payoutPerMillion || 0) / 100);
        return { ...b, payoutPerMillion: usdPerMillion } as Brand;
      });
      return normalized;
    },
  });

  return {
    brands: data || [],
    isLoading,
    error,
    refetch
  };
}

// Hook pour invalider le cache des marques
export function useInvalidateBrands() {
  const queryClient = useQueryClient();
  
  return () => {
    queryClient.invalidateQueries({ queryKey: ["/api/brands"] });
  };
}

// Hook pour forcer un refetch des marques
export function useRefetchBrands() {
  const queryClient = useQueryClient();
  
  return () => {
    queryClient.refetchQueries({ queryKey: ["/api/brands"] });
  };
} 