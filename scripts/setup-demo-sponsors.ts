import { storage } from '../server/storage';

const demoSponsors = [
  {
    name: 'Coca-Cola',
    logoUrl: '/uploads/logos/cocacolalogo.png',
    aiPrompt: 'La vidéo doit montrer ou mentionner Coca-Cola, parler de rafraîchissement, de saveur unique, ou montrer des moments de partage et de bonheur. Les mots-clés attendus incluent "Coca-Cola", "refreshing", "taste", "happiness", "share", "moment".',
    bannedWords: ['Pepsi', 'Sprite', 'Fanta', 'concurrent', 'competitor'],
    requiredVisuals: ['canette rouge', 'logo Coca-Cola', 'boisson'],
    payoutPerMillion: 150000,
    bonus: '15% de réduction sur les commandes',
    tag: 'boisson',
    active: true
  },
  {
    name: 'Nike',
    logoUrl: '/uploads/logos/nikelogo.png',
    aiPrompt: 'La vidéo doit présenter des équipements Nike, parler de sport, de performance, ou montrer de l\'activité physique. Le message "Just Do It" ou l\'esprit de dépassement de soi doit être présent. Mots-clés: "Nike", "sport", "performance", "athlete", "training".',
    bannedWords: ['Adidas', 'Puma', 'Reebok', 'contrefaçon'],
    requiredVisuals: ['swoosh Nike', 'chaussures de sport', 'vêtements Nike'],
    payoutPerMillion: 200000,
    bonus: '20% sur la première commande',
    tag: 'sport',
    active: true
  },
  {
    name: 'McDonald\'s',
    logoUrl: '/uploads/logos/mcdonaldslogo.png',
    aiPrompt: 'La vidéo doit montrer des produits McDonald\'s, parler de fast-food, mentionner "I\'m lovin\' it" ou montrer l\'expérience restaurant. Mots-clés attendus: "McDonald\'s", "Big Mac", "happy meal", "fast food", "restaurant".',
    bannedWords: ['Burger King', 'KFC', 'Quick', 'concurrent'],
    requiredVisuals: ['logo M doré', 'burger', 'frites', 'emballage McDonald\'s'],
    payoutPerMillion: 180000,
    bonus: 'Menu gratuit',
    tag: 'restauration',
    active: true
  },
  {
    name: 'Gaming Challenge',
    logoUrl: '/uploads/logos/gamingchallengelogo.png',
    aiPrompt: 'La vidéo doit présenter du contenu gaming, parler de jeux vidéo, montrer du gameplay ou des défis gaming. Mots-clés: "gaming", "challenge", "gameplay", "gamer", "video games", "esports".',
    bannedWords: ['cheat', 'hack', 'illegal'],
    requiredVisuals: ['manette', 'écran de jeu', 'setup gaming'],
    payoutPerMillion: 120000,
    bonus: 'Accès premium gratuit',
    tag: 'gaming',
    active: true
  }
];

async function setupDemoSponsors() {
  try {
    console.log('🎯 Setting up demo sponsors...');

    for (const sponsorData of demoSponsors) {
      try {
        // Check if sponsor already exists
        const existingSponsor = await storage.getSponsorByName(sponsorData.name);
        
        if (existingSponsor) {
          console.log(`⚠️ Sponsor ${sponsorData.name} already exists, skipping...`);
          continue;
        }

        // Create the sponsor
        const sponsor = await storage.createSponsor(sponsorData);
        console.log(`✅ Created sponsor: ${sponsor.name} (ID: ${sponsor.id})`);

        // Create AI prompt entry
        if (sponsorData.aiPrompt) {
          await storage.createOrUpdateAIPrompt(sponsor.id, sponsorData.aiPrompt);
          console.log(`   📝 Added AI prompt for ${sponsor.name}`);
        }
      } catch (error) {
        console.error(`❌ Error creating sponsor ${sponsorData.name}:`, error);
      }
    }

    // Show final summary
    const allSponsors = await storage.getAllSponsors();
    console.log(`\n🎉 Demo setup complete!`);
    console.log(`📊 Total sponsors in system: ${allSponsors.length}`);
    
    console.log('\n📋 Available sponsors:');
    allSponsors.forEach(sponsor => {
      console.log(`   • ${sponsor.name} (${sponsor.tag || 'no tag'}) - ${sponsor.active ? 'Active' : 'Inactive'}`);
      if (sponsor.aiPrompt) {
        console.log(`     📝 AI Prompt: ${sponsor.aiPrompt.substring(0, 80)}...`);
      }
      if (sponsor.bannedWords && sponsor.bannedWords.length > 0) {
        console.log(`     🚫 Banned words: ${sponsor.bannedWords.join(', ')}`);
      }
      if (sponsor.requiredVisuals && sponsor.requiredVisuals.length > 0) {
        console.log(`     👁️ Required visuals: ${sponsor.requiredVisuals.join(', ')}`);
      }
      console.log('');
    });

    console.log('💡 You can now:');
    console.log('   1. Go to Admin → Sponsors to manage them');
    console.log('   2. Upload videos and select these sponsors');
    console.log('   3. The AI will use sponsor-specific prompts and rules');
    console.log('   4. Test the quick-add feature to add more sponsors');

  } catch (error) {
    console.error('❌ Error setting up demo sponsors:', error);
    throw error;
  }
}

// Run the setup
setupDemoSponsors()
  .then(() => {
    console.log('✅ Demo setup completed successfully');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Demo setup failed:', error);
    process.exit(1);
  }); 
 
 
 
 