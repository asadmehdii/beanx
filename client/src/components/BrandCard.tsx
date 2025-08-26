import { CheckCircle2 } from 'lucide-react';
import { Brand } from "@/lib/types";
import { Card } from "@/components/ui/card";
import React, { useState, useEffect } from "react";
import { cn } from "@/lib/utils";

interface BrandCardProps {
  brand: Brand;
  isSelected: boolean;
  onSelect: () => void;
}

function BrandCardComponent({ brand, isSelected, onSelect }: BrandCardProps) {
  const [imageError, setImageError] = useState(false);
  const [logoUrl, setLogoUrl] = useState<string>(brand.logoUrl);
  
  // Essayer différents chemins pour le logo
  useEffect(() => {
    // Vérifier si logoUrl existe et n'est pas null/undefined/'null'
    if (brand.logoUrl && brand.logoUrl !== 'null' && brand.logoUrl.startsWith('http')) {
      setLogoUrl(brand.logoUrl);
      return;
    }
    
    // Si pas de logoUrl ou si c'est 'null', utiliser un placeholder
    if (!brand.logoUrl || brand.logoUrl === 'null') {
      setLogoUrl('/brand-placeholder.svg');
      return;
    }
    
    // Ajouter un timestamp pour éviter le cache du navigateur
    const timestamp = Date.now();
    
    // Essayer avec le format standardisé pour les logos uploadés
    const brandNameSlug = brand.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '')
      .replace(/-+/g, '')
      .trim();
    
    // Essayer d'abord le chemin standardisé
    const standardizedPath = `/uploads/logos/${brandNameSlug}logo.png?t=${timestamp}`;
    
    // Créer une image temporaire pour vérifier si le logo existe
    const img = new Image();
    img.onload = () => {
      setLogoUrl(standardizedPath);
    };
    img.onerror = () => {
      // Si le logo standardisé n'existe pas, utiliser l'URL originale avec timestamp
      const cachedUrl = brand.logoUrl.includes('?') 
        ? `${brand.logoUrl}&t=${timestamp}` 
        : `${brand.logoUrl}?t=${timestamp}`;
      setLogoUrl(cachedUrl);
    };
    img.src = standardizedPath;
  }, [brand.logoUrl, brand.name]);
  
  const handleImageError = () => {
    setImageError(true);
  };
  
  return (
    <Card
      className={cn(
        "no-glow p-4 cursor-pointer rounded-2xl border bg-gray-900/50 transition-colors duration-150 ease-out shadow-none ring-0 hover:border-cyan-300",
        // Selected state: stronger border, no shadows
        isSelected
          ? "border-[#00CFFF]"
          : "border-gray-700"
      )}
      onClick={onSelect}
      style={{ willChange: 'border-color' }}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          {!imageError ? (
            <div className="flex items-center justify-center bg-white rounded-full p-1" style={{ width: '32px', height: '32px' }}>
              <img 
                src={logoUrl} 
                className="max-h-6 max-w-6 object-contain"
                alt={brand.name} 
                onError={handleImageError}
              />
            </div>
          ) : (
            <div className="h-8 w-8 bg-gray-800 rounded-full flex items-center justify-center text-sm font-medium text-gray-400">
              {brand.name.charAt(0)}
            </div>
          )}
          <h3 className={cn("font-medium", isSelected ? 'text-blue-400' : 'text-white')}>{brand.name}</h3>
        </div>
        {brand.tag && brand.tag.trim() !== '' && (
          <span className={cn(
            "text-xs px-2 py-1 rounded-full text-[10px] uppercase tracking-wide",
            brand.tag === 'Top Payout' || brand.tag === 'Popular'
              ? 'bg-amber-400 text-gray-900 font-semibold' 
              : 'bg-blue-600 text-white'
          )}>
            {brand.tag}
          </span>
        )}
      </div>
      
      <div className={cn("text-sm", isSelected ? 'text-gray-300' : 'text-gray-400')}>
        <p className="mb-2">${brand.payoutPerMillion} per million views</p>
      </div>
    </Card>
  );
} 

export default React.memo(BrandCardComponent); 