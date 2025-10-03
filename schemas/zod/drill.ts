import { z } from "zod";

/**
 * Drill scoring rules schema
 * Supports both ring-based and gate-based scoring
 */
export const zDrillScoring = z.union([
  // Traditional ring-based scoring
  z.object({
    rings_ft: z.array(z.number()).min(1),
    points: z.array(z.number()).min(2),
  }),
  // Gate-based scoring for driver accuracy
  z.object({
    type: z.literal("gate_based"),
    gate_width_yd: z.number().positive(),
    min_carry_yd: z.number().positive(),
    base_points: z.number().positive(),
    insufficient_power_points: z.number().nonnegative(),
    outside_gate_points: z.number().nonnegative(),
    precision_bonus_multiplier: z.number().positive(),
    precision_window_yd: z.number().positive(),
  }),
]);

export const zDrillRules = z.object({
  id: z.string().regex(/^DRILL-\d{3}$/),
  version: z.string().default("1.0.0"),
  status: z.enum(["draft", "active", "deprecated"]).default("active"),
  name: z.string().min(1),
  description: z.string().optional(),
  distances_yd: z.array(z.number().positive()).min(1).nullable(),
  shots_per_distance: z.number().int().positive().nullable(),
  scoring: zDrillScoring.nullable(),
  windows: z.record(z.any()).nullable().optional(),
  fairway_width_yd: z.number().nullable().optional(),
  aim_line_deg: z.number().default(0),
  notes: z.string().optional(),
  quality_gates: z.record(z.any()).nullable().optional(), // Quality gate configs (Appendix F)
  upload_criteria: z.record(z.any()).optional(), // Upload wizard criteria (v0.8.0)
});

export type DrillRules = z.infer<typeof zDrillRules>;

/**
 * Drill registry entry
 */
export const zDrillRegistryEntry = z.object({
  id: z.string(),
  name: z.string(),
  path: z.string(),
  status: z.enum(["draft", "active", "deprecated"]),
  skills: z.array(z.string()),
});

export const zDrillRegistry = z.object({
  version: z.string(),
  drills: z.array(zDrillRegistryEntry),
});

export type DrillRegistry = z.infer<typeof zDrillRegistry>;
