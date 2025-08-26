import { db } from '../server/db';
import { adminUsers } from '../shared/schema';
import { hash } from 'bcrypt';
import { eq } from 'drizzle-orm';

async function createCustomAdmin() {
  try {
    const username = 'adminscapty';
    const password = 'adminscapty123';
    const email = 'adminscapty@example.com';
    
    // Vérifier si l'utilisateur existe déjà
    const existingUser = await db.select()
      .from(adminUsers)
      .where(eq(adminUsers.username, username));
    
    if (existingUser.length > 0) {
      console.log(`L'utilisateur admin ${username} existe déjà.`);
      
      // Mettre à jour le mot de passe
      const passwordHash = await hash(password, 10);
      await db.update(adminUsers)
        .set({ 
          passwordHash,
          email,
          lastLogin: new Date()
        })
        .where(eq(adminUsers.username, username));
      
      console.log(`Mot de passe mis à jour pour l'utilisateur admin ${username}.`);
    } else {
      // Créer un nouvel utilisateur admin
      const passwordHash = await hash(password, 10);
      await db.insert(adminUsers).values({
        username,
        email,
        passwordHash,
        displayName: 'Admin Scapty',
        role: 'admin',
        status: 'active'
      });
      
      console.log(`Nouvel utilisateur admin créé: ${username}`);
    }
    
    console.log(`Identifiants admin: username=${username}, password=${password}`);
  } catch (error) {
    console.error('Erreur lors de la création de l\'utilisateur admin:', error);
  } finally {
    process.exit(0);
  }
}

createCustomAdmin(); 