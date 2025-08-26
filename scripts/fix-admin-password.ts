import { db } from '../server/db';
import { adminUsers } from '../shared/schema';
import { eq } from 'drizzle-orm';
import * as bcrypt from 'bcrypt';

async function fixAdminPassword() {
  try {
    const username = 'adminscapty';
    const password = 'adminscapty123';
    
    // Vérifier si l'utilisateur existe
    const admin = await db.select().from(adminUsers).where(eq(adminUsers.username, username));
    
    if (admin.length === 0) {
      console.log(`L'utilisateur admin ${username} n'existe pas.`);
      
      // Créer un nouvel utilisateur admin avec bcrypt
      const passwordHash = await bcrypt.hash(password, 10);
      await db.insert(adminUsers).values({
        username,
        email: `${username}@example.com`,
        passwordHash,
        displayName: 'Admin Scapty',
        role: 'admin',
        status: 'active'
      });
      
      console.log(`Nouvel utilisateur admin créé: ${username} avec bcrypt`);
    } else {
      console.log(`L'utilisateur admin ${username} existe déjà.`);
      
      // Mettre à jour le mot de passe avec bcrypt
      const passwordHash = await bcrypt.hash(password, 10);
      await db.update(adminUsers)
        .set({ 
          passwordHash,
          lastLogin: new Date()
        })
        .where(eq(adminUsers.username, username));
      
      console.log(`Mot de passe mis à jour pour l'utilisateur admin ${username} avec bcrypt.`);
    }
    
    // Vérifier le mot de passe
    const updatedAdmin = await db.select().from(adminUsers).where(eq(adminUsers.username, username));
    if (updatedAdmin.length > 0) {
      const isValid = await bcrypt.compare(password, updatedAdmin[0].passwordHash);
      console.log(`Vérification du mot de passe: ${isValid ? 'Succès' : 'Échec'}`);
      console.log(`Hash du mot de passe: ${updatedAdmin[0].passwordHash}`);
    }
    
    console.log(`Identifiants admin: username=${username}, password=${password}`);
  } catch (error) {
    console.error('Erreur lors de la mise à jour du mot de passe admin:', error);
  } finally {
    process.exit(0);
  }
}

fixAdminPassword(); 