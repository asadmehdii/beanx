import { useEffect } from 'react';
import { useLocation } from 'wouter';

/**
 * Hook qui réinitialise la position de défilement à chaque changement de route,
 * mais uniquement si le défilement est nécessaire
 */
export function useScrollToTop() {
  const [location] = useLocation();
  
  useEffect(() => {
    // Réinitialiser la position de défilement uniquement si nous ne sommes pas en haut de la page
    // Cela évite les sauts inutiles lors de la navigation dans le header
    if (window.scrollY > 0) {
      // Utiliser un comportement smooth pour une meilleure expérience utilisateur
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    }
  }, [location]);
} 