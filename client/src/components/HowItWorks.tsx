import React from 'react';
import { Info, CheckCircle } from 'lucide-react';
import { type Brand } from "@/lib/types";

interface HowItWorksProps {
  selectedBrand?: Brand | null;
}

export default function HowItWorks({ selectedBrand }: HowItWorksProps) {
  const steps = [
    "Select a brand campaign that matches your content",
    "Upload your video (MP4, MOV, WEBM formats)",
    "Our AI reviews your content for brand compatibility",
    "Publish to your social platforms and start earning"
  ];
  
  // Vérifier si c'est L'Oréal ou un sponsor "Without Branded Overlay"
  const isLoreal = selectedBrand?.id === 5;
  const isThemedChallenge = selectedBrand?.id ? selectedBrand.id >= 100 && selectedBrand.id <= 102 : false;
  const disableGlow = isLoreal || isThemedChallenge;
  
  return (
    <div className="glassmorphism overflow-hidden border border-cyan-500/20 rounded-xl relative"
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
      
      <div className="p-6 relative z-10">
        <div className="flex items-center mb-4">
          <Info className="h-5 w-5 text-blue-400 mr-2" />
          <h3 className="text-lg font-medium text-white">How It Works</h3>
        </div>
        
        <ul className="space-y-3">
          {steps.map((step, index) => (
            <li key={index} className="flex items-start">
              <CheckCircle className="h-5 w-5 text-blue-400 mr-2 flex-shrink-0 mt-0.5" />
              <span className="text-sm text-gray-300">{step}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
} 