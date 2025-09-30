import { z } from "zod";

/**
 * Zod schema for practice shot data (normalized from FSX CSV)
 * Matches the column mapping defined in schemas/json/practice-column-map.json
 */
export const zPracticeShot = z.object({
  // Core identifiers
  shot_number: z.number().int().positive(),
  club: z.string().min(1),
  club_type: z.string().optional(),
  ts: z.string().datetime().or(z.string()), // ISO 8601 or MM/DD/YYYY format

  // Ball flight data
  ball_speed_mph: z.number().nullable().optional(),
  launch_deg: z.number().nullable().optional(),
  total_spin_rpm: z.number().nullable().optional(),
  back_spin_rpm: z.number().nullable().optional(),
  side_spin_rpm: z.number().nullable().optional(),
  
  // Distance & direction
  carry_yd: z.number(),
  total_yd: z.number().nullable().optional(),
  offline_yd: z.number(), // +R / -L
  push_pull_deg: z.number().nullable().optional(), // Start direction: +R / -L
  peak_height_yd: z.number().nullable().optional(),
  descent_deg: z.number().nullable().optional(),
  
  // Club data
  club_speed_mph: z.number().nullable().optional(),
  club_speed_impact_mph: z.number().nullable().optional(),
  smash: z.number().nullable().optional(),
  aoa_deg: z.number().nullable().optional(), // Angle of attack
  club_path_deg: z.number().nullable().optional(), // +in-out / -out-in
  
  // Impact/face data (GC3 always zero)
  face_to_target_deg: z.number().nullable().optional(), // +open / -closed
  lie_deg: z.number().nullable().optional(), // +toe up / -toe down
  loft_deg: z.number().nullable().optional(),
  face_impact_h_mm: z.number().nullable().optional(), // +heel / -toe
  face_impact_v_mm: z.number().nullable().optional(), // +high / -low
  closure_rate_dps: z.number().nullable().optional(),
});

export type PracticeShot = z.infer<typeof zPracticeShot>;

/**
 * Raw CSV row schema (before normalization)
 * Used for parsing FSX exports with original headers
 */
export const zPracticeShotRaw = z.record(z.string(), z.any());

/**
 * Session target definition
 * Maps shot ranges to specific targets for accuracy scoring
 */
export const zSessionTarget = z.object({
  id: z.string().optional(),
  session_id: z.string(),
  start_shot: z.number().int().positive(),
  end_shot: z.number().int().positive(),
  target_yd: z.number().positive(),
  aim_line_deg: z.number().default(0),
  width_yd: z.number().nullable().optional(),
});

export type SessionTarget = z.infer<typeof zSessionTarget>;
