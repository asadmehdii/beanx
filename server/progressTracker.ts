import { type Response } from 'express';

interface ProgressSession {
  res: Response;
  sessionId: string;
  startTime: Date;
}

class ProgressTracker {
  private sessions = new Map<string, ProgressSession>();

  /**
   * Crée une nouvelle session de suivi de progression
   */
  createSession(sessionId: string, res: Response): void {
    // Configurer les headers pour Server-Sent Events
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Cache-Control'
    });

    // Envoyer un message initial
    res.write(`data: ${JSON.stringify({
      type: 'connected',
      sessionId,
      timestamp: new Date().toISOString()
    })}\n\n`);

    // Stocker la session
    this.sessions.set(sessionId, {
      res,
      sessionId,
      startTime: new Date()
    });

    console.log(`🔗 Progress session created: ${sessionId}`);
  }

  /**
   * Met à jour la progression pour une session
   */
  updateProgress(sessionId: string, step: string, progress: number): void {
    const session = this.sessions.get(sessionId);
    if (!session) {
      console.warn(`⚠️ Progress session not found: ${sessionId}`);
      return;
    }

    try {
      const progressData = {
        type: 'progress',
        sessionId,
        step,
        progress: Math.round(progress),
        timestamp: new Date().toISOString(),
        elapsed: Date.now() - session.startTime.getTime()
      };

      session.res.write(`data: ${JSON.stringify(progressData)}\n\n`);
      console.log(`📊 Progress update [${sessionId}]: ${step} - ${progress}%`);
    } catch (error) {
      console.error(`❌ Error sending progress update for ${sessionId}:`, error);
      this.closeSession(sessionId);
    }
  }

  /**
   * Envoie un message de fin d'analyse
   */
  finishAnalysis(sessionId: string, status: 'success' | 'failed', message: string): void {
    const session = this.sessions.get(sessionId);
    if (!session) {
      console.warn(`⚠️ Progress session not found: ${sessionId}`);
      return;
    }

    try {
      const finishData = {
        type: 'complete',
        sessionId,
        status,
        message,
        timestamp: new Date().toISOString(),
        totalTime: Date.now() - session.startTime.getTime()
      };

      session.res.write(`data: ${JSON.stringify(finishData)}\n\n`);
      console.log(`✅ Analysis completed [${sessionId}]: ${status} - ${message}`);
      
      // Fermer la connexion après un délai
      setTimeout(() => {
        this.closeSession(sessionId);
      }, 1000);
    } catch (error) {
      console.error(`❌ Error sending completion message for ${sessionId}:`, error);
      this.closeSession(sessionId);
    }
  }

  /**
   * Ferme une session de progression
   */
  closeSession(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      try {
        session.res.end();
      } catch (error) {
        console.error(`❌ Error closing session ${sessionId}:`, error);
      }
      this.sessions.delete(sessionId);
      console.log(`🔚 Progress session closed: ${sessionId}`);
    }
  }

  /**
   * Créer un callback de progression pour une session
   */
  createProgressCallback(sessionId: string): (step: string, progress: number) => void {
    return (step: string, progress: number) => {
      this.updateProgress(sessionId, step, progress);
    };
  }

  /**
   * Nettoie les sessions expirées (plus de 5 minutes)
   */
  cleanupExpiredSessions(): void {
    const now = Date.now();
    const maxAge = 5 * 60 * 1000; // 5 minutes

    for (const [sessionId, session] of this.sessions) {
      if (now - session.startTime.getTime() > maxAge) {
        console.log(`🧹 Cleaning up expired session: ${sessionId}`);
        this.closeSession(sessionId);
      }
    }
  }
}

// Singleton instance
export const progressTracker = new ProgressTracker();

// Nettoyer les sessions expirées toutes les minutes
setInterval(() => {
  progressTracker.cleanupExpiredSessions();
}, 60000); 