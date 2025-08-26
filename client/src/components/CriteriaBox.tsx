import React, { useState, useEffect } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { getCriteriaList, getSponsorName } from '@/lib/uploadHelpers';
import { type Brand } from "@/lib/types";
import { Skeleton } from '@/components/ui/skeleton';

interface CriteriaBoxProps {
  selectedBrand: Brand | null;
}

export default function CriteriaBox({ selectedBrand }: CriteriaBoxProps) {
  const [criteria, setCriteria] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  
  useEffect(() => {
    async function loadCriteria() {
      if (!selectedBrand) return;
      
      setLoading(true);
      try {
        const criteriaList = await getCriteriaList(selectedBrand.id);
        setCriteria(criteriaList);
      } catch (error) {
        console.error('Erreur lors du chargement des critères:', error);
        // Utiliser des critères par défaut en cas d'erreur
        setCriteria([
          "La vidéo doit être en rapport avec la thématique du sponsor.",
          "Le contenu doit être original et de haute qualité.",
          "Respecter les droits d'auteur et propriété intellectuelle."
        ]);
      } finally {
        setLoading(false);
      }
    }
    
    loadCriteria();
  }, [selectedBrand]);

  if (!selectedBrand) return null;
  
  const isLoreal = selectedBrand.id === 5;
  const isThemedChallenge = selectedBrand.id >= 100 && selectedBrand.id <= 102;
  const disableGlow = isLoreal || isThemedChallenge;
  
  return (
    <div className="border border-gray-700 rounded-xl p-4 mb-6 bg-gray-800/80 backdrop-blur-sm overflow-hidden" 
         style={{ 
           boxShadow: disableGlow ? "none" : "0 0 12px rgba(0, 246, 255, 0.15)",
           position: "relative"
         }}>
      <div className="absolute inset-0 rounded-xl overflow-hidden" 
           style={{ 
             pointerEvents: "none",
             borderRadius: "inherit"
           }}>
        <div className="absolute inset-0 border border-cyan-500/30 rounded-xl" 
             style={{ borderColor: disableGlow ? "rgba(128, 128, 128, 0.3)" : "rgba(0, 246, 255, 0.3)" }}></div>
      </div>
      <h3 className="text-lg font-semibold text-white mb-2">
        Criteria for {selectedBrand.name}
      </h3>
      <ul className="text-gray-200 leading-relaxed space-y-2">
        {loading ? (
          // Afficher des skeletons pendant le chargement
          <>
            <li className="flex items-start">
              <CheckCircle2 className="h-5 w-5 text-blue-400 mr-2 flex-shrink-0 mt-0.5" />
              <Skeleton className="h-4 w-full" />
            </li>
            <li className="flex items-start">
              <CheckCircle2 className="h-5 w-5 text-blue-400 mr-2 flex-shrink-0 mt-0.5" />
              <Skeleton className="h-4 w-full" />
            </li>
            <li className="flex items-start">
              <CheckCircle2 className="h-5 w-5 text-blue-400 mr-2 flex-shrink-0 mt-0.5" />
              <Skeleton className="h-4 w-full" />
            </li>
          </>
        ) : (
          // Afficher les critères chargés
          criteria.map((critère, index) => (
            <li key={index} className="flex items-start">
              <CheckCircle2 className="h-5 w-5 text-blue-400 mr-2 flex-shrink-0 mt-0.5" />
              <span className="text-sm">{critère}</span>
            </li>
          ))
        )}
      </ul>
    </div>
  );
} 