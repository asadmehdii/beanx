import dotenv from 'dotenv';
dotenv.config();

import fetch from 'node-fetch';

// Fonction pour créer une session admin et tester l'API
async function testAdminApi() {
  try {
    console.log('Testing admin API...');
    
    // URL de l'API
    const apiUrl = 'http://localhost:5001/api/admin/creators/pending';
    
    // Créer une session admin
    const session = await createAdminSession();
    
    if (!session) {
      console.error('Failed to create admin session');
      return;
    }
    
    // Appeler l'API avec la session admin
    const response = await fetch(apiUrl, {
      method: 'GET',
      headers: {
        'Cookie': `connect.sid=${session}`,
        'Content-Type': 'application/json'
      }
    });
    
    // Vérifier la réponse
    if (!response.ok) {
      console.error(`API request failed with status ${response.status}: ${response.statusText}`);
      const errorText = await response.text();
      console.error('Error response:', errorText);
      return;
    }
    
    // Récupérer les données
    const data = await response.json();
    
    // Afficher les données
    console.log('API Response:');
    console.log(JSON.stringify(data, null, 2));
    console.log(`Found ${Array.isArray(data) ? data.length : 0} pending creators in API response`);
    
  } catch (error) {
    console.error('Error testing admin API:', error);
  }
}

// Fonction pour créer une session admin (simulation)
async function createAdminSession() {
  try {
    // URL de l'API de login admin
    const loginUrl = 'http://localhost:5001/api/admin/login';
    
    // Appeler l'API de login admin
    const response = await fetch(loginUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        username: 'admin',
        password: 'admin'
      })
    });
    
    // Vérifier la réponse
    if (!response.ok) {
      console.error(`Admin login failed with status ${response.status}: ${response.statusText}`);
      return null;
    }
    
    // Récupérer les cookies de la réponse
    const cookies = response.headers.get('set-cookie');
    if (!cookies) {
      console.error('No cookies returned from login');
      return null;
    }
    
    // Extraire le cookie de session
    const sessionCookie = cookies.split(';')[0].split('=')[1];
    console.log('Admin session created:', sessionCookie);
    
    return sessionCookie;
  } catch (error) {
    console.error('Error creating admin session:', error);
    return null;
  }
}

testAdminApi(); 