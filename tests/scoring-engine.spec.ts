import { describe, it, expect } from 'vitest';
import { scoreSession } from '../lib/scoring/scoring-engine';
import drill004 from '../drills/DRILL-004.json';

describe('Scoring Engine - DRILL-004 Driver Gate', () => {
  it('should score driver gate drill correctly', () => {
    // Sample shots for driver gate drill (235, 260, 285, 310 yards, 3 shots each)
    const shots = [
      // 235yd target (shots 1-3)
      { shot_number: 1, club: '1W', carry_yd: 230, offline_yd: 5, total_spin_rpm: 2800, smash: 1.45, launch_deg: 10.5 },
      { shot_number: 2, club: '1W', carry_yd: 237, offline_yd: -3, total_spin_rpm: 2900, smash: 1.48, launch_deg: 11.2 },
      { shot_number: 3, club: '1W', carry_yd: 233, offline_yd: 8, total_spin_rpm: 2750, smash: 1.42, launch_deg: 10.8 },

      // 260yd target (shots 4-6)
      { shot_number: 4, club: '1W', carry_yd: 255, offline_yd: -5, total_spin_rpm: 3000, smash: 1.50, launch_deg: 11.5 },
      { shot_number: 5, club: '1W', carry_yd: 263, offline_yd: 12, total_spin_rpm: 2850, smash: 1.46, launch_deg: 11.0 },
      { shot_number: 6, club: '1W', carry_yd: 257, offline_yd: -8, total_spin_rpm: 2950, smash: 1.49, launch_deg: 11.3 },

      // 285yd target (shots 7-9)
      { shot_number: 7, club: '1W', carry_yd: 280, offline_yd: 15, total_spin_rpm: 3100, smash: 1.52, launch_deg: 11.8 },
      { shot_number: 8, club: '1W', carry_yd: 287, offline_yd: -10, total_spin_rpm: 3050, smash: 1.51, launch_deg: 11.6 },
      { shot_number: 9, club: '1W', carry_yd: 283, offline_yd: 6, total_spin_rpm: 3080, smash: 1.53, launch_deg: 11.7 },

      // 310yd target (shots 10-12)
      { shot_number: 10, club: '1W', carry_yd: 305, offline_yd: -12, total_spin_rpm: 3200, smash: 1.55, launch_deg: 12.0 },
      { shot_number: 11, club: '1W', carry_yd: 313, offline_yd: 18, total_spin_rpm: 3150, smash: 1.54, launch_deg: 11.9 },
      { shot_number: 12, club: '1W', carry_yd: 307, offline_yd: 3, total_spin_rpm: 3180, smash: 1.56, launch_deg: 12.1 }
    ];

    // Create targets based on drill configuration
    const targets = [
      { start_shot: 1, end_shot: 3, target_yd: 235 },
      { start_shot: 4, end_shot: 6, target_yd: 260 },
      { start_shot: 7, end_shot: 9, target_yd: 285 },
      { start_shot: 10, end_shot: 12, target_yd: 310 }
    ];

    const result = scoreSession('test-session-004', shots, targets, drill004 as any);

    // Basic validation
    expect(result.session_id).toBe('test-session-004');
    expect(result.drill_id).toBe('DRILL-004');
    expect(result.per_shot_scores).toHaveLength(12);
    expect(result.summary.shots_scored).toBe(12);

    // Check that each shot has the correct target assigned
    expect(result.per_shot_scores[0].target_yd).toBe(235);
    expect(result.per_shot_scores[3].target_yd).toBe(260);
    expect(result.per_shot_scores[6].target_yd).toBe(285);
    expect(result.per_shot_scores[9].target_yd).toBe(310);

    // Check scoring is within expected ranges
    expect(result.summary.total_points).toBeGreaterThan(0);
    expect(result.summary.normalized_score).toBeGreaterThanOrEqual(0);
    expect(result.summary.normalized_score).toBeLessThanOrEqual(100);

    // Check max possible calculation for gate-based scoring with lateral bonuses
    // 12 shots * (3 * 1.33 lateral_bonus * 1.2 precision_bonus) * (1 + 0.15 quality_bonus) = 12 * 4.788 * 1.15 = 66.0744
    expect(result.summary.max_possible).toBeCloseTo(66.0744, 2);
  });

  it('should validate drill structure', () => {
    expect(drill004.id).toBe('DRILL-004');
    expect(drill004.name).toBe('Driver Gate');
    expect(drill004.distances_yd).toEqual([235, 260, 285, 310]);
    expect(drill004.shots_per_distance).toBe(3);
    expect(drill004.scoring.type).toBe('gate_based');
    expect(drill004.scoring.gate_width_yd).toBe(30);
    expect(drill004.scoring.min_carry_yd).toBe(235);
    expect(drill004.scoring.base_points).toBe(3);
    expect(drill004.scoring.precision_bonus_multiplier).toBe(1.2);
    expect(drill004.upload_criteria.mapping_type).toBe('sequential_distances');
    expect(drill004.upload_criteria.total_shots).toBe(12);
  });

  it('should handle gate-based scoring with lateral bonuses correctly', () => {
    // Test that the drill uses gate-based scoring
    expect(drill004.scoring.type).toBe('gate_based');

    // Test scoring with different scenarios including lateral bonuses
    const testCases = [
      // Perfect center split (0 offline) - should get 33% lateral bonus
      { shot: { carry_yd: 235, offline_yd: 0 }, expected_range: [3.99, 4.01], precision_bonus: true, description: 'perfect center split' },
      // Good split (5 yards offline) - should get ~22% lateral bonus
      { shot: { carry_yd: 250, offline_yd: 5 }, expected_range: [3.65, 3.67], precision_bonus: false, description: 'good center split' },
      // Edge of gate (14 yards offline) - should get ~2% lateral bonus
      { shot: { carry_yd: 240, offline_yd: 14 }, expected_range: [3.06, 3.08], precision_bonus: true, description: 'edge of gate' },
      // Inside gate, insufficient power
      { shot: { carry_yd: 220, offline_yd: 5 }, expected_range: [0.99, 1.01], precision_bonus: false, description: 'insufficient power' },
      // Outside gate
      { shot: { carry_yd: 250, offline_yd: 20 }, expected_range: [0, 0], precision_bonus: false, description: 'outside gate' },
    ];

    testCases.forEach(({ shot, expected_range, precision_bonus, description }, index) => {
      const shots = [{ shot_number: 1, club: '1W', ...shot, total_spin_rpm: 2800, smash: 1.45, launch_deg: 10.5 }];
      const targets = [{ start_shot: 1, end_shot: 1, target_yd: 235 }];

      const result = scoreSession(`test-gate-${index}`, shots, targets, drill004 as any);

      const gatePoints = result.per_shot_scores[0].gate_result?.gate_points || 0;
      expect(gatePoints).toBeGreaterThanOrEqual(expected_range[0]);
      expect(gatePoints).toBeLessThanOrEqual(expected_range[1]);

      expect(result.per_shot_scores[0].gate_result?.precision_bonus).toBe(precision_bonus);
      expect(result.per_shot_scores[0].gate_result?.in_gate).toBe(Math.abs(shot.offline_yd) <= 15);
      expect(result.per_shot_scores[0].gate_result?.sufficient_power).toBe(shot.carry_yd >= 235);
    });
  });
});
