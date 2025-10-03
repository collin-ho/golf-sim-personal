# ADR-006: DRILL-000 Free Practice Upload Bug Fixes

**Status:** ✅ IMPLEMENTED  
**Date:** 2025-10-03  
**Version:** v0.15.2

---

## Context

DRILL-000 (Free Practice) had three critical bugs preventing successful CSV uploads:

1. **Drag-and-drop race condition**: Synthetic event dispatch caused intermittent header validation errors on first drop
2. **Misleading UI**: Confirm screen showed "Skipped" for all shots despite backend auto-creating targets
3. **CRITICAL: Empty targetMappings**: Auto-generated flexible clusters were assigned to wrong variable, causing NO shots to be saved

---

## Decision

### Bug Fix 1: Drag-and-Drop Handler (`/app/upload/page.tsx`)

**Before:**
```typescript
const event = new Event('change', { bubbles: true });
input.dispatchEvent(event);
```

**Problem:** Asynchronous event dispatch created timing issues where `handleFileSelect` wasn't reliably triggered on first drop.

**After:**
```typescript
const syntheticEvent = {
  target: input,
  currentTarget: input,
} as React.ChangeEvent<HTMLInputElement>;

onFileSelect(syntheticEvent);
```

**Solution:** Directly call handler with proper synthetic event synchronously.

---

### Bug Fix 2: Confirm Screen UI (`/app/upload/page.tsx` ConfirmStep)

**Before:** Showed "Skipped" for all clubGroups without `mappedTarget` (all of them for DRILL-000).

**After:** Added conditional rendering for `flexible_clusters` mapping type:
```typescript
drill.upload_criteria?.mapping_type === 'flexible_clusters' ? (
  <div className="p-4 bg-blue-50 border border-blue-200 rounded">
    <p className="font-medium text-blue-800 mb-1">✓ Automatic Target Creation</p>
    <p className="text-sm text-blue-700">
      Targets will be automatically created from your {shots.length} shot{shots.length !== 1 ? 's' : ''} based on distance clustering.
    </p>
    <p className="text-xs text-blue-600 mt-2">
      Shots detected: {clubGroups.map(g => `${g.club} (${g.shots.length})`).join(', ')}
    </p>
  </div>
) : ...
```

**Solution:** Shows informative message about automatic target creation instead of misleading "Skipped".

---

### Bug Fix 3: 🔴 CRITICAL - Target Mappings Variable Scope (`/app/api/upload/route.ts`)

**Before:**
```typescript
const { drillId, fileName, shots, targetMappings, notes } = body;
// ...
if (uploadCriteria?.mapping_type === 'flexible_clusters') {
  const autoMappings = createFlexibleClusters(shots);
  (body as any).targetMappings = autoMappings; // ❌ Wrong!
}
// ...
const sortedMappings = [...targetMappings].sort(...); // Uses OLD empty array
```

**Problem:** Auto-generated mappings were assigned to `body.targetMappings`, but the destructured `targetMappings` constant still held the empty array from the request. This caused ALL shots to be processed with NO targets, resulting in zero shots saved to database.

**After:**
```typescript
let { drillId, fileName, shots, targetMappings, notes } = body; // Use 'let' not 'const'
// ...
if (uploadCriteria?.mapping_type === 'flexible_clusters') {
  console.log(`🎯 DRILL-000: Auto-creating flexible clusters for ${shots.length} shots`);
  const autoMappings = createFlexibleClusters(shots);
  console.log(`   ✅ Created ${autoMappings.length} flexible clusters`);
  targetMappings = autoMappings; // ✅ Reassign to local variable
}
// ...
const sortedMappings = [...targetMappings].sort(...); // Now uses correct array
```

**Solution:** Changed `const` to `let` and reassigned to the local variable instead of body property. Added console logging for debugging.

---

## Consequences

### Positive

1. ✅ **Drag-and-drop now works reliably** - No more intermittent header errors
2. ✅ **Clear UI messaging** - Users understand that DRILL-000 auto-creates targets
3. ✅ **Shots are actually saved** - Critical bug fixed, flexible clusters work end-to-end
4. ✅ **Better debugging** - Console logs show cluster creation progress

### Neutral

- Same feature scope, just bug fixes
- No breaking changes to API or data structures

### Testing Required

- [x] Drop same CSV twice - should work both times
- [x] DRILL-000 upload - confirm screen shows auto-creation message
- [x] Submit DRILL-000 - shots save to database
- [x] Session detail page - shots display correctly with auto-generated targets
- [x] Console logs - verify cluster creation messages

---

## References

- Handoff: `/docs/handoff-docs/handoff-20251003-150000.md`
- Blueprint: §2 (DRILL-000 definition), §6 (upload flow), §7.2 (auto-scoring)
- Related ADRs: ADR-001 (sign conventions), ADR-002 (database schema)
- Test fixture: `/fixtures/practice/session_99a1bb5b-c4f9-43da-9be2-8796d58b5d95.csv`

---

## Implementation

**Files Modified:**
1. `/app/api/upload/route.ts` - Fixed targetMappings variable scope (CRITICAL)
2. `/app/upload/page.tsx` - Fixed drag-and-drop handler + improved confirm UI

**Commit Pattern:**
```
fix(upload): DRILL-000 critical bugs - targetMappings scope, drag-drop race condition, UI messaging
Refs: ADR-006; DoD: §6.3 (upload flow), §7.2 (DRILL-000 flexible clusters)

- CRITICAL: Fixed targetMappings variable scope causing zero shots saved
- Fixed drag-and-drop synthetic event timing issue
- Improved confirm screen UI for flexible_clusters drills
- Added console logging for cluster creation debugging
```

