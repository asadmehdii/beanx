import React, { useState } from 'react';
// Import direct de l'image PNG transparente
import BeanXPng from '../assets/beanx-logo-transparent.png';

interface BeanXLogoProps {
  className?: string;
  style?: React.CSSProperties;
  height?: number | string;
  onClick?: () => void;
}

export default function BeanXLogo({ 
  className = "", 
  style = {}, 
  height = "auto",
  onClick
}: BeanXLogoProps) {
  const [imageError, setImageError] = useState(false);
  
  // Essayer différentes sources d'images si la première échoue
  const imageSources = [
    "/beanx-logo.png",
    "/beanxlogo.png",
    "/beanx-logo.svg"
  ];
  
  const [currentSourceIndex, setCurrentSourceIndex] = useState(0);
  
  const handleImageError = () => {
    // Essayer la source suivante si disponible
    if (currentSourceIndex < imageSources.length - 1) {
      setCurrentSourceIndex(currentSourceIndex + 1);
    } else {
      // Si toutes les sources ont échoué, afficher le fallback
      setImageError(true);
    }
  };
  
  if (imageError) {
    return (
      <div 
        className={className}
        style={{
          height: height,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontWeight: "bold",
          fontSize: typeof height === "number" ? `${height / 2}px` : "20px",
          color: "#00D0FF",
          ...style
        }}
        onClick={onClick}
      >
        BeanX
      </div>
    );
  }
  
  return (
    <img 
      src={BeanXPng}
      alt="BeanX"
      className={className}
      style={{ 
        filter: "drop-shadow(0 0 8px #00D0FF)",
        height: height,
        width: "auto",
        ...style 
      }}
      onClick={onClick}
    />
  );
}
 