import { Brand } from "@/lib/types";
import BrandCriteriaList from "./BrandCriteriaList";
import { useState, useEffect } from "react";

interface BrandOptionProps {
  brand: Brand;
  isSelected: boolean;
  onSelect: () => void;
}

export default function BrandOption({ brand, isSelected, onSelect }: BrandOptionProps) {
  const [imageError, setImageError] = useState(false);
  const [logoUrl, setLogoUrl] = useState<string>(brand.logoUrl);
  
  // Essayer différents chemins pour le logo
  useEffect(() => {
    // Vérifier si c'est une URL externe
    if (brand.logoUrl.startsWith('http')) {
      setLogoUrl(brand.logoUrl);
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
    <div 
      className={`p-4 border rounded-2xl transition-[opacity,transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-lg cursor-pointer glow-hover ${
        isSelected 
          ? 'border-blue-500 bg-blue-900/20 shadow-blue-500/20' 
          : 'border-gray-700 bg-gray-800/50 hover:border-gray-600'
      }`}
      onClick={onSelect}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center">
          {!imageError ? (
            <div className="w-8 h-8 flex items-center justify-center mr-3 bg-black/30 p-1 rounded overflow-hidden">
              <img src={logoUrl} className="max-h-6 max-w-full" alt={brand.name} onError={handleImageError} />
            </div>
          ) : (
            <div className="w-8 h-8 flex items-center justify-center mr-3 bg-gray-800 rounded p-1">
              <span className="text-xs font-medium text-gray-400">{brand.name.charAt(0)}</span>
            </div>
          )}
          <h3 className={`font-medium ${isSelected ? 'text-blue-400' : 'text-white'}`}>{brand.name}</h3>
        </div>
        {brand.tag && (
          <span className={`text-xs ${
            brand.tag === 'Top Payout' 
              ? 'bg-amber-400 text-gray-900 font-semibold' 
              : 'bg-blue-600 text-white'
          } px-2 py-1 rounded-full text-[10px] uppercase tracking-wide`}>
            {brand.tag}
          </span>
        )}
      </div>
      <div className={`text-sm ${isSelected ? 'text-gray-300' : 'text-gray-400'}`}>
        <p className="mb-1">${brand.payoutPerMillion} per million views</p>
        {brand.bonus && (
          <p className="text-xs text-emerald-400 font-medium">{brand.bonus}</p>
        )}
      </div>
      
      {/* Afficher les critères d'éligibilité selon que la marque est sélectionnée ou non */}
      <BrandCriteriaList brandName={brand.name} condensed={!isSelected} />
    </div>
  );
}
