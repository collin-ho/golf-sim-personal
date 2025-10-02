# Upload Wizard Test Fixtures

Test CSVs for validating the upload wizard (§7.2) with DRILL-003 (Wedge Control Combine).

## Files

### ✅ `wedge_combine_perfect_30.csv`
**Purpose:** Ideal happy path  
**Contents:** Exactly 30 shots in clean order (10 LW @ 80yd, 10 SW @ 100yd, 10 GW @ 115yd)  
**Expected behavior:** Auto-detect all 3 clubs, suggest perfect mapping, allow immediate save

---

### ⚠️ `wedge_combine_33_warmups.csv`
**Purpose:** Extra warm-up shots  
**Contents:** 33 total shots - 3 warm-up SW shots (1-3), then proper 30 shots (4-33)  
**Expected behavior:**
- Warning: "Expected 30 shots, found 33"
- Auto-detect suggests shots 4-33
- User can manually select which shots to include

---

### ⚠️ `wedge_combine_28_incomplete.csv`
**Purpose:** Incomplete drill (missing shots)  
**Contents:** 28 shots total - 10 LW, 10 SW, only 8 GW (missing 2)  
**Expected behavior:**
- Warning: "GW target expects 10 shots, found 8"
- Allow partial completion (mark as incomplete session)
- Or prompt to add more GW shots

---

### ⚠️ `wedge_combine_wrong_club.csv`
**Purpose:** Wrong club in mix  
**Contents:** 30 shots - 10 LW, 10 SW, 10 PW (should be GW)  
**Expected behavior:**
- Warning: "Drill expects LW/SW/GW, found PW"
- Highlight PW shots in preview
- User can either: (1) skip PW target, (2) override club labels, (3) select different drill

---

### 🔀 `wedge_combine_mixed_order.csv`
**Purpose:** Random club sequence (real-world scenario)  
**Contents:** 30 shots shuffled - SW, LW, GW, SW, LW, etc. in random order  
**Expected behavior:**
- Auto-detect groups shots by club type
- Suggest ranges: "Shots 1,4,8,11,14,17,20,23,26,29 = SW"
- Show club-grouped preview with shot numbers

---

### 📝 `sw_only_partial.csv`
**Purpose:** Single club partial drill  
**Contents:** Only 10 SW shots  
**Expected behavior:**
- Auto-detect SW → 100yd target
- Mark LW and GW targets as "No data"
- Allow saving as partial session
- Show warning: "2 of 3 targets unmapped"

---

## Testing Checklist

Upload wizard should handle:
- [x] Perfect 30-shot upload (fixture created)
- [x] Extra warm-up shots with selection (fixture created)
- [x] Incomplete drill with warnings (fixture created)
- [x] Wrong club detection (fixture created)
- [x] Mixed/shuffled shot order (fixture created)
- [x] Partial drill (single club) (fixture created)
- [ ] Multiple CSVs for one session (manual test)
- [ ] Outlier detection in preview (test with existing data)
- [ ] Club label override in UI (manual test)

## Real-World Use Cases

1. **Quick practice session:** Use `sw_only_partial.csv` - just working on one club
2. **Full combine baseline:** Use `wedge_combine_perfect_30.csv` - monthly assessment
3. **Interrupted session:** Use `wedge_combine_28_incomplete.csv` - ran out of balls
4. **Pre-round warmup:** Use `wedge_combine_33_warmups.csv` - extra swings at start
5. **Club experimentation:** Use `wedge_combine_wrong_club.csv` - testing PW instead of GW
