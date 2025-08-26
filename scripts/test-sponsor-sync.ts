import axios from 'axios';

async function testSponsorSync() {
  console.log('🧪 Testing sponsor data synchronization...');
  
  try {
    // 1. Récupérer les marques avant modification
    console.log('\n📊 1. Récupération des marques avant modification...');
    const beforeResponse = await axios.get('http://localhost:3001/api/brands');
    const beforeBrands = beforeResponse.data;
    console.log(`✅ ${beforeBrands.length} marques trouvées`);
    
    // Trouver une marque à modifier
    const testBrand = beforeBrands.find((brand: any) => brand.name && brand.name !== 'L\'Oréal');
    if (!testBrand) {
      console.log('❌ Aucune marque trouvée pour le test');
      return;
    }
    
    console.log(`🎯 Marque de test: ${testBrand.name} (ID: ${testBrand.id})`);
    
    // 2. Modifier la marque
    console.log('\n📝 2. Modification de la marque...');
    const updateData = {
      name: `${testBrand.name} (Test Sync)`,
      aiPrompt: `Prompt de test pour ${testBrand.name} - ${new Date().toISOString()}`,
      active: true
    };
    
    const updateResponse = await axios.put(
      `http://localhost:3001/api/admin/sponsors/${testBrand.id}`,
      updateData,
      {
        headers: {
          'Content-Type': 'application/json'
        }
      }
    );
    
    console.log('✅ Marque modifiée avec succès');
    console.log('📄 Réponse:', updateResponse.data);
    
    // 3. Attendre un peu pour laisser le temps au cache de s'invalider
    console.log('\n⏳ 3. Attente de 2 secondes pour l\'invalidation du cache...');
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // 4. Récupérer les marques après modification
    console.log('\n📊 4. Récupération des marques après modification...');
    const afterResponse = await axios.get('http://localhost:3001/api/brands');
    const afterBrands = afterResponse.data;
    
    // 5. Vérifier si les modifications sont propagées
    const updatedBrand = afterBrands.find((brand: any) => brand.id === testBrand.id);
    
    if (updatedBrand) {
      console.log('✅ Marque trouvée après modification');
      console.log('📋 Comparaison:');
      console.log(`   Nom avant: ${testBrand.name}`);
      console.log(`   Nom après: ${updatedBrand.name}`);
      console.log(`   Prompt avant: ${testBrand.aiPrompt || 'Aucun'}`);
      console.log(`   Prompt après: ${updatedBrand.aiPrompt || 'Aucun'}`);
      
      if (updatedBrand.name === updateData.name && updatedBrand.aiPrompt === updateData.aiPrompt) {
        console.log('🎉 SUCCÈS: Les modifications sont bien propagées !');
      } else {
        console.log('❌ ÉCHEC: Les modifications ne sont pas propagées');
      }
    } else {
      console.log('❌ Marque non trouvée après modification');
    }
    
    // 6. Restaurer la marque originale
    console.log('\n🔄 5. Restauration de la marque originale...');
    const restoreData = {
      name: testBrand.name,
      aiPrompt: testBrand.aiPrompt || '',
      active: testBrand.active
    };
    
    await axios.put(
      `http://localhost:3001/api/admin/sponsors/${testBrand.id}`,
      restoreData,
      {
        headers: {
          'Content-Type': 'application/json'
        }
      }
    );
    
    console.log('✅ Marque restaurée avec succès');
    
  } catch (error: any) {
    console.error('❌ Test échoué:', error.message);
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Data:', error.response.data);
    }
  }
}

testSponsorSync(); 