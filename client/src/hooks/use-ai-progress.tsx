import { useState, useEffect, useRef, useCallback } from 'react';

interface ProgressUpdate {
  type: 'connected' | 'progress' | 'complete';
  sessionId: string;
  step?: string;
  progress?: number;
  status?: 'success' | 'failed';
  message?: string;
  timestamp: string;
  elapsed?: number;
  totalTime?: number;
}

interface UseAiProgressResult {
  isConnected: boolean;
  progress: number;
  currentStep: string;
  isCompleted: boolean;
  isSuccessful: boolean | null;
  finalMessage: string;
  totalTime: number;
  connect: (sessionId: string) => void;
  disconnect: () => void;
}

export function useAiProgress(): UseAiProgressResult {
  const [isConnected, setIsConnected] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState('');
  const [isCompleted, setIsCompleted] = useState(false);
  const [isSuccessful, setIsSuccessful] = useState<boolean | null>(null);
  const [finalMessage, setFinalMessage] = useState('');
  const [totalTime, setTotalTime] = useState(0);
  
  const eventSourceRef = useRef<EventSource | null>(null);
  const sessionIdRef = useRef<string>('');

  const disconnect = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
      setIsConnected(false);
      console.log('🔌 Disconnected from AI progress stream');
    }
  }, []);

  const connect = useCallback((sessionId: string) => {
    // Nettoyer la connexion existante
    disconnect();
    
    sessionIdRef.current = sessionId;
    
    // Réinitialiser l'état
    setProgress(0);
    setCurrentStep('');
    setIsCompleted(false);
    setIsSuccessful(null);
    setFinalMessage('');
    setTotalTime(0);

    try {
      // Créer une nouvelle connexion EventSource
      const eventSource = new EventSource(`/api/ai-progress/${sessionId}`);
      eventSourceRef.current = eventSource;

      eventSource.onopen = () => {
        setIsConnected(true);
        console.log('✅ Connected to AI progress stream:', sessionId);
      };

      eventSource.onmessage = (event) => {
        try {
          const data: ProgressUpdate = JSON.parse(event.data);
          console.log('📨 Progress update received:', data);

          switch (data.type) {
            case 'connected':
              setIsConnected(true);
              break;

            case 'progress':
              if (data.progress !== undefined) {
                setProgress(data.progress);
              }
              if (data.step) {
                setCurrentStep(data.step);
              }
              break;

            case 'complete':
              setIsCompleted(true);
              setIsSuccessful(data.status === 'success');
              if (data.message) {
                setFinalMessage(data.message);
              }
              if (data.totalTime) {
                setTotalTime(data.totalTime);
              }
              // Fermer la connexion automatiquement après completion
              setTimeout(() => {
                disconnect();
              }, 2000);
              break;
          }
        } catch (error) {
          console.error('❌ Error parsing progress data:', error);
        }
      };

      eventSource.onerror = (error) => {
        console.error('❌ EventSource error:', error);
        setIsConnected(false);
        
        // Reconnexion automatique après 3 secondes si pas encore terminé
        if (!isCompleted) {
          setTimeout(() => {
            if (sessionIdRef.current) {
              console.log('🔄 Attempting to reconnect...');
              connect(sessionIdRef.current);
            }
          }, 3000);
        }
      };

    } catch (error) {
      console.error('❌ Error creating EventSource:', error);
      setIsConnected(false);
    }
  }, [disconnect, isCompleted]);

  // Nettoyer à la fin du composant
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    isConnected,
    progress,
    currentStep,
    isCompleted,
    isSuccessful,
    finalMessage,
    totalTime,
    connect,
    disconnect
  };
} 