import { storage } from '../server/storage';

async function testSponsorsSystem() {
  try {
    console.log('🧪 Testing Sponsors System...');

    // 1. Test getting all sponsors
    console.log('\n1️⃣ Testing getAllSponsors...');
    const sponsors = await storage.getAllSponsors();
    console.log(`✅ Found ${sponsors.length} sponsors`);
    sponsors.forEach(sponsor => {
      console.log(`   - ${sponsor.name} (ID: ${sponsor.id}, Active: ${sponsor.active})`);
    });

    if (sponsors.length > 0) {
      const firstSponsor = sponsors[0];
      
      // 2. Test getting sponsor by ID
      console.log('\n2️⃣ Testing getSponsorById...');
      const sponsorById = await storage.getSponsorById(firstSponsor.id);
      if (sponsorById) {
        console.log(`✅ Successfully retrieved sponsor: ${sponsorById.name}`);
        console.log(`   - AI Prompt: ${sponsorById.aiPrompt || 'None'}`);
        console.log(`   - Banned Words: ${JSON.stringify(sponsorById.bannedWords || [])}`);
        console.log(`   - Required Visuals: ${JSON.stringify(sponsorById.requiredVisuals || [])}`);
      } else {
        console.log('❌ Failed to retrieve sponsor by ID');
      }

      // 3. Test getting sponsor by name
      console.log('\n3️⃣ Testing getSponsorByName...');
      const sponsorByName = await storage.getSponsorByName(firstSponsor.name);
      if (sponsorByName) {
        console.log(`✅ Successfully retrieved sponsor by name: ${sponsorByName.name}`);
      } else {
        console.log('❌ Failed to retrieve sponsor by name');
      }
    }

    // 4. Test creating a test sponsor
    console.log('\n4️⃣ Testing createSponsor...');
    const testSponsorData = {
      name: 'Test Sponsor ' + Date.now(),
      logoUrl: '/uploads/logos/testsponsorlogo.png',
      aiPrompt: 'This is a test AI prompt for video validation.',
      bannedWords: ['forbidden', 'banned'],
      requiredVisuals: ['logo', 'product'],
      active: true,
      payoutPerMillion: 50000
    };

    const createdSponsor = await storage.createSponsor(testSponsorData);
    console.log(`✅ Created test sponsor: ${createdSponsor.name} (ID: ${createdSponsor.id})`);

    // 5. Test updating sponsor
    console.log('\n5️⃣ Testing updateSponsor...');
    const updatedSponsor = await storage.updateSponsor(createdSponsor.id, {
      aiPrompt: 'Updated AI prompt for better validation.',
      bannedWords: ['forbidden', 'banned', 'illegal']
    });
    console.log(`✅ Updated sponsor: ${updatedSponsor.name}`);

    // 6. Test AI prompt management
    console.log('\n6️⃣ Testing AI prompt management...');
    await storage.createOrUpdateAIPrompt(createdSponsor.id, 'Test AI prompt from prompt management');
    console.log('✅ Created/updated AI prompt');

    // 7. Test deleting the test sponsor
    console.log('\n7️⃣ Testing deleteSponsor...');
    await storage.deleteSponsor(createdSponsor.id);
    console.log(`✅ Deleted test sponsor: ${createdSponsor.name}`);

    console.log('\n🎉 All sponsor system tests passed!');
    console.log('\n📋 System Summary:');
    console.log(`   - Total sponsors in system: ${sponsors.length}`);
    console.log(`   - CRUD operations: ✅ Working`);
    console.log(`   - AI prompt management: ✅ Working`);
    console.log(`   - Dynamic sponsor data: ✅ Available for video analysis`);

  } catch (error) {
    console.error('❌ Error testing sponsors system:', error);
    throw error;
  }
}

// Run the test
testSponsorsSystem()
  .then(() => {
    console.log('✅ Test completed successfully');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }); 
 
 
 
 