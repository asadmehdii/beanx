import axios from 'axios';

async function testPerformanceOptimizations() {
  console.log('🧪 Testing performance optimizations...');
  
  try {
    // Test 1: Vérifier la rapidité de la réponse overlay
    console.log('\n⚡ Test 1: Response time for /api/video/overlay');
    
    const startTime = Date.now();
    
    try {
      const response = await axios.post('http://localhost:3001/api/video/overlay', {
        brandId: 5,
        customPositioning: true,
        overlayX: 20,
        overlayY: 20
      }, {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 10000 // 10 secondes max
      });
      
      const responseTime = Date.now() - startTime;
      
      console.log(`✅ Response received in ${responseTime}ms`);
      console.log('📄 Response data:', response.data);
      
      if (responseTime < 5000) {
        console.log('🚀 EXCELLENT: Response time under 5 seconds');
      } else if (responseTime < 15000) {
        console.log('⚡ GOOD: Response time under 15 seconds');
      } else {
        console.log('⚠️ SLOW: Response time over 15 seconds');
      }
      
      // Test 2: Vérifier si le processing flag est présent
      if (response.data.processing) {
        console.log('✅ Background processing flag detected');
      } else {
        console.log('⚠️ No background processing flag - might still be synchronous');
      }
      
    } catch (error: any) {
      if (error.code === 'ECONNRESET' || error.code === 'ECONNREFUSED') {
        console.log('❌ Server not running or connection refused');
        return;
      }
      
      const responseTime = Date.now() - startTime;
      console.log(`❌ Request failed after ${responseTime}ms`);
      console.log('Error:', error.message);
    }
    
    // Test 3: Simulation du polling frontend
    console.log('\n🔄 Test 2: Simulating frontend polling for processed video');
    
    const videoId = 47; // ID de test
    let retryCount = 0;
    const maxRetries = 5;
    
    const pollForProcessedVideo = async (): Promise<void> => {
      try {
        console.log(`📊 Polling attempt ${retryCount + 1}/${maxRetries}`);
        
        const pollStart = Date.now();
        const response = await axios.get(`http://localhost:3001/api/video/${videoId}`);
        const pollTime = Date.now() - pollStart;
        
        console.log(`⚡ Poll response time: ${pollTime}ms`);
        
        const video = response.data;
        if (video.processedUrl && video.processedUrl !== video.url) {
          console.log('✅ Video fully processed!');
          console.log(`📁 Processed URL: ${video.processedUrl}`);
          return;
        } else {
          console.log('🔄 Video still processing...');
          retryCount++;
          
          if (retryCount < maxRetries) {
            console.log('⏳ Waiting 2s before next poll...');
            await new Promise(resolve => setTimeout(resolve, 2000));
            return pollForProcessedVideo();
          } else {
            console.log('⏰ Polling timeout - using original video');
          }
        }
        
      } catch (error) {
        console.error('❌ Polling error:', error);
      }
    };
    
    await pollForProcessedVideo();
    
    console.log('\n🎉 Performance optimization tests completed!');
    
  } catch (error) {
    console.error('❌ Test suite failed:', error);
  }
}

testPerformanceOptimizations(); 