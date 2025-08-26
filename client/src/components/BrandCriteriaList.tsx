import React from 'react';
import { CheckCircle2 } from 'lucide-react';

// Exemple de données pour les critères d'éligibilité
const brandCriteriaMap: Record<string, string[]> = {
  'Stake': ['gambling content', 'casino games', 'sports betting', 'gameplay footage'],
  'Rainbet': ['sports content', 'betting tips', 'gameplay footage', 'casino reviews'],
  'Bettilt': ['casino games', 'slots', 'poker content', 'betting tips'],
  'BC.Game': ['crypto content', 'NFT discussion', 'blockchain games', 'crypto gambling'],
  'L\'Oréal': ['makeup tutorials', 'beauty tips', 'skincare routines', 'hair styling', 'product reviews']
};

interface BrandCriteriaListProps {
  brandName: string;
  condensed?: boolean; // Version condensée pour les marques non sélectionnées
}

export default function BrandCriteriaList({ brandName, condensed = false }: BrandCriteriaListProps) {
  // Récupérer les critères pour cette marque ou utiliser un tableau vide si aucun critère n'est trouvé
  const criteria = brandCriteriaMap[brandName] || [];

  if (criteria.length === 0) return null;

  // Version condensée pour les marques non sélectionnées
  if (condensed) {
    return (
      <div className="mt-2">
        <h4 className="text-xs font-medium text-gray-400 mb-1">Must include:</h4>
        <p className="text-xs text-gray-500">
          {criteria.slice(0, 3).join(', ')}
          {criteria.length > 3 && '...'}
        </p>
      </div>
    );
  }

  // Version complète avec liste à puces
  return (
    <div className="mt-3 pt-3 border-t border-gray-700">
      <h4 className="text-sm font-medium text-gray-200 mb-2">Your video must include:</h4>
      <ul className="space-y-1.5">
        {criteria.map((item, index) => (
          <li key={index} className="flex items-start text-xs text-gray-300">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 mr-2 flex-shrink-0 mt-0.5" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
} 