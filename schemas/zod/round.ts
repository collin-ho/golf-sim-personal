import { z } from "zod";

/**
 * Zod schema for round shot data (from fsx_round_export.js)
 * Headers are already normalized by the scraper
 */
export const zRoundShot = z.object({
  // Session metadata
  session_id: z.string().nullable().optional(),
  session_course: z.string().nullable().optional(),
  session_date: z.string().nullable().optional(),
  session_par: z.number().int().min(54).max(90).nullable().optional(),
  session_tees: z.string().nullable().optional(),
  
  // Hole context
  hole: z.number().int().min(1).max(18),
  hole_par: z.number().int().min(3).max(5).nullable().optional(),
  hole_score: z.number().nullable().optional(), // FSX decimal scores (e.g., 5.1, 4.4) - ADR-004
  auto_putt_strokes: z.number().int().min(0).nullable().optional(),
  
  // Shot identifiers
  shot: z.number().int().positive(),
  shot_id: z.union([z.string(), z.number()]).nullable().optional().transform(val => 
    val === null || val === undefined || val === '' ? null : String(val)
  ),
  
  // Club & result
  club: z.string(),
  result: z.string().nullable().optional(), // Fairway, Green, Rough, etc.
  
  // Distance & direction
  carry_yd: z.number(),
  total_yd: z.number(),
  offline_yd: z.number(), // +R / -L
  
  // Ball flight
  ball_speed_mph: z.number().nullable().optional(),
  launch_deg: z.number().nullable().optional(),
  total_spin_rpm: z.number().nullable().optional(),
  back_spin_rpm: z.number().nullable().optional(),
  side_spin_rpm: z.number().nullable().optional(),
  push_pull_deg: z.number().nullable().optional(),
  descent_deg: z.number().nullable().optional(),
  peak_height_yd: z.number().nullable().optional(),
  
  // Club data
  club_speed_mph: z.number().nullable().optional(),
  club_speed_impact_mph: z.number().nullable().optional(),
  smash: z.number().nullable().optional(),
  aoa_deg: z.number().nullable().optional(),
  club_path_deg: z.number().nullable().optional(),
});

export type RoundShot = z.infer<typeof zRoundShot>;

/**
 * Round metadata
 */
export const zRound = z.object({
  id: z.string().optional(),
  user_id: z.string(),
  course: z.string().nullable(),
  date: z.string().or(z.date()),
  tees: z.string().nullable().optional(),
  slope: z.number().int().nullable().optional(),
  rating: z.number().nullable().optional(),
  weather_json: z.record(z.any()).nullable().optional(),
});

export type Round = z.infer<typeof zRound>;

/**
 * Round hole summary
 */
export const zRoundHole = z.object({
  id: z.string().optional(),
  round_id: z.string(),
  hole: z.number().int().min(1).max(18),
  par: z.number().int().min(3).max(5).nullable().optional(),
  yardage: z.number().int().nullable().optional(),
  score: z.number().int().nullable().optional(),
  putts: z.number().int().nullable().optional(),
  penalties: z.number().int().default(0),
  fir: z.boolean().nullable().optional(), // Fairway in regulation
  gir: z.boolean().nullable().optional(), // Green in regulation
});

export type RoundHole = z.infer<typeof zRoundHole>;
