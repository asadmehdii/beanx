import axios from 'axios';

async function testSponsorUpdate() {
  console.log('🧪 Testing sponsor update functionality...');
  
  try {
    // Test data
    const testData = {
      name: 'Test Sponsor Updated',
      aiPrompt: 'Test prompt updated',
      bannedWords: ['test', 'updated'],
      requiredVisuals: ['logo', 'brand'],
      active: true
    };
    
    console.log('📤 Sending update request for sponsor ID 5...');
    console.log('📋 Test data:', JSON.stringify(testData, null, 2));
    
    const response = await axios.put('http://localhost:3001/api/admin/sponsors/5', testData, {
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    console.log('✅ Update successful!');
    console.log('📊 Response status:', response.status);
    console.log('📄 Response data:', JSON.stringify(response.data, null, 2));
    
  } catch (error: any) {
    console.error('❌ Update failed:');
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Data:', error.response.data);
    } else {
      console.error('Error:', error.message);
    }
  }
}

testSponsorUpdate(); 