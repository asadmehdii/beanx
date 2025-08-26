import fs from 'fs';
import path from 'path';
import { AIDecision } from '../aiDecisionLogic.js';

// Simple in-memory metrics store
const metrics = {
  aiValidation: {
    total: 0,
    accepted: 0,
    rejected: 0,
    borderline: 0,
    hardBlocks: 0,
    processingTimeMs: [] as number[],
    errors: 0,
    framesCounts: [] as number[],
  }
};

// Log file paths
const LOG_DIR = path.join(process.cwd(), 'logs');
const AI_VALIDATION_LOG = path.join(LOG_DIR, 'ai-validation.log');
const METRICS_LOG = path.join(LOG_DIR, 'metrics.json');

// Ensure log directory exists
if (!fs.existsSync(LOG_DIR)) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
}

/**
 * Log AI validation details to file
 */
export function logAIValidation(
  videoId: number,
  brandId: number,
  decision: AIDecision,
  details: Record<string, any>
): void {
  const timestamp = new Date().toISOString();
  const logEntry = {
    timestamp,
    videoId,
    brandId,
    decision: decision.decision,
    borderline: decision.borderline,
    score: decision.score,
    hardBlockFlags: decision.hardBlockFlags,
    reason: decision.reason,
    ...details
  };
  
  // Append to log file
  fs.appendFileSync(
    AI_VALIDATION_LOG,
    JSON.stringify(logEntry) + '\n',
    { flag: 'a' }
  );
  
  // Update metrics
  metrics.aiValidation.total++;
  
  if (decision.decision === 'accepted') {
    metrics.aiValidation.accepted++;
  } else {
    metrics.aiValidation.rejected++;
  }
  
  if (decision.borderline) {
    metrics.aiValidation.borderline++;
  }
  
  if (decision.hardBlockFlags.length > 0) {
    metrics.aiValidation.hardBlocks++;
  }
  
  // Add processing time if available
  if (details.processingTimeMs) {
    metrics.aiValidation.processingTimeMs.push(details.processingTimeMs);
  }
  
  // Add frames count if available
  if (details.framesCount) {
    metrics.aiValidation.framesCounts.push(details.framesCount);
  }
  
  // Save metrics periodically (every 10 validations)
  if (metrics.aiValidation.total % 10 === 0) {
    saveMetrics();
  }
}

/**
 * Log an error in the AI validation pipeline
 */
export function logAIValidationError(
  videoId: number,
  brandId: number,
  error: Error | string,
  details?: Record<string, any>
): void {
  const timestamp = new Date().toISOString();
  const errorMessage = error instanceof Error ? error.message : error;
  const stackTrace = error instanceof Error ? error.stack : undefined;
  
  const logEntry = {
    timestamp,
    videoId,
    brandId,
    error: errorMessage,
    stackTrace,
    ...details
  };
  
  // Append to log file
  fs.appendFileSync(
    AI_VALIDATION_LOG,
    JSON.stringify(logEntry) + '\n',
    { flag: 'a' }
  );
  
  // Update metrics
  metrics.aiValidation.errors++;
  
  // Save metrics
  saveMetrics();
}

/**
 * Save metrics to file
 */
function saveMetrics(): void {
  try {
    // Calculate averages
    const avgProcessingTime = metrics.aiValidation.processingTimeMs.length > 0
      ? metrics.aiValidation.processingTimeMs.reduce((a, b) => a + b, 0) / metrics.aiValidation.processingTimeMs.length
      : 0;
    
    const avgFramesCount = metrics.aiValidation.framesCounts.length > 0
      ? metrics.aiValidation.framesCounts.reduce((a, b) => a + b, 0) / metrics.aiValidation.framesCounts.length
      : 0;
    
    // Prepare metrics for saving
    const metricsToSave = {
      ...metrics,
      aiValidation: {
        ...metrics.aiValidation,
        avgProcessingTimeMs: Math.round(avgProcessingTime),
        avgFramesCount: Math.round(avgFramesCount * 10) / 10,
        // Don't save the raw arrays
        processingTimeMs: metrics.aiValidation.processingTimeMs.length,
        framesCounts: metrics.aiValidation.framesCounts.length,
      },
      lastUpdated: new Date().toISOString()
    };
    
    // Save to file
    fs.writeFileSync(
      METRICS_LOG,
      JSON.stringify(metricsToSave, null, 2),
      { flag: 'w' }
    );
  } catch (error) {
    console.error('❌ Error saving metrics:', error);
  }
}

/**
 * Get current metrics
 */
export function getMetrics(): Record<string, any> {
  // Calculate averages
  const avgProcessingTime = metrics.aiValidation.processingTimeMs.length > 0
    ? metrics.aiValidation.processingTimeMs.reduce((a, b) => a + b, 0) / metrics.aiValidation.processingTimeMs.length
    : 0;
  
  const avgFramesCount = metrics.aiValidation.framesCounts.length > 0
    ? metrics.aiValidation.framesCounts.reduce((a, b) => a + b, 0) / metrics.aiValidation.framesCounts.length
    : 0;
  
  return {
    aiValidation: {
      total: metrics.aiValidation.total,
      accepted: metrics.aiValidation.accepted,
      rejected: metrics.aiValidation.rejected,
      borderline: metrics.aiValidation.borderline,
      hardBlocks: metrics.aiValidation.hardBlocks,
      errors: metrics.aiValidation.errors,
      avgProcessingTimeMs: Math.round(avgProcessingTime),
      avgFramesCount: Math.round(avgFramesCount * 10) / 10,
    },
    lastUpdated: new Date().toISOString()
  };
}

/**
 * Print metrics to console
 */
export function printMetrics(): void {
  const currentMetrics = getMetrics();
  console.log('📊 AI Validation Metrics:');
  console.log(JSON.stringify(currentMetrics, null, 2));
}

// Initialize metrics from file if exists
try {
  if (fs.existsSync(METRICS_LOG)) {
    const savedMetrics = JSON.parse(fs.readFileSync(METRICS_LOG, 'utf8'));
    
    // Restore metrics (but not the arrays)
    metrics.aiValidation.total = savedMetrics.aiValidation.total || 0;
    metrics.aiValidation.accepted = savedMetrics.aiValidation.accepted || 0;
    metrics.aiValidation.rejected = savedMetrics.aiValidation.rejected || 0;
    metrics.aiValidation.borderline = savedMetrics.aiValidation.borderline || 0;
    metrics.aiValidation.hardBlocks = savedMetrics.aiValidation.hardBlocks || 0;
    metrics.aiValidation.errors = savedMetrics.aiValidation.errors || 0;
    
    console.log('📊 Loaded AI validation metrics from file');
  }
} catch (error) {
  console.error('❌ Error loading metrics:', error);
} 