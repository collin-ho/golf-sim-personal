# DRILL-000 (Free Practice) Test Fixtures

Test CSVs for validating DRILL-000 (Free Practice) with flexible cluster mapping.

## Files

### 🎯 `free_practice_mixed_clubs.csv`
**Purpose:** Mixed clubs at different distances
**Contents:** 15 shots - 5 PW @ ~125yd, 5 SW @ ~120yd, 5 LW @ ~115yd
**Expected behavior:**
- Auto-clusters into 3 targets: ~115yd (LW), ~120yd (SW), ~125yd (PW)
- Creates 3 session targets automatically
- No scoring (DRILL-000)

---

### 🏌️ `free_practice_warmups.csv`
**Purpose:** Shots with warmup patterns that should be filtered
**Contents:** 20 SW shots - first 3 are warmup outliers (88-102yd), then 17 consistent shots (118-124yd)
**Expected behavior:**
- Auto-clusters into 2 targets: ~95yd (warmups) and ~121yd (main session)
- User should manually exclude the first 3 warmup shots
- Main cluster should have 17 shots around 121yd target

---

## Testing Checklist

DRILL-000 should handle:
- [x] Mixed clubs at different distances (fixture created)
- [x] Warmup/outlier shot detection (fixture created)
- [ ] Single club multiple distances
- [ ] Very scattered distances (no clear clusters)
- [ ] Large number of shots (>50)

## Real-World Use Cases

1. **Range session:** Hit balls with different clubs at various distances
2. **Warmup filtering:** Exclude initial practice swings from analysis
3. **Database building:** Accumulate raw practice data over time</contents>
</xai:function_call">Created file fixtures/practice/wizard/free_practice_README.md.
