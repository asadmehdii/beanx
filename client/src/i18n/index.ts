import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

// English translations
const enTranslations = {
  settings: {
    title: 'Settings',
    profilePicture: {
      title: 'Profile Picture',
      upload: 'Upload Profile Picture'
    },
    language: {
      title: 'Language',
      en: 'English',
      fr: 'French'
    },
    notifications: {
      title: 'Email Notifications',
      enable: 'Enable email notifications',
      description: 'Receive updates about your account and new features'
    },
    account: {
      title: 'Account Actions',
      logoutAll: 'Logout from All Devices',
      delete: 'Delete Account',
      deleteConfirm: 'Are you sure?',
      deleteDescription: 'This action cannot be undone. Your account and all associated data will be permanently deleted.',
      cancel: 'Cancel',
      continue: 'Continue'
    },
    save: 'Save Changes',
    saveSuccess: 'Settings saved successfully',
    saveError: 'Failed to save settings'
  }
};

// French translations
const frTranslations = {
  settings: {
    title: 'Paramètres',
    profilePicture: {
      title: 'Photo de Profil',
      upload: 'Télécharger une Photo'
    },
    language: {
      title: 'Langue',
      en: 'Anglais',
      fr: 'Français'
    },
    notifications: {
      title: 'Notifications par Email',
      enable: 'Activer les notifications par email',
      description: 'Recevez des mises à jour concernant votre compte et les nouvelles fonctionnalités'
    },
    account: {
      title: 'Actions du Compte',
      logoutAll: 'Se déconnecter de Tous les Appareils',
      delete: 'Supprimer le Compte',
      deleteConfirm: 'Êtes-vous sûr ?',
      deleteDescription: 'Cette action ne peut pas être annulée. Votre compte et toutes les données associées seront définitivement supprimés.',
      cancel: 'Annuler',
      continue: 'Continuer'
    },
    save: 'Enregistrer les Modifications',
    saveSuccess: 'Paramètres enregistrés avec succès',
    saveError: 'Échec de l\'enregistrement des paramètres'
  }
};

// Configure i18next
i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: {
        translation: enTranslations
      },
      fr: {
        translation: frTranslations
      }
    },
    lng: localStorage.getItem('language') || 'en',
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false
    }
  });

export default i18n; 