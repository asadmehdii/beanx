import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from './ui/card';
import { Alert, AlertDescription, AlertTitle } from './ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Loader2, Instagram, Check, AlertCircle, Info } from 'lucide-react';
import { useToast } from '../hooks/use-toast';
import { apiRequest } from '../lib/utils';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { useInstagram, InstagramAccount, AccountInfo } from '../context/InstagramContext';

interface InstagramPublishProps {
  videoId: number;
  videoUrl: string;
  brandName: string;
}

const InstagramPublish: React.FC<InstagramPublishProps> = ({ videoId, videoUrl, brandName }) => {
  // Optimisation: Utiliser useMemo pour la valeur initiale du caption
  const defaultCaption = useMemo(() => `Vidéo sponsorisée pour ${brandName}.`, [brandName]);
  const [caption, setCaption] = useState(defaultCaption);
  
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedAccount, setSelectedAccount] = useState<string | null>(null);
  const [publishMode, setPublishMode] = useState<'feed' | 'reels'>('reels');
  
  // Utiliser le contexte Instagram
  const { 
    accounts, 
    isLoading: isLoadingAccounts, 
    error: accountsError,
    fetchAccounts,
    checkAccountType,
    accountInfo
  } = useInstagram();
  
  const { toast } = useToast();

  // FONCTIONNALITÉ INSTAGRAM TEMPORAIREMENT DÉSACTIVÉE
  // Récupérer les comptes Instagram uniquement lorsque le composant est monté
  // useEffect(() => {
  //   // Appeler fetchAccounts une seule fois au montage du composant
  //   fetchAccounts();
  //   // La dépendance vide [] garantit que cela ne s'exécute qu'une fois au montage
  // }, [fetchAccounts]);

  // // Sélectionner automatiquement le premier compte lorsque les comptes sont chargés
  // useEffect(() => {
  //   if (accounts.length > 0 && !selectedAccount) {
  //     setSelectedAccount(accounts[0].ig_user_id);
  //   }
  // }, [accounts, selectedAccount]);

  // // Vérifier le type de compte Instagram quand un compte est sélectionné
  // useEffect(() => {
  //   const verifyAccountType = async () => {
  //     if (selectedAccount) {
  //       await checkAccountType(selectedAccount);
  //     }
  //   };
  //   
  //   verifyAccountType();
  // }, [selectedAccount, checkAccountType]);

  // Obtenir les informations du compte sélectionné
  const selectedAccountInfo = useMemo(() => {
    if (!selectedAccount) return null;
    return accountInfo[selectedAccount] || null;
  }, [selectedAccount, accountInfo]);

  // Optimisation: Utiliser useCallback pour éviter les recréations inutiles de fonctions
  const handlePublish = useCallback(async () => {
    if (!selectedAccount) {
      toast({
        title: 'Compte Instagram requis',
        description: 'Veuillez sélectionner un compte Instagram pour publier la vidéo.',
        variant: 'destructive',
      });
      return;
    }
    
    setIsLoading(true);
    setError(null);
    
    try {
      // Trouver le compte Instagram sélectionné
      const account = accounts.find(acc => acc.ig_user_id === selectedAccount);
      
      if (!account) {
        throw new Error('Compte Instagram non trouvé');
      }
      
      // Optimisation: Ajouter un timeout pour éviter les blocages
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      
      // Déterminer l'endpoint en fonction du mode de publication
      const endpoint = publishMode === 'reels' ? '/api/instagram/post-reel' : '/api/instagram/post-video';
      
      const response = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          video_url: videoUrl,
          caption: caption,
          ig_user_id: account.ig_user_id,
          page_access_token: account.page_access_token
        }),
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (response.success) {
        setIsSuccess(true);
        toast({
          title: 'Publication réussie',
          description: `Votre vidéo a été publiée sur Instagram en tant que ${publishMode === 'reels' ? 'Reels' : 'post'} avec succès.`,
          variant: 'default',
        });
      } else {
        setError(response.message || `Erreur lors de la publication sur Instagram (${publishMode})`);
        toast({
          title: 'Erreur de publication',
          description: response.message || `Erreur lors de la publication sur Instagram (${publishMode})`,
          variant: 'destructive',
        });
      }
    } catch (err: any) {
      if (err.name === 'AbortError') {
        setError('La requête a pris trop de temps. Veuillez réessayer.');
        toast({
          title: 'Délai dépassé',
          description: 'La publication a pris trop de temps. Veuillez réessayer.',
          variant: 'destructive',
        });
      } else {
        setError(err.message || 'Erreur de connexion. Veuillez vérifier votre connexion Internet.');
        toast({
          title: 'Erreur de publication',
          description: err.message || 'Erreur de connexion',
          variant: 'destructive',
        });
      }
    } finally {
      setIsLoading(false);
    }
  }, [selectedAccount, accounts, videoUrl, caption, toast, publishMode]);

  // Optimisation: Utiliser useMemo pour éviter les recalculs inutiles du contenu
  const renderContent = useMemo(() => {
    // FONCTIONNALITÉ INSTAGRAM TEMPORAIREMENT DÉSACTIVÉE
    return (
      <Card className="bg-gray-800 border-gray-700">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-white">
            <Instagram className="w-5 h-5" />
            Publication Instagram
          </CardTitle>
          <CardDescription className="text-gray-400">
            Publier votre vidéo sur Instagram
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert className="bg-yellow-900/20 border-yellow-500/50">
            <Info className="h-4 w-4" />
            <AlertTitle className="text-yellow-400">Fonctionnalité temporairement désactivée</AlertTitle>
            <AlertDescription className="text-yellow-300">
              La publication Instagram sera réactivée prochainement. 
              Cette fonctionnalité est en cours d'optimisation pour améliorer les performances.
            </AlertDescription>
          </Alert>
        </CardContent>
        <CardFooter>
          <Button disabled className="w-full" variant="outline">
            Publication Instagram désactivée
          </Button>
        </CardFooter>
      </Card>
    );
  }, []);

  return renderContent;
};

export default React.memo(InstagramPublish); 