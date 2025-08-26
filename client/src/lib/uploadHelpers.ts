/**
 * Retourne les critères associés à un sponsor spécifique
 * @param sponsorId ID du sponsor
 * @returns Tableau de critères pour ce sponsor
 */
export async function getCriteriaList(sponsorId: number): Promise<string[]> {
  try {
    // Récupérer les critères personnalisés depuis l'API
    const response = await fetch(`/api/brands/${sponsorId}/criteria`, {
      credentials: 'include'
    });
    
    if (response.ok) {
      const data = await response.json();
      
      // Utiliser les critères personnalisés de l'API
      if (data.criteria) {
        return [
          data.criteria.line1,
          data.criteria.line2,
          data.criteria.line3
        ];
      }
    }
    
    // Fallback en cas d'erreur - utiliser les critères codés en dur
    console.warn(`Impossible de récupérer les critères pour le sponsor ${sponsorId}, utilisation des critères par défaut`);
    return getFallbackCriteria(sponsorId);
  } catch (error) {
    console.error('Erreur lors de la récupération des critères:', error);
    return getFallbackCriteria(sponsorId);
  }
}

/**
 * Fonction de fallback pour les critères codés en dur
 * @param sponsorId ID du sponsor
 * @returns Tableau de critères par défaut
 */
function getFallbackCriteria(sponsorId: number): string[] {
  // Critères spécifiques pour L'Oréal (ID 5)
  if (sponsorId === 5) {
    return [
      "The video must showcase beauty-related content, such as makeup, skincare, or hair care.",
      "Allowed content: makeup tutorials, beauty tips, skincare routines, product reviews.",
      "Respecter les droits d'auteur et propriété intellectuelle."
    ];
  }
  
  // Critères pour Stake (ID 1)
  if (sponsorId === 1) {
    return [
      "La vidéo doit contenir du contenu lié aux jeux d'argent, aux casinos, ou aux paris sportifs.",
      "Le contenu peut inclure : gameplay de jeux de casino, discussions sur les paris, stratégies de jeu.",
      "Respecter les droits d'auteur et propriété intellectuelle."
    ];
  }
  
  // Critères pour Rainbet (ID 2)
  if (sponsorId === 2) {
    return [
      "La vidéo doit contenir du contenu sportif, des conseils de paris, ou des analyses de matchs.",
      "Le contenu peut inclure : extraits de matchs, commentaires sportifs, prédictions.",
      "Respecter les droits d'auteur et propriété intellectuelle."
    ];
  }
  
  // Critères pour le Gaming Challenge (ID 100)
  if (sponsorId === 100) {
    return [
      "La vidéo doit présenter du contenu gaming : gameplay, commentaires, highlights.",
      "Tous types de jeux acceptés, mais le contenu doit être original.",
      "Respecter les droits d'auteur et propriété intellectuelle."
    ];
  }
  
  // Critères pour le Travel Content (ID 101)
  if (sponsorId === 101) {
    return [
      "La vidéo doit présenter des lieux de voyage, spots touristiques, ou expériences culturelles.",
      "Le contenu doit être inspirant et montrer des destinations ou activités touristiques.",
      "Respecter les droits d'auteur et propriété intellectuelle."
    ];
  }
  
  // Critères par défaut pour les autres sponsors
  return [
    "La vidéo doit être en rapport avec la thématique du sponsor.",
    "Le contenu doit être original et de haute qualité.",
    "Respecter les droits d'auteur et propriété intellectuelle."
  ];
}

/**
 * Déterminer le nom du sponsor à partir de son ID
 * @param sponsorId ID du sponsor
 * @returns Nom du sponsor
 */
export function getSponsorName(sponsorId: number): string {
  const sponsorNames: Record<number, string> = {
    1: "Stake",
    2: "Rainbet",
    3: "Bettilt",
    4: "BC.Game",
    5: "L'Oréal",
    100: "Gaming Challenge",
    101: "Travel Content",
    102: "Cooking Videos"
  };
  
  return sponsorNames[sponsorId] || "Sponsor";
} 