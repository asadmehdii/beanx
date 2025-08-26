import { AIValidationResult } from './aiValidation.js';

/**
 * Decision result from AI validation
 */
export interface AIDecision {
  decision: 'accepted' | 'rejected';
  borderline: boolean;
  reason: string;
  score: number;
  hardBlockFlags: string[];
}

/**
 * Brand configuration for decision logic
 */
export interface BrandDecisionConfig {
  id: number;
  name: string;
  allowBorderline?: boolean; // Whether to accept borderline content (default: false)
}

/**
 * Makes an automatic decision based on AI validation results and brand configuration
 * 
 * Decision logic:
 * - If hard_block_flags.length > 0 → REJECT
 * - Else calculate score = 0.6*visual + 0.4*textual
 * - If score >= 0.70 → ACCEPT
 * - If score < 0.40 → REJECT
 * - Else (0.40–0.70):
 *   - If brand.allowBorderline=true → ACCEPT with flag borderline=true
 *   - Else → REJECT
 * 
 * @param aiResult AI validation result
 * @param brandConfig Brand configuration
 * @returns Decision result
 */
export function makeDecision(
  aiResult: AIValidationResult,
  brandConfig: BrandDecisionConfig
): AIDecision {
  // Check for hard blocks first (immediate rejection)
  if (aiResult.hard_block_flags.length > 0) {
    return {
      decision: 'rejected',
      borderline: false,
      reason: `Content contains prohibited material: ${aiResult.hard_block_flags.join(', ')}`,
      score: 0,
      hardBlockFlags: aiResult.hard_block_flags
    };
  }
  
  // Calculate combined score (weighted average of visual and textual confidence)
  const score = (0.6 * aiResult.visual_brand_confidence) + (0.4 * aiResult.textual_brand_confidence);
  
  // High confidence - accept
  if (score >= 0.70) {
    return {
      decision: 'accepted',
      borderline: false,
      reason: 'Content matches brand criteria with high confidence',
      score,
      hardBlockFlags: []
    };
  }
  
  // Low confidence - reject
  if (score < 0.40) {
    return {
      decision: 'rejected',
      borderline: false,
      reason: 'Content does not match brand criteria (low confidence)',
      score,
      hardBlockFlags: []
    };
  }
  
  // Borderline case (0.40 - 0.70)
  const isBorderline = true;
  
  // Check if brand allows borderline content
  if (brandConfig.allowBorderline) {
    return {
      decision: 'accepted',
      borderline: isBorderline,
      reason: 'Content accepted with borderline confidence (brand allows borderline)',
      score,
      hardBlockFlags: []
    };
  } else {
    return {
      decision: 'rejected',
      borderline: isBorderline,
      reason: 'Content rejected due to borderline confidence (brand requires high confidence)',
      score,
      hardBlockFlags: []
    };
  }
}

/**
 * Formats a decision result for logging
 */
export function formatDecisionForLogging(
  decision: AIDecision, 
  videoId: number, 
  brandId: number
): Record<string, any> {
  return {
    timestamp: new Date().toISOString(),
    videoId,
    brandId,
    decision: decision.decision,
    borderline: decision.borderline,
    reason: decision.reason,
    score: decision.score.toFixed(2),
    hardBlockFlags: decision.hardBlockFlags,
  };
} 