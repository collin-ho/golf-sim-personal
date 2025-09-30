# ADR-001: Sign Conventions and Units

**Date:** 2025-09-30  
**Status:** Accepted  
**Refs:** Blueprint §3

## Context

FSX Play exports use directional notation in headers (e.g., `L-/R+`, `out-in-/in-out+`) that must be consistently interpreted throughout the application. Different golf apps use different conventions, creating potential for confusion.

## Decision

We adopt the following sign conventions matching FSX Play's native format:

### Lateral/Offline Direction
- **Positive (+)** = Right of target
- **Negative (−)** = Left of target
- Field: `offline_yd`
- FSX header: `"Offline (yds L-/R+)"`

### Push/Pull (Start Direction)
- **Positive (+)** = Right of target line (push)
- **Negative (−)** = Left of target line (pull)
- Field: `push_pull_deg`
- FSX header: `"Push/Pull (deg L-/R+)"`

### Club Path
- **Positive (+)** = In-to-out
- **Negative (−)** = Out-to-in
- Field: `club_path_deg`
- FSX header: `"Club Path (deg out-in-/in-out+)"`

### Face Angle
- **Positive (+)** = Open (relative to target)
- **Negative (−)** = Closed (relative to target)
- Field: `face_to_target_deg`
- FSX header: `"Face to Target (deg closed-/open+)"`

### Angle of Attack
- **Positive (+)** = Up (for driver/woods/hybrids)
- **Negative (−)** = Down (for irons/wedges)
- Field: `aoa_deg`
- FSX header: `"Angle of Attack (deg)"`

### Units
- **Distances:** Yards (yd)
- **Angles:** Degrees (deg)
- **Spin:** Revolutions per minute (rpm)
- **Speed:** Miles per hour (mph)
- **Time:** ISO 8601 UTC

### Peak Height
- FSX exports in **yards** via `"Peak Height (yds)"`
- Stored as `peak_height_yd` in yards
- Convert to feet only for UI display if needed

## Consequences

### Positive
- Matches FSX native format exactly
- No sign flipping required during import
- Reduces cognitive load when comparing app to FSX UI
- Clear documentation for future contributors

### Negative
- Differs from some golf analytics conventions (e.g., TrackMan uses opposite lateral signs)
- Must document clearly in UI tooltips

## Alternatives Considered

1. **Flip signs to match TrackMan** - Rejected because it adds conversion complexity and potential bugs
2. **Use absolute values only** - Rejected because directional bias is critical for pattern analysis

## References
- Blueprint §3: Data & Metrics Contract
- Practice CSV samples: `golf-data/54d_50d_baseline.csv`, `golf-data/58d_baseline.csv`
