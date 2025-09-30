/**
 * Scoring Engine - Main Orchestrator
 * Refs: Blueprint §2, Appendix D, ADR-003
 */

import { scoreProximity, calculateSessionMetrics } from './accuracy';
import { evaluateAllQualityGates } from './quality-gates';
import { detectOutliers } from './outliers';
import type { DrillRules } from '@/schemas/zod/drill';

export interface ShotInput {
  shot_number: number;
  club: string;
  carry_yd: number;
  offline_yd: number;
  total_spin_rpm?: number | null;
  smash?: number | null;
  launch_deg?: number | null;
  peak_height_yd?: number | null;
}

export interface TargetInput {
  start_shot: number;
  end_shot: number;
  target_yd: number;
}

export interface ShotScore {
  shot_number: number;
  target_yd: number;
  proximity: {
    depth_err: number;
    lat_err: number;
    radial_err: number;
    radial_err_ft: number;
  };
  ring_index: number;
  ring_points: number;
  quality_gates: Array<{
    metric: string;
    value: number | null;
    in_range: boolean;
    bonus_earned: number;
  }>;
  total_bonus: number;
  final_score: number; // ring_points * (1 + total_bonus)
  outlier_flags: Array<{
    metric: string;
    value: number;
    flag_reason: string;
  }>;
}

export interface SessionScore {
  session_id: string;
  drill_id: string | null;
  per_shot_scores: ShotScore[];
  summary: {
    total_points: number;
    max_possible: number;
    normalized_score: number; // 0-100
    shots_scored: number;
    bias: { depth_mean: number; lateral_mean: number };
    precision: { radial_std: number };
    outlier_count: number;
  };
}

/**
 * Find target for a shot based on shot number
 */
function findTargetForShot(shot_number: number, targets: TargetInput[]): TargetInput | null {
  return targets.find(t => shot_number >= t.start_shot && shot_number <= t.end_shot) || null;
}

/**
 * Score a complete session
 * Main entry point for scoring engine
 */
export function scoreSession(
  session_id: string,
  shots: ShotInput[],
  targets: TargetInput[],
  drillRules: DrillRules
): SessionScore {
  const per_shot_scores: ShotScore[] = [];
  const proximity_results = [];

  // Score each shot
  for (const shot of shots) {
    // Find target for this shot
    const target = findTargetForShot(shot.shot_number, targets);
    
    if (!target) {
      console.warn(`⚠️  No target found for shot ${shot.shot_number} - skipping`);
      continue;
    }

    // Calculate proximity and ring score
    const proximityResult = scoreProximity(
      shot.carry_yd,
      shot.offline_yd,
      target.target_yd,
      drillRules.scoring.rings_ft,
      drillRules.scoring.points
    );

    proximity_results.push(proximityResult);

    // Evaluate quality gates
    const qualityResult = evaluateAllQualityGates(
      {
        club: shot.club,
        spin_rpm: shot.total_spin_rpm,
        smash: shot.smash,
        launch_deg: shot.launch_deg,
        peak_height_yd: shot.peak_height_yd,
        carry_yd: shot.carry_yd,
      },
      drillRules.quality_gates as any
    );

    // Detect outliers
    const outliers = detectOutliers({
      club: shot.club,
      spin_rpm: shot.total_spin_rpm,
      smash: shot.smash,
      launch_deg: shot.launch_deg,
      carry_yd: shot.carry_yd,
    });

    // Calculate final shot score
    const final_score = proximityResult.ring_points * (1 + qualityResult.total_bonus);

    per_shot_scores.push({
      shot_number: shot.shot_number,
      target_yd: target.target_yd,
      proximity: {
        depth_err: proximityResult.depth_err,
        lat_err: proximityResult.lat_err,
        radial_err: proximityResult.radial_err,
        radial_err_ft: proximityResult.radial_err_ft,
      },
      ring_index: proximityResult.ring_index,
      ring_points: proximityResult.ring_points,
      quality_gates: qualityResult.gates.map(g => ({
        metric: g.metric,
        value: g.value,
        in_range: g.in_range,
        bonus_earned: g.bonus_earned,
      })),
      total_bonus: qualityResult.total_bonus,
      final_score,
      outlier_flags: outliers.map(f => ({
        metric: f.metric,
        value: f.value,
        flag_reason: f.flag_reason,
      })),
    });
  }

  // Calculate session metrics
  const total_points = per_shot_scores.reduce((sum, s) => sum + s.final_score, 0);
  
  // Max possible: num_shots * 5 points * (1 + max_bonus)
  const max_bonus = Object.values(drillRules.quality_gates || {}).reduce(
    (sum: number, gate: any) => sum + (gate.weight || 0),
    0
  );
  const max_possible = per_shot_scores.length * 5 * (1 + max_bonus);
  
  const normalized_score = max_possible > 0 ? (total_points / max_possible) * 100 : 0;

  const session_metrics = calculateSessionMetrics(proximity_results);
  const outlier_count = per_shot_scores.filter(s => s.outlier_flags.length > 0).length;

  return {
    session_id,
    drill_id: drillRules.id,
    per_shot_scores,
    summary: {
      total_points,
      max_possible,
      normalized_score: Math.round(normalized_score * 10) / 10, // Round to 1 decimal
      shots_scored: per_shot_scores.length,
      bias: {
        depth_mean: Math.round(session_metrics.bias.depth_mean * 10) / 10,
        lateral_mean: Math.round(session_metrics.bias.lateral_mean * 10) / 10,
      },
      precision: {
        radial_std: Math.round(session_metrics.precision.radial_std * 10) / 10,
      },
      outlier_count,
    },
  };
}
