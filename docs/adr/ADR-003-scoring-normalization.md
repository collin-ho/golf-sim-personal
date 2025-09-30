# ADR-003: Scoring Normalization and Ring System

**Date:** 2025-09-30  
**Status:** Accepted  
**Refs:** Blueprint §2, Appendix D

## Context

Different drills have different target distances and point scales. We need a consistent way to:
- Compare performance across drills
- Track improvement over time
- Generate composite "combine" scores

## Decision

### Ring-Based Proximity Scoring

#### Base Rings (at 100 yards)
- **Ring 1:** ≤ 8 ft → 5 points
- **Ring 2:** ≤ 15 ft → 3 points
- **Ring 3:** ≤ 25 ft → 2 points
- **Outside:** > 25 ft → 0 points

#### Distance Scaling
Rings scale with √distance to account for sub-linear dispersion growth:
```
ring_ft(distance) = base_ft * sqrt(distance / 100)
```
Clamped to [6 ft, 40 ft] to prevent extreme values.

#### Normalization to 0–100
Each drill session produces:
1. **Raw points:** Sum of all shot scores
2. **Max possible:** shots × 5
3. **Normalized score:** `100 * (raw_points / max_possible)`

### Bonus Gates (Optional)

#### Trajectory Window
- Multiplier: 1.0 if hit, 0.9 if near, 0.8 if miss
- Requires: launch/spin in club-specific windows
- Skip if windows undefined or fields unavailable

#### Strike Quality
- Multiplier: 1.0 if hit, 0.9 if miss
- Requires: impact H/V in range AND smash ≥ threshold
- Skip if impact fields unavailable (GC3)

### Composite Weights
Per-shot score combines:
```
composite = 100 * [
  w_r * (ring_points / 5) +
  w_s * startline_score +
  w_c * curvature_score
] * trajectory_multiplier * strike_multiplier
```

Default weights: `(w_r, w_s, w_c) = (0.7, 0.2, 0.1)`

## Consequences

### Positive
- Consistent 0–100 scale across all drills
- Intuitive (higher is better)
- Graceful degradation when optional fields missing
- Scales fairly with distance

### Negative
- More complex than simple averaging
- Requires documentation for users to understand scaling

## Alternatives Considered

1. **Fixed rings for all distances** - Rejected; unfair at short/long distances
2. **Linear scaling** - Rejected; doesn't match real dispersion patterns
3. **Percentile-based** - Rejected; requires large baseline dataset

## Validation Tests Required

- [ ] Unit test: 100 yd, 8 ft miss → 5 points
- [ ] Unit test: 120 yd with √scaling
- [ ] Unit test: Full session normalization
- [ ] Edge case: All misses → 0 score
- [ ] Edge case: All perfect → 100 score

## References
- Blueprint §2: Game Model
- Blueprint Appendix D: Targeting & Accuracy Algorithms
- Pelz dispersion research (validates √ scaling)
