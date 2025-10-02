# ADR-004: Decimal Hole Scores for FSX Round Data

**Date:** 2025-10-01  
**Status:** Accepted  
**Refs:** Blueprint §13 M3, Appendix E

---

## Context

FSX Play simulator calculates hole scores with decimal precision (e.g., 5.1, 4.4, 3.7) rather than traditional integer golf scores. This appears in the FSX scorecard table and represents their scoring algorithm that may include:
- Partial penalties for lie quality
- Distance adjustments
- Simulation-specific scoring rules

Our current Prisma schema defines `RoundHole.score` as `Int?`, which truncates decimals:
- FSX shows: 5.1 → Database stores: 5 ❌
- FSX shows: 4.4 → Database stores: 4 ❌
- Total: 78.5 → Database shows: 71 ❌

## Decision

**Change `RoundHole.score` from `Int?` to `Float?`** to preserve FSX's decimal scoring.

**Update scraper** (`/tools/fsx_round_export.js`) to extract actual scores from scorecard table rather than calculating from shot count.

**Update importer** to use scraped `hole_score` if available, fallback to calculated (shots + putts) for backwards compatibility.

## Consequences

### Positive
- ✅ Accurate representation of FSX scoring system
- ✅ Total score matches FSX display exactly (78.5)
- ✅ Preserves simulator's penalty/adjustment logic
- ✅ Backwards compatible (can still calculate if score not scraped)

### Negative
- ⚠️ Non-standard for traditional golf (scores are always integers in real golf)
- ⚠️ Requires database migration for existing rounds
- ⚠️ UI must handle decimal display (already using Float elsewhere, not an issue)

### Migration Impact
- Existing rounds with `score` will be preserved (Int auto-casts to Float)
- No data loss
- Migration is backwards compatible

## Alternatives Considered

**1. Round to nearest integer:**
- Pros: Traditional golf scoring
- Cons: Loses FSX's precision, total won't match (78.5 → 78 or 79?)

**2. Store in separate field (scoreDecimal):**
- Pros: Keeps both
- Cons: Confusing, unnecessary complexity

**3. Calculate from shots+putts (current approach):**
- Pros: Simple
- Cons: Doesn't match FSX's actual score, loses penalty logic

## Implementation

1. Update `prisma/schema.prisma`: `RoundHole.score Int? → Float?`
2. Create migration: `pnpm db:migrate -n "decimal_hole_scores"`
3. Update scraper to extract scorecard table scores
4. Update importer to use `hole_score` from CSV
5. Update Zod schema: `hole_score: z.number()` (not `.int()`)
6. Display with 1 decimal place in UI: `score.toFixed(1)`

---

**Approved for implementation per Blueprint §9 and Implementation Manual §2.**

