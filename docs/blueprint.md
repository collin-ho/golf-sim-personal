# FSX Practice App — Project Blueprint (v0.4)

> Single source of truth for scope, decisions, interfaces, and Definition‑of‑Done. Keep this in `/docs/blueprint.md`. All commits and PRs reference section IDs and task IDs from this document.

---

## 0) How to use this blueprint

**Principles**
- Interfaces first. Every feature has a contract (schema, formula, API) before code.
- Decisions are recorded once (ADR). Commits reference them.
- Each section has a **Definition of Done (DoD)** checklist.

**IDs & references**
- **ADR-###**: Architecture Decision Record
- **TASK-###**: Work items derived from this doc
- **DRILL-###**: Drill template definition
- **SCHEMA-###**: Data/validation schema

**Commit message pattern**
```
[type]: [scope] – [what]
Refs: TASK-012, ADR-003; DoD: §6.3-§6.5
```
Examples:
- `feat: upload – parse FSX CSV and map to shots; Refs: TASK-014, SCHEMA-002; DoD: §6.3`
- `chore: docs – add DRILL-002 (Driver Gate); Refs: ADR-005`

**PR template requirement**
- Links to: section(s) touched, tasks, ADRs
- Checklist: contracts updated, tests added, UI states covered


### 0.1 Blueprint‑as‑Code for Cursor/LLM
**Goal:** Make this document and its companions machine‑actionable so your Cursor agent can safely add drills/features and keep contracts in sync.

**Repo structure (LLM‑aware)**
```
/docs/blueprint.md              ← this file (source of truth)
/docs/adr/ADR-###.md            ← decision records
/drills/DRILL-###.json          ← one JSON per drill (rules)
/drills/index.json              ← registry of all drills
/schemas/json/*.schema.json     ← JSON Schemas (shots, session_targets, drill_rules)
/schemas/zod/*.ts               ← Zod equivalents used at runtime
/fixtures/practice/*.csv        ← practice session CSVs
/fixtures/rounds/*.csv          ← round CSVs
/hardware_profiles/*.json       ← launch monitor configs (e.g., gc3.json)
/tests/*.spec.ts                ← unit/contract tests
/prisma/schema.prisma           ← database schema
docker-compose.yml              ← local PostgreSQL setup
.env.example                    ← environment template
.env                            ← local config (gitignored)
```

**Registries**
- `drills/index.json` is the canonical list used by UI menus and validation. The LLM must update it when adding a drill.
- Optional future: `skills/index.json` for skill taxonomy if we expand beyond §2.

**Machine‑readable IDs & checklists**
- All checklists use explicit anchors (e.g., `DOD-§2-1`) so an agent can tick them and reference in commits.
- All JSON files carry a `version` field for semver and a `status` field: `"draft"|"active"|"deprecated"`.

**LLM guardrails**
- The agent may only change contracts by: (1) updating schema files, (2) adding ADRs explaining why, and (3) updating this blueprint sections.
- Commits must include references to section IDs, SCHEMAs, DRILL IDs, and ADR IDs (pattern in §0).

**How the agent adds things (high level)**
- **New drill** → create `/drills/DRILL-XYZ.json` from template (§16), add to `/drills/index.json`, add tests, update §2 skill mapping if needed.
- **New feature** → add an RFC block in §7 page spec, add tasks in §13, add ADR if contracts change.

**Validation gate**
- `npm run test` must validate schemas + run scoring tests before merge.


---

## 1) Vision & Scope

**Objective**
- Build a personal training platform that ingests FSX Play session CSVs and turns them into actionable drills, scores, and long‑term improvement insights.

**Non‑Goals (for MVP)**
- No live simulator control; no real‑time swing video ingestion; no multi‑user team features.

**Success Metrics**
- Time to insight: upload → scored session in < 30s
- Repeatability: same drill, same scoring rules across weeks
- Trend clarity: 4‑week rolling medians visible for each skill

**Scope ladder**
- **MVP**: Upload CSV → tag targets → score drills → dispersion & proximity charts → trends → monthly combine report
- **v1.0**: On‑course round quick‑log, trajectory window scoring, badges/XPs, review generator
- **v1.1**: Environmental normalization, auto‑import from folder, share/export PDF

**DoD §1**
- [ ] Written goals/non‑goals reviewed
- [ ] MVP/v1.0/v1.1 features enumerated as TASKs

---

## 2) Game Model (skills, drills, scoring)

**Skill taxonomy**
- SKILL-01 Wedge Distance Control
- SKILL-02 Approach Proximity (100–180 yd)
- SKILL-03 Start‑Line Control (Face/Path)
- SKILL-04 Strike Quality (Impact/Smash/AoA)
- SKILL-05 Driver Dispersion
- SKILL-06 Speed Efficiency

**Drill template contract (DRILL rules JSON)**  
`SCHEMA-001`
```json
{
  "id": "DRILL-001",
  "name": "Wedge Ladder",
  "description": "3–5 distances, 3–5 balls each; score by radial rings",
  "distances_yd": [60, 75, 90, 105, 120],
  "shots_per_distance": 3,
  "scoring": {
    "rings_ft": [8, 15, 25],
    "points": [5, 3, 2, 0]
  },
  "lateral_sign": "+R/-L",
  "environment": { "altitude_ft": null, "temp_f": null },
  "windows": null,
  "fairway_width_yd": null,
  "aim_line_deg": 0
}
```

**Scoring model (normalized)**
- Proximity points per shot → sum → scaled 0–100 per drill
- Bonus gates: trajectory window hit (+1) and strike‑box hit (+1) when defined
- Combine scores: weighted average of drill scores

**DoD §2**
- [ ] DRILL rules JSON for at least 4 drills (Wedge Ladder, Approach Combine, Driver Gate, Start‑Line 10)
- [ ] Score function specs (inputs/outputs) and unit tests defined (TASK‑02x)

---

## 3) Data & Metrics Contract

**Units & sign conventions**
- Distances: yards. Angles: degrees. Spin: rpm. Time: ISO 8601 UTC.
- Lateral/Offline: **+R / −L** (FSX header shows `L-/R+`). Push/Pull (start dir): **+R / −L**.
- **Peak height**: FSX provides `Peak Height (yds)`; we store as `peak_height_yd` in yards (convert to ft only for display if needed).

**Key derived metrics**
- Depth error: `depth_err = carry_yd − target_yd`
- Lateral error: `lat_err = offline_yd`
- Radial error: `sqrt(depth_err^2 + lat_err^2)`
- Bias vector (mean depth_err, mean lat_err); Precision (stddev of radial, or covariance ellipse area)
- Face‑to‑Path: `face_to_target_deg − club_path_deg` (degrees)
- Trajectory window hit: launch/spin between [min,max] for club
- Strike hit: face impact H/V within rectangle AND smash ≥ threshold

**Validation**
- Angle bounds: −20°..+20° typical; clip/outlier flags beyond
- Carry range per club: guardrails; mark improbable values

**Schemas**
- `SCHEMA-002 shots` (parsed from CSV)
```json
{
  "session_id": "uuid",
  "shot_number": 1,
  "club": "PW",
  "ball_speed_mph": 120.4,
  "club_speed_mph": 84.3,
  "launch_deg": 26.1,
  "total_spin_rpm": 8500,
  "side_spin_rpm": -120,
  "back_spin_rpm": 8450,
  "carry_yd": 115.2,
  "total_yd": 118.9,
  "offline_yd": -6.4,
  "peak_height_yd": 29.0,
  "descent_deg": 45.0,
  "aoa_deg": -5.2,
  "club_path_deg": -1.0,
  "face_to_target_deg": 0.5,
  "face_impact_h_mm": -3,
  "face_impact_v_mm": 4,
  "smash": 1.43,
  "ts": "2025-09-28T17:24:31Z"
}
```

**DoD §3**
- [ ] Zod/TS types for `shots`, `session_targets`, `drill_rules`
- [ ] Formula test vectors and expected outputs


**Null/Zero field policy (FSX variations)**
- Treat a column as **Unavailable** for a session if **all rows** are blank/`0`/`0.0` after trim. Mark it in `sessions.env_json.unavailable_fields`.
- Per‑row blanks are allowed; metrics depending on missing inputs are skipped for that shot (no penalty, just omitted from that metric’s denominator).
- Scores degrade gracefully: if inputs for a skill are Unavailable, that skill’s score is omitted from the session and annotated in the UI.

**Required vs Optional fields (MVP)**
- **Required (ingest fails without):** `shot_number`, `club`, `carry_yds`, `offline_yds` (or `push_pull_deg` as lateral proxy), `ts`.
- **Strongly recommended:** `ball_speed_mph`, `club_speed_mph`, `launch_deg`, `spin_rpm`, `total_yds`.
- **Optional (enable more scoring):** `sidespin_rpm`, `peak_yds`, `descent_deg`, `aoa_deg`, `club_path_deg`, `face_to_target_deg`, `impact_h_mm`, `impact_v_mm`, `eff_smash`, `club_speed_at_impact_mph`.

**Always‑zero fields for your hardware profile (mark Unavailable automatically)**
- `face_to_target_deg`, `lie_deg`, `loft_deg`, `impact_h_mm`, `impact_v_mm`, `closure_rate_deg_per_s`.

**Fallbacks**
- If `offline_yds` missing but `push_pull_deg` present, lateral error ≈ `tan(push_pull_deg) * carry_yds` (small‑angle ok). Flag as `approximate`.
- If `face_to_target_deg` or `club_path_deg` missing → Start‑Line skill uses start direction variance only; Face‑to‑Path is `NA`.
- If impact fields missing → Strike Quality disabled.

**Outlier handling**
- Mark outlier shots (beyond 3σ for carry or |offline| > 80 yd) but **do not delete**; provide toggle to include/exclude in scoring.

**Schema notes**
- All optional numeric fields accept `null` and are excluded from dependent metric calculations.
- Add `source_column` metadata map in `sessions.env_json` so we can trace CSV headers used for each field.

**DoD §3 (amended)**
- [ ] DOD-§3-1: Zod/JSON Schemas mark optional vs required fields per above
- [ ] DOD-§3-2: Parser annotates `unavailable_fields` when columns are all blank/zero
- [ ] DOD-§3-3: Unit tests cover fallbacks and NA behavior


---

## 4) Architecture

**Stack**
- Next.js (App Router) + Tailwind + shadcn/ui
- API routes (REST) + Zod validation
- Postgres + Prisma
- Clerk for auth
- Recharts for viz

**Development Environment**
- **Local Database:** Docker Compose with PostgreSQL 16 Alpine
  - Container: `fsx-practice-db`
  - Database: `fsx_practice`
  - Port: `5432`
  - Credentials: `fsx_user` / `fsx_dev_password`
  - Persistent volume: `postgres_data`
- **Database Tools:** Prisma Studio (visual DB browser at `localhost:5555`)
- **Configuration:** `/docker-compose.yml` + `.env` files

**Deployment Options**
- Production: Vercel Postgres, Supabase, or any PostgreSQL provider
- Staging: Same as local (Docker) or cloud provider

**Data flow**
1) Upload CSV → server parses → `shots`
2) Tag targets/segments → `session_targets`
3) Score per drill → `scores`, update `skill_history`

**Scoring Engine Architecture**
- `/lib/scoring/accuracy.ts` - Radial error calculation, ring assignment with √ scaling
- `/lib/scoring/quality-gates.ts` - Quality gate evaluation vs. Appendix F reference
- `/lib/scoring/outliers.ts` - Outlier detection and flagging
- `/lib/scoring/scoring-engine.ts` - Main orchestrator (inputs: shots + targets + drill)

**Background jobs**
- Recompute aggregates when sessions change
- Nightly monthly review generation

**DoD §4**
- [x] Local/dev/prod envs; `.env.example` done
- [x] Docker Compose setup for local Postgres
- [ ] Seed script with fixtures; migrations run

---

## 5) Domain Model (DB & Types)

**Tables (overview)**
- `users(id, email, created_at)`
- `drills(id, name, rules_json)`
- `sessions(id, user_id, drill_id, date, notes, env_json)`
- `session_targets(id, session_id, start_shot, end_shot, target_yards, aim_line_deg, width_yds)`
- `shots(...)` as SCHEMA‑002
- `scores(session_id, drill_id, total_points, normalized_score_0_100, breakdown_json)`
- `skill_history(user_id, skill_id, date, score, notes)`

**Indexes**
- `shots(session_id, shot_number)`; `sessions(user_id, date)`

**DoD §5**
- [x] Prisma schema committed
- [ ] ERD exported to `/docs/erd.png` (optional)

---

## 6) Import & Session Tagging

**Supported input**
- FSX Play practice CSVs (variant A/B)

**Upload UX flow**
- [ ] Drag‑drop CSV → parse preview
- [ ] Select **Drill template** (loads rules)
- [ ] Apply **target mapping** by shot ranges
- [ ] Optional: aim line, fairway width, environment
- [ ] Preview dispersion; highlight outliers
- [ ] Save session → run scoring → show summary

**CLI Import (Current)**
- [x] Practice CSV importer script (`/scripts/import-practice.ts`)
- [x] Column mapping from FSX headers
- [x] Zod validation
- [x] GC3 hardware profile detection
- [ ] Round CSV importer script

**Edge cases**
- [x] Missing fields (handled via nullable Zod schema + hardware profile)
- [ ] Mixed clubs (warning implemented, split not yet)
- [x] Duplicate shot numbers (dedupe via composite key)

**DoD §6**
- [x] Idempotent ingestion (session hash + shot dedupe keys)
- [x] Clear error messages and recovery path (CLI logging)
- [x] Upload wizard UI (drag-drop, preview, mapping, save) - v0.8.0

---

## 7) Feature Specs (pages)

### 7.1 Today / Dashboard ✅ COMPLETE
**Stories**
- As a user, I see my suggested drill and quick upload.
- As a user, I see a modern dashboard with practice and round analytics at a glance.
**Acceptance**
- [x] Upload CTA visible (Train button added, drill selection flow implemented)
- [x] Hamburger menu with sidebar navigation (Dashboard, Practice Sessions, Rounds, Trends*, Settings*)
- [x] Quick stats cards showing practice stats (sessions, balls hit, most used club), rounds stats, recent score
- [x] Recent practice sessions card (last 5) with scores and quick actions
- [x] Recent rounds card (last 5) with FIR%/GIR% stats
- [x] Responsive 2-column grid layout (desktop) that stacks on mobile
- [x] "View All" links to dedicated /sessions and /rounds pages
- [ ] Suggestion algorithm based on weakest 2 skills in last 4 weeks (deferred for v1.1)

### 7.1.1 Weather Hero Card ✅ COMPLETE (v0.19.0)

**Overview:** Apple Weather-inspired personalized dashboard hero card with live weather, time, and drill recommendation.

**Stories**
- As a user, I see a personalized greeting with my name and current time
- As a user, I see live weather conditions for my location displayed as a dynamic background
- As a user, I receive a recommended drill to practice today

**Acceptance**
- [x] Personalized greeting based on time of day ("Good morning/afternoon/evening, [Name]")
- [x] User name display (hardcoded "Collin" for MVP, see Future Enhancements)
- [x] Live weather data from OpenWeatherMap API
- [x] Dynamic gradient background based on weather conditions and time of day
- [x] Current temperature, feels-like, humidity, wind speed
- [x] Weather condition icon and description
- [x] Current time with automatic minute-by-minute updates
- [x] User timezone support (EST/America/New_York for MVP)
- [x] Drill recommendation with name, description, and "Start Training" link
- [x] 10-minute weather data caching to minimize API calls
- [x] Responsive design (mobile + desktop)
- [x] Error handling for weather API failures

**Design Details (Apple Weather Style)**
- **Dynamic Gradients by Condition:**
  - Clear Day: Blue sky gradient (`from-blue-500 via-sky-400 to-blue-600`)
  - Clear Night: Deep indigo/purple gradient (`from-indigo-950 via-purple-950 to-neutral-900`)
  - Cloudy: Gray gradient (`from-gray-500 via-gray-600 to-gray-700`)
  - Rain: Slate/gray gradient (`from-slate-600 via-gray-700 to-slate-800`)
  - Night variations: Darker gradients for all conditions after 8pm
- **Layout:** Single hero card above quick stats
- **Height:** Minimum 240px, auto-expands on mobile
- **Content Grid:** 2-column layout on desktop (weather left, drill right)
- **Glassmorphism:** Frosted glass effect cards (`backdrop-blur-md bg-white/10 border-white/20`)
- **Typography:** Large time display (text-6xl), personalized greeting (text-4xl)

**Technical Implementation**
- **Weather API Route:** `/app/api/weather/route.ts`
  - Server-side proxy for consistent caching
  - Fetches from Open-Meteo API (free, no API key required)
  - 10-minute revalidation cache
  - Maps WMO weather codes to simplified conditions
  - Returns simplified weather object
- **Component:** `/components/WeatherHeroCard.tsx`
  - Client-side React component with state management
  - Auto-refresh weather every 10 minutes
  - Auto-update time every 1 minute
  - Conditional gradient rendering based on weather + time
  - Random drill selection from active drills (excludes DRILL-000)
- **No API Key Required:** Uses Open-Meteo's free public API
  - No rate limits for reasonable use
  - Open source weather data
  - No signup required

**Future Enhancements (post-Clerk auth §11):**
- [ ] Replace hardcoded "Collin" with `user.name` from Clerk profile
- [ ] Replace Chapel Hill, NC with `user.location` (lat/lon) from database
- [ ] Replace EST timezone with `user.timezone` from user preferences
- [ ] User settings page to configure location and timezone
- [ ] Metric/Imperial unit preference

**Future Drill Algorithm (§7.4):**
- [ ] Replace random drill selection with smart recommendation algorithm:
  - Analyze weakest 2 skills from last 4 weeks (rolling median scores)
  - Weight by recency (prioritize skills not practiced recently)
  - Match drill difficulty to user handicap tier (§Appendix G)
  - Consider weather conditions (e.g., don't recommend outdoor drills in rain)
  - Rotate through skill categories to ensure balanced training

**API Reference:**
- **Open-Meteo API:** https://open-meteo.com/en/docs
- **Free Tier:** No API key required, no rate limits for reasonable use
- **Data Source:** Open source weather data (NOAA, DWD, etc.)
- **Weather Codes:** WMO standard weather interpretation codes
- **Coordinates (Chapel Hill, NC):** 35.9132°N, 79.0558°W

**DoD §7.1.1**
- [x] Weather API route implemented with error handling
- [x] WeatherHeroCard component built with Apple-style design
- [x] Dynamic gradients for all weather conditions
- [x] Time and weather auto-refresh
- [x] Random drill recommendation
- [x] All future personalization features documented with TODO comments
- [x] No API key required (using Open-Meteo free API)
- [x] Integrated into dashboard homepage
- [x] Mobile responsive design
- [x] Graceful error handling (weather API failures don't crash page)

### 7.2 Upload & Mapping Wizard ✅ COMPLETE

**Stories**
- As a user, I upload a CSV and see a preview of all shots with clubs and metrics
- As a user, I can select which shots to include (exclude warm-ups or bad data)
- As a user, I can map shot ranges to drill targets interactively
- As a user, I see warnings when shot counts don't match drill expectations

**Acceptance**
- [x] CSV file upload with drag-drop or file picker
- [x] Preview table showing all shots (shot #, club, carry, offline, spin, flags)
- [x] Drill selection dropdown
- [x] Interactive shot-to-target mapping:
  - Auto-detect club groups and suggest shot ranges
  - Manual override via dropdown to assign shots to targets
  - Show warnings: "Expected 10 SW shots, found 12" with validation messages
  - Allow partial mapping (skip targets with no data)
- [x] Validation:
  - Highlight outliers in preview (low spin, extreme launch)
  - Show club mismatch warnings
  - Confirm before saving
- [ ] Live dispersion preview (after mapping) - DEFERRED to v1.1
- [x] Save session with user-confirmed target mappings

**Implementation Details (v0.8.0):**
- Multi-step wizard: Upload → Preview → Select Drill → Map Shots → Confirm → Save
- Clickable step indicators for navigation
- Auto-mapping using drill's `upload_criteria.club_to_target`
- Session created with shots + session_targets in single transaction
- Default user created automatically (until Clerk auth integration)
- Test fixtures in `/fixtures/practice/wizard/` for 6 scenarios

**Real-World Scenarios:**
1. **Extra warm-up shots:** CSV has 33 shots, drill expects 30 → select shots 4-33
2. **Mixed clubs in one file:** CSV has SW + GW only, drill expects LW + SW + GW → map only SW/GW targets
3. **Multiple files for one combine:** Load 3 separate CSVs for LW, SW, GW → combine into single session
4. **Wrong club detected:** User can override club assignments

### 7.3 Session Detail

**MVP (v1) - M2 Milestone**
- [x] Session metadata (date, drill name, club, shot count)
- [x] Score summary card (normalized 0-100, total points, ring breakdown)
- [x] Tour difficulty warning banner ("⚠️ Scored at Tour Pro difficulty" per Appendix G)
- [x] Dispersion scatter plot (shots plotted against target with ring overlays)
- [x] Proximity statistics table (radial error, depth/lateral bias, precision σ)
- [x] Start-line variance stats (if push_pull_deg available)
- [x] Empty/loading/error states

**v1.2 Enhancements** ✅ COMPLETE
- [x] Interactive target filtering (tab navigation per distance/club)
- [x] Visible ring circles on dispersion chart (proper SVG circles)
- [x] Per-target score breakdown and metrics recalculation
- [x] Golf-themed visuals (flag, green boundary, gradient styling)
- [x] Enhanced tooltips (carry, spin, directional data)
- [x] Compact 2-column layout for minimal scrolling

**Deferred to v1.1+**
- [ ] Strike heatmap (face impact H/V visualization)
- [ ] Trajectory window hit-rate (launch/spin vs optimal ranges)
- [ ] Download PNG/PDF of charts
- [ ] Shot-by-shot expandable table with all metrics
- [ ] Outlier toggle (show/hide flagged shots)

### 7.4 Trends
**Acceptance**
- [ ] Rolling 4‑week medians per skill; PR highlights

### 7.5 Combines
**Acceptance**
- [ ] Standardized tests with fixed rules; historical compare

### 7.6 Design System ✅ COMPLETE (v0.17.0 - BLACK/CHARCOAL)

**Overview:** Pure BLACK & CHARCOAL design system inspired by Apple's dark mode aesthetic. Zero color cast, maximum contrast.

**Color Palette (v0.17.0 - Pure Neutrals):**
- **Backgrounds:** Black #000000 (primary), neutral-900 #171717 (cards), neutral-800 #262626 (elevated)
- **Text:** White #ffffff (primary), neutral-50 #fafafa (secondary), neutral-400 #a3a3a3 (tertiary)
- **Borders:** neutral-800 #262626 (subtle), neutral-700 #404040 (default)
- **Accents:** blue-500 (primary), emerald-500 (success), amber-500 (warning), red-500 (danger)

**Contrast Ratios (WCAG AAA Compliant):**
- Primary text (white on black): 21:1
- Secondary text (neutral-50 on black): 19:1
- Tertiary text (neutral-400 on black): 9:1

**Typography:**
- **Font:** Inter (weights 300-700)
- **Hierarchy:** Reduced sizes for data density (2xl → xl for headings)
- **Spacing:** 4px base unit, consistent throughout

**Icon Strategy:**
- **Library:** Lucide React (tree-shakeable, modern)
- **Usage:** Minimal - navigation and essential actions only
  - Navigation: Home, Target, Activity, TrendingUp, Settings
  - Actions: Trash2, ArrowLeft, Calendar, AlertTriangle, FileText
  - No content emojis (removed ⛳, 🏌️, 🎯, 📄, ⏳)
- **Charts:** Custom SVG flag preserved for data visualization

**Navigation:**
- **Sidebar:** Persistent left rail (64px → 240px on hover)
- **Activation:** Mouse hover (no hamburger click)
- **Always visible:** Improves spatial navigation

**Component Patterns:**
- **Cards:** `bg-slate-800 border-slate-700` (subtle borders, no heavy shadows)
- **Buttons:** `rounded-lg`, smooth transitions, emerald/blue accents
- **Tables:** `bg-slate-700/50` headers, slate dividers, hover states
- **Charts:** Transparent backgrounds, slate axis labels, dark-friendly tooltips

**Accessibility:**
- WCAG AA contrast ratios maintained (slate-100 on slate-900)
- Focus states: `ring-2 ring-blue-500`
- Keyboard navigation preserved

**DoD §7**
- [x] Empty/loading/error states designed and implemented for Session Detail page
- [x] Dark mode design system implemented across all pages
- [x] Hover-activated sidebar navigation
- [x] Minimal strategic icon usage (no emoji clutter)
- [x] ADR-005 documenting design decisions
- [ ] Empty/loading/error states for remaining pages (Upload, Rounds, Trends) - mostly complete

---

## 8) Analytics & Reviews

**Events (examples)**
- `upload_completed {rows, duration_ms, drill_id}`
- `session_scored {normalized_score}`
- `combine_completed {score}`

**Monthly Review**
- Auto report: weakest skill(s), drills to repeat, PRs, trend snapshots

**DoD §8**
- [ ] Event dictionary committed; dashboards configured

---

## 9) ADRs & Change Log

**ADR template**
```
ADR-###: Title
Date:
Context:
Decision:
Consequences:
Alternatives:
```

**CHANGELOG**
- v0.19.0: **Weather Hero Card** - Added Apple Weather-inspired personalized dashboard hero card with live weather, time, and drill recommendations. Created `/app/api/weather/route.ts` server-side proxy for Open-Meteo API (10-minute cache, no API key required). Built `/components/WeatherHeroCard.tsx` with dynamic gradients based on weather conditions and time of day (8 different gradient combinations: clear/cloudy/rain/snow × day/night). Features: personalized greeting with user name (hardcoded "Collin"), live weather data (temp, humidity, wind), automatic time updates every minute (EST timezone), random drill recommendation (TODO: algorithm based on weakest skills §7.4). Glassmorphism design with frosted glass effect cards. Maps WMO weather codes to simplified conditions. All future personalization features documented with TODO comments for post-Clerk auth (§11): user.name, user.location, user.timezone, smart drill algorithm. Removed static greeting from header, integrated weather card above quick stats. Refs: §7.1.1, §4 (API), §7.6 (Design System); DoD: §7.1.1.
- v0.17.0: **BLACK/CHARCOAL Redesign** - Complete color system overhaul from slate (blue-tinted) to pure BLACK and CHARCOAL neutral grays. Updated CSS variables and all 25 UI files (app/globals.css + all TSX components). Replaced slate-900/800/700 with pure black (#000000) + neutral-900/800/700 (#171717, #262626, #404040). Zero color cast, maximum contrast (21:1 white on black). Apple-like dark mode aesthetic with WCAG AAA compliance. Sleek, modern, professional. Batch replaced all Tailwind slate classes with neutral equivalents across entire codebase. Refs: §7.6, ADR-005 (v0.17.0 update); DoD: §7.6.
- v0.14.0: **Dark Mode Design System** - Complete UI transformation to dark-first design inspired by Cursor IDE and Claude.ai. Removed all emoji navigation (⛳, 🏌️, 🎯, etc.), replaced with minimal Lucide React icons. Implemented slate color palette (slate-900 backgrounds, slate-100 text, blue/emerald accents). Redesigned sidebar to persistent hover-activated left rail (64px collapsed, 240px expanded). Updated all 25 UI files: pages (dashboard, sessions, rounds, upload), components (all session/round components), charts (dark-compatible tooltips and axis labels). Added CSS variables for design tokens. Professional data analytics aesthetic, golf theming only in visualizations. Refs: §7.6, ADR-005; DoD: §7.6.
- v0.10.1: **DRILL-001 Wedge Ladder Update** - Modified distances from [60, 75, 90, 105, 120] to [40, 50, 60, 70, 85, 100] for more comprehensive short game coverage. Bumped version to 1.2.0.
- v0.10.0: **Shot-level Round Analytics** - Added interactive dispersion charts, proximity statistics, and club filtering to round detail pages. Created RoundDispersionChart, RoundProximityStats, RoundClubTabs, and RoundShotTable components with golf-themed visualizations and performance metrics. Implemented club categorization (Driver, Irons, Wedges) and filtering. Refs: §13 M3, TASK-###; DoD: §7.3 round analytics.
- Keep `CHANGELOG.md` with semver and migration notes

**DoD §9**
- [x] First 3 ADRs added (sign conventions, DB, scoring normalization)
- [x] ADR-004 added (decimal scoring for FSX rounds)
- [x] ADR-005 added (dark mode design system)

---

## 10) Quality & Testing

**Test types**
- Formula units (radial error, ellipse, face‑to‑path)
- Contract tests for CSV variants
- Visual snapshot tests for charts (tolerances)

**Fixtures**
- `/fixtures/fsx_sample_a.csv`, `/fixtures/fsx_sample_b.csv`

**DoD §10**
- [ ] CI pipeline with coverage badge

---

## 11) Security, Privacy, Ops

- Clerk auth; role = owner only
- Local‑only data by default; backups weekly
- PII minimal (email only); data export/delete flow

**DoD §11**
- [x] `.env.example` created
- [ ] Backup/restore tested

---

## 12) Naming & Conventions

- Lateral: +R/−L; angles in degrees
- File structure: `app/`, `lib/`, `server/`, `components/`, `schemas/`, `tests/`, `fixtures/`
- Commit types: feat/fix/chore/docs/refactor/test
- Branches: `feat/*`, `fix/*`

**DoD §12**
- [ ] Linting/formatting config in repo

---

## 13) Roadmap & Work Plan

**Milestone M0 – Contracts** ✅ COMPLETE
- [x] SCHEMA‑001 (Drill rules), SCHEMA‑002 (Shots) created
- [x] DRILL‑001 (Wedge Ladder), DRILL‑002 (Approach Combine) defined
- [x] ADR‑001 (Sign conventions), ADR‑002 (Database), ADR‑003 (Scoring) created
- [x] Prisma schema with full domain model
- [x] Zod validators for practice/round/drill
- [x] Docker Compose + PostgreSQL setup
- [x] Hardware profiles (GC3) defined

**Milestone M1 – Ingest & Score** ✅ COMPLETE
- [x] Practice CSV importer with idempotency
- [x] Column mapping utilities
- [x] Scoring engine (ring-based proximity with quality gates)
- [x] Quality gate reference library (Appendix F)
- [x] Session target mapping (auto-generated from drill definitions)
- [x] Drill loader (JSON → database)
- [x] Round CSV importer with hole grouping
- [x] Upload wizard UI - completed in M2 v0.8.0

**Milestone M2 – Visualize** ✅ COMPLETE
- [x] Session detail page (§7.3) - dispersion scatter, proximity table, stats ✅ COMPLETE
  - [x] Interactive target filtering with tabs
  - [x] Golf-themed dispersion chart with proper SVG rings
  - [x] 2-column compact layout
  - [x] Enhanced tooltips with carry/spin data
- [x] Sessions list page (homepage) - view all practice sessions ✅
- [x] Upload wizard (§7.2) - interactive CSV upload with shot mapping ✅ COMPLETE
  - [x] CSV drag-and-drop upload with proper event handling
  - [x] Shot preview table with selection/deselection
  - [x] Drill selection from database
  - [x] Auto-detect club groups and smart target mapping
  - [x] Validation warnings (shot counts, club mismatches)
  - [x] Confirm step with session summary
  - [x] API route for session creation with shots + targets
  - [x] Clickable step navigation (go back to previous steps)
  - [x] Test fixtures for 6 real-world scenarios

**Milestone M3 – Rounds & Analytics**
- [x] Rounds list page - view all rounds ✅
- [x] Round detail page - hole-by-hole scorecard with stats ✅
- [x] Shot-level round analytics - dispersion charts, proximity stats, club filtering ✅
- [ ] Trends page (§7.4) - rolling 4-week medians (deferred to v1.1)
- [ ] Combines page (§7.5) - historical compare (deferred to v1.1)

**Milestone M3 – Reviews & Gamification**
- [ ] Monthly review generator; XP/badges minimal

---

## 14) GitHub integration (lightweight)

**Commit message**: follow pattern in §0

**PR template**
```
## Summary
What changed and why.

## Sections touched
- §6 Upload, §3 Metrics

## References
- TASK-014, ADR-003

## Checklists
- [ ] Contracts updated
- [ ] Tests added/updated
- [ ] UI empty/loading/error states
```

**Issues**
- Title begins with TASK‑### and references section

---

## 15) LLM Partner (IDE) Setup

**Working prompt snippet**
```
You are coding assistant for the FSX Practice App. Only implement work that aligns with /docs/blueprint.md. Before writing code, read the relevant section(s) and schemas. Ask for the section ID if unclear. Follow naming and units conventions. Never change contracts without updating the blueprint and ADRs.
```

**Usage**
- Start each task by pasting the relevant schema or section into the IDE chat
- Require it to output tests against the provided fixtures

---

## 16) Templates (copy/paste)

**User Story**
```
As a [user], I want [capability], so that [benefit].
Acceptance:
- [ ] ...
```

**Drill Rules JSON (skeleton)**
```json
{
  "id": "DRILL-XXX",
  "name": "",
  "description": "",
  "distances_yd": [],
  "shots_per_distance": 3,
  "scoring": { "rings_ft": [8, 15, 25], "points": [5, 3, 2, 0] },
  "windows": null,
  "fairway_width_yd": null,
  "aim_line_deg": 0
}
```

**Session Target Mapping JSON**
```json
[
  { "start_shot": 1, "end_shot": 10, "target_yards": 100, "aim_line_deg": 0, "width_yds": null }
]
```

**Test Case**
```
Given: target 120 yd, shot carry 114 yd, offline +6 yd
Then: depth_err = -6, lat_err = +6, radial ≈ 8.49 yd, ring = 25 ft (pass)
```

**Release Checklist**
- [ ] Migrations applied
- [ ] ENV checked
- [ ] Backups verified
- [ ] CHANGELOG updated


---

## Appendix A — Drill Registry & Templates

**/drills/index.json (example)**
```json
{
  "version": "1.0.0",
  "drills": [
    { "id": "DRILL-001", "name": "Wedge Ladder", "path": "./DRILL-001.json", "status": "active", "skills": ["SKILL-01"] },
    { "id": "DRILL-002", "name": "Approach Combine", "path": "./DRILL-002.json", "status": "active", "skills": ["SKILL-02"] }
  ]
}
```

**/drills/DRILL-XXX.json (fields)**
```json
{
  "id": "DRILL-XXX",
  "version": "1.0.0",
  "status": "draft",
  "name": "",
  "description": "",
  "distances_yd": [],
  "shots_per_distance": 3,
  "scoring": { "rings_ft": [8, 15, 25], "points": [5, 3, 2, 0] },
  "windows": null,
  "fairway_width_yd": null,
  "aim_line_deg": 0,
  "notes": ""
}
```

**LLM rule:** When adding a drill, the agent **must**: (1) create file from template, (2) append entry to `/drills/index.json`, (3) add tests, (4) update §2 if new skills are referenced.

---

## 16.1) Upload Mapping Strategies (v0.10.1)

**Decision:** Use **Extended Drill-Level Configuration** (Option 1) for upload mapping strategies. Each drill defines its `upload_criteria` with a `mapping_type` field indicating the strategy.

### Strategy Types

#### `club_to_target` (DRILL-003)
**Groups shots by club first, then assigns to fixed targets.**
```json
"upload_criteria": {
  "mapping_type": "club_to_target",
  "club_to_target": {
    "LW": 80,
    "SW": 100,
    "GW": 115
  },
  "shots_per_club": 10
}
```
**Use when:** Drill tests control at specific distances per club (e.g., LW control at 80yd, SW at 100yd).

#### `sequential_distances` (DRILL-001)
**Assigns shots sequentially to distance-ordered targets regardless of club.**
```json
"upload_criteria": {
  "mapping_type": "sequential_distances",
  "total_shots": 18,
  "shots_per_distance": 3
}
```
**Use when:** Drill focuses on distance progression regardless of club used (e.g., wedge ladder from 40-100yd).

### Alternative Options Considered (v0.10.1 Discussion)

#### Option 2: Global Mapping Registry
Create `/lib/upload-mapping-strategies.ts` with predefined strategies. Drills reference: `"mapping_strategy": "sequential_distances"`.

**Pros:** DRY, centralized logic, easy to add new strategies.  
**Cons:** Adds indirection, overkill with 3 drills.

#### Option 3: Hybrid Approach
Keep simple mappings in drill `upload_criteria`, complex ones in registry.

**Decision:** **Option 1** chosen for v0.10.1.
- Current per-drill config works and is clear
- Easy to refactor to Option 2 later if patterns emerge
- Each drill's upload behavior is explicit and testable
- No premature optimization with 3 drills

**Future:** Reconsider Option 2 if >5 drills need similar mapping logic.

---

## Appendix B — LLM Update Protocols (Cursor)

### B.1 Add a Drill
1. Create `DRILL-###.json` from template (§16) and fill fields.
2. Update `/drills/index.json` with id/name/path/status/skills.
3. Add unit tests: scoring against `/fixtures/` with expected totals.
4. Update `CHANGELOG.md` and reference **TASK-###** and **DRILL-###**.
5. If contracts changed, create `docs/adr/ADR-###.md` and update §2.

**Commit format**
```
feat(drills): add DRILL-007 Start-Line 10; Refs: TASK-221, SCHEMA-001; DoD: §2
```

### B.2 Add a Feature
1. Update §7 Feature Specs with user stories & acceptance.
2. Add tasks in §13; open ADR if contracts change.
3. Implement; update tests; update docs & schemas.

**Guardrails**
- Do not modify `/schemas/json` without updating Zod, tests, and ADR.
- Do not remove fields; deprecate via `status` and document migration.

---

## Appendix C — CSV Parsing Rules & Column Map

**Column mapping (Practice CSV)**
Provide a JSON map at `/schemas/json/practice-column-map.json` that normalizes FSX practice session export headers to consistent field names:
```json
{
  "Shot Number": "shot_number",
  "Club Name": "club",
  "Club Type": "club_type",
  "Shot Created Date": "ts",
  "Ball Speed (mph)": "ball_speed_mph",
  "Push/Pull (deg L-/R+)": "push_pull_deg",
  "Launch Angle (deg)": "launch_deg",
  "Back Spin (rpm)": "back_spin_rpm",
  "Side Spin (rpm L-/R+)": "side_spin_rpm",
  "Total Spin (rpm)": "total_spin_rpm",
  "Carry (yds)": "carry_yd",
  "Total Distance (yds)": "total_yd",
  "Offline (yds L-/R+)": "offline_yd",
  "Peak Height (yds)": "peak_height_yd",
  "Descent Angle (deg)": "descent_deg",
  "Club Speed (mph)": "club_speed_mph",
  "Club Speed at Impact Location (mph)": "club_speed_impact_mph",
  "Efficiency": "smash",
  "Angle of Attack (deg)": "aoa_deg",
  "Club Path (deg out-in-/in-out+)": "club_path_deg",
  "Face to Target (deg closed-/open+)": "face_to_target_deg",
  "Lie (deg toe down-/toe up+)": "lie_deg",
  "Loft (deg)": "loft_deg",
  "Face Impact Horizontal (mm toe-/heel+)": "face_impact_h_mm",
  "Face Impact Vertical (mm low-/high+)": "face_impact_v_mm",
  "Closure Rate (deg/sec)": "closure_rate_dps"
}
```

**Note**: These exact headers are from confirmed FSX Play practice session CSV exports. Field names normalized to match round export format for consistency.

**Idempotency**
- Session hash = SHA256 of (filename + rowcount + checksum of key columns). Store in `sessions.env_json.session_hash` and reject duplicates unless `force=true`.

**Hardware profiles**
- Add `/hardware_profiles/gc3.json` with:
```json
{
  "id": "gc3",
  "name": "Bushnell Launch Pro / GC3",
  "always_zero_fields": [
    "face_to_target_deg",
    "lie_deg",
    "loft_deg",
    "face_impact_h_mm",
    "face_impact_v_mm",
    "closure_rate_dps"
  ]
}
```
- Parser merges this with per‑file detection (all‑zero scan) to populate `sessions.env_json.unavailable_fields`.

**Club segmentation**
- If `club` changes within one upload, show a warning and allow split into multiple sessions.

---

## Appendix D — Targeting & Accuracy Algorithms (Practice Only)

> All accuracy metrics below apply **only to Practice sessions** where targets are explicit and environment is normalized. Round analytics use different models (see Appendix E).

### D.1 Coordinates & Sign
- Define a target‑relative plane with **Y** = depth **toward** target (yd), **X** = lateral **right positive** (yd).  
  `depth_err = carry_yd − target_yd`  
  `lat_err = offline_yd`  
  `radial_err = sqrt(depth_err^2 + lat_err^2)`
- **Angle to target**: `theta_err_deg = atan2(lat_err, depth_err) * 180/π` (0° is perfect start along aim line).

### D.2 Dynamic Ring Scoring
- Baseline rings at 100 yd: **[8 ft, 15 ft, 25 ft]**.
- Scale with distance using **sqrt scaling** (dispersion tends to grow sub‑linearly):  
  `ring_ft(distance) = base_ft * sqrt(distance / 100)` (clamp min 6 ft, max 40 ft).
- Convert `radial_err` (yd) to feet and assign points `[5, 3, 2, 0]` for ≤R1, ≤R2, ≤R3, else.

### D.3 Elliptical Accuracy (depth vs lateral weighting)
- Many misses are more costly laterally than long/short. Use an **ellipse metric** for scoring and analytics:
  `elliptical_err = sqrt((depth_err/alpha)^2 + (lat_err/beta)^2)` where `alpha = ring_ft(distance)/3` (ft→yd) and `beta = alpha * lateral_weight` (e.g., `lateral_weight=1.25`).
- Use `elliptical_err` to break ties inside the same ring and to compute precision metrics.

### D.4 Start‑Line & Curvature Controls
- **Start‑Line variance**: use `push_pull_deg` (abs) per shot; score bands: ≤0.5° (full), ≤1.0° (half), >1.0° (zero). If missing, infer lateral via `tan(push_pull) * carry` (already defined in §3).
- **Curvature penalty**: approximate **spin axis** `axis_deg ≈ atan2(sidespin_rpm, backspin_rpm)`; penalize |axis| beyond club‑specific windows. If sidespin/backspin absent, skip.

### D.5 Trajectory & Strike Gates (optional multipliers)
- **Trajectory window hit** (club‑specific launch/spin range) → multiplier 1.00 if hit, 0.9 if near, 0.8 if miss.
- **Strike box** (impact H/V window + smash threshold) → multiplier 1.00 if hit else 0.9. Skip if fields Unavailable.

### D.6 Composite Per‑Shot Score (0–100)
```
ring_points ∈ {0,2,3,5}
startline_score ∈ {0,0.5,1.0}
curvature_score ∈ {0,0.5,1.0}  (skip → 1.0)
multiplier = trajectory_gate * strike_gate  (defaults 1.0)

composite = 100 * [ w_r*(ring_points/5) + w_s*startline_score + w_c*curvature_score ] * multiplier
where (w_r,w_s,w_c) default to (0.7,0.2,0.1); configurable per drill.
```

### D.7 Precision & Bias (session metrics)
- **Bias vector**: `(mean depth_err, mean lat_err)`; **Precision**: `std(radial_err)` and covariance ellipse (σx, σy, ρ); **Ellipse area** `A = π*σx*σy`.
- **Robustness**: Winsorize the top/bottom 5% of `radial_err`; flag outliers (>3σ) but do not drop by default.

### D.8 API (AccuracyEngine)
```
input: shots[], targets[], drill_rules
output: per_shot {radial_err, ring, composite, gates}, per_target summary, session summary {bias, precision, ellipse, score_0_100}
```

---

## Appendix F — Quality Gate Reference Library

**Purpose:** Define club-specific "good shot" ranges for optional quality bonuses and outlier detection. Quality gates are **drill-opt-in** and provide bonuses, never penalties. Outliers are flagged for data quality but don't affect scoring (bad shots already score 0 on proximity).

### F.1 Philosophy

**Quality Gates (Bonuses):**
- Spin, smash, height ratio in optimal range → bonus points
- Missing/unavailable fields → skip gate (no penalty)
- Used for drills testing specific skills (e.g., "solid contact wedges")

**Outlier Flags (Data Quality):**
- Extreme values suggest bad contact or data errors
- Flagged in UI but don't double-penalize score
- Examples: 5° launch (skulled), <3000 rpm wedge (thin), >4500 rpm driver (pop-up)

### F.2 Wedges (PW/GW/SW/LW - 46°-60°)

**Spin Rate (rpm) - Primary Contact Quality Indicator**
```json
{
  "metric": "spin_rpm",
  "club_category": "wedge",
  "tour_benchmark": { "min": 8500, "max": 10500 },
  "scratch_range": { "min": 7000, "max": 11000 },
  "acceptable_range": { "min": 5500, "max": 12000 },
  "flag_below": 5000,
  "flag_above": 13000,
  "notes": "Full swing only. Low spin (<5000) indicates thin/fat/bladed contact. Extremely high spin (>12000) suggests unstable contact or excessive shaft lean."
}
```

**Smash Factor - Contact Efficiency**
```json
{
  "metric": "smash",
  "club_category": "wedge",
  "tour_benchmark": { "min": 1.08, "max": 1.15 },
  "scratch_range": { "min": 0.95, "max": 1.12 },
  "acceptable_range": { "min": 0.88, "max": 1.18 },
  "flag_below": 0.85,
  "flag_above": 1.22,
  "notes": "Wedges have lower max smash than longer clubs due to loft. Centered strikes typically 1.05-1.12."
}
```

**Peak Height Ratio (peak_height_yd / carry_yd)**
```json
{
  "metric": "height_ratio",
  "club_category": "wedge",
  "tour_benchmark": { "min": 0.26, "max": 0.32 },
  "scratch_range": { "min": 0.22, "max": 0.35 },
  "acceptable_range": { "min": 0.18, "max": 0.40 },
  "notes": "Standard trajectory. Punch/flight drills use different ranges. Example: 90 yd carry → 24-28 yd peak is optimal."
}
```

**Launch Angle (deg) - Outlier Detection Only**
```json
{
  "metric": "launch_deg",
  "club_category": "wedge",
  "outlier_only": true,
  "flag_below": 18,
  "flag_above": 42,
  "notes": "Wide range due to loft variation (46°-60°). Only flag extreme outliers suggesting skulled (<18°) or chunked (>42°) shots. DO NOT use as quality gate."
}
```

### F.3 Mid Irons (5i-9i)

**Spin Rate (rpm)**
```json
{
  "metric": "spin_rpm",
  "club_category": "mid_iron",
  "tour_benchmark": { "min": 6500, "max": 7500 },
  "scratch_range": { "min": 5800, "max": 8200 },
  "acceptable_range": { "min": 5000, "max": 9000 },
  "flag_below": 4500,
  "flag_above": 10000,
  "notes": "7-iron tour average ~7000 rpm. Higher lofts (8i/9i) trend toward 7500-8500."
}
```

**Smash Factor**
```json
{
  "metric": "smash",
  "club_category": "mid_iron",
  "tour_benchmark": { "min": 1.33, "max": 1.40 },
  "scratch_range": { "min": 1.28, "max": 1.38 },
  "acceptable_range": { "min": 1.22, "max": 1.42 },
  "flag_below": 1.18
}
```

**Launch Angle (deg) - Outlier Detection Only**
```json
{
  "metric": "launch_deg",
  "club_category": "mid_iron",
  "outlier_only": true,
  "flag_below": 12,
  "flag_above": 28,
  "notes": "Typical range 14-22° for 7i. Only flag extreme outliers."
}
```

### F.4 Driver

**Spin Rate (rpm) - Critical for Distance**
```json
{
  "metric": "spin_rpm",
  "club_category": "driver",
  "tour_benchmark": { "min": 2200, "max": 2900 },
  "scratch_range": { "min": 2000, "max": 3200 },
  "acceptable_range": { "min": 1800, "max": 3600 },
  "flag_above": 4000,
  "notes": "Low spin = more carry. >3500 rpm = ballooning/pop-up. Ideal is high launch + low spin."
}
```

**Launch Angle (deg) - Optimize with Spin**
```json
{
  "metric": "launch_deg",
  "club_category": "driver",
  "tour_benchmark": { "min": 10, "max": 13 },
  "scratch_range": { "min": 9, "max": 15 },
  "acceptable_range": { "min": 7, "max": 17 },
  "flag_below": 6,
  "flag_above": 20,
  "notes": "Modern driver optimization: high launch (12-14°) + low spin (2200-2600) = max distance"
}
```

**Smash Factor - Max Efficiency**
```json
{
  "metric": "smash",
  "club_category": "driver",
  "tour_benchmark": { "min": 1.48, "max": 1.52 },
  "scratch_range": { "min": 1.44, "max": 1.50 },
  "acceptable_range": { "min": 1.40, "max": 1.52 },
  "flag_below": 1.35,
  "notes": "Driver has highest potential smash. Tour pros consistently 1.48-1.50. >1.52 is physically impossible (data error)."
}
```

### F.5 Using Quality Gates in Drills

**Drill definition opts-in to gates:**
```json
{
  "id": "DRILL-001",
  "name": "Wedge Ladder",
  "quality_gates": {
    "spin_rpm": {
      "level": "scratch",
      "weight": 0.10,
      "club_category": "wedge"
    },
    "smash": {
      "level": "scratch",
      "weight": 0.05,
      "club_category": "wedge"
    }
  }
}
```

**Scoring engine:**
1. Looks up `quality_gates.spin_rpm` in Appendix F reference
2. Uses `scratch_range` values
3. If shot spin in range → adds 10% bonus to shot score
4. If field unavailable → skip (no penalty)

### F.6 Flight-Specific Drills (Advanced)

**"Flight Wedge" drill** - Intentionally low trajectory:
```json
{
  "quality_gates": {
    "height_ratio": {
      "custom_range": { "min": 0.15, "max": 0.22 },
      "weight": 0.15,
      "description": "Punch/flight trajectory - lower than standard"
    },
    "spin_rpm": {
      "level": "scratch",
      "weight": 0.05,
      "club_category": "wedge"
    }
  }
}
```

**"High Lob" drill** - Maximum height:
```json
{
  "quality_gates": {
    "height_ratio": {
      "custom_range": { "min": 0.32, "max": 0.42 },
      "weight": 0.15,
      "description": "Maximum height trajectory"
    }
  }
}
```

### F.7 Implementation Notes

**Quality gate evaluation:**
- Gates provide **additive bonuses** to ring score
- Maximum total bonus: +20% (configurable per drill)
- Formula: `shot_score = ring_score * (1.0 + sum_of_gate_bonuses)`

**Outlier handling:**
- Flagged shots displayed with ⚠️ icon in UI
- User can toggle "hide outliers" in analytics
- Outliers still contribute to score (no filtering by default)
- Export outlier list for review

---

## Appendix G — Scoring Calibration & Handicap-Based Difficulty

**Status:** Planned (not yet implemented)  
**Issue:** Current ring sizes (8/15/25 ft at 100 yd) are calibrated to tour-level performance, making scratch/mid-handicap scores appear artificially low even with excellent execution.

### G.1 The Calibration Problem

**Example from baseline testing (6 handicap golfer):**
- Radial precision: 7.7 yd (excellent for skill level)
- Depth bias: -3.5 yd (nearly perfect)
- Lateral bias: -0.5 yd (straight)
- **Score: 47.3/100** ← Feels like failing despite solid performance

**Root cause:** Ring sizes optimized for tour pros (6-8 yd typical precision)

**Current rings (at 100 yd):**
- Ring 1: ≤ 8 ft (2.7 yd) → 5 pts
- Ring 2: ≤ 15 ft (5 yd) → 3 pts
- Ring 3: ≤ 25 ft (8.3 yd) → 2 pts
- Outside: > 8.3 yd → 0 pts

**Result:** Most shots from scratch golfers fall in Ring 3 or outside, despite above-average performance for their skill level.

### G.2 Proposed Solution: Handicap-Based Ring Scaling (Approved Approach)

**Decision:** Implement skill-level ring presets based on handicap index. User sets handicap in profile, drills automatically scale rings appropriately.

**Ring size multipliers by handicap:**
```json
{
  "handicap_tiers": [
    { "tier": "tour_pro", "hdcp_max": -2, "multiplier": 1.0 },
    { "tier": "plus_handicap", "hdcp_min": -1, "hdcp_max": 0, "multiplier": 1.15 },
    { "tier": "scratch", "hdcp_min": 0, "hdcp_max": 2, "multiplier": 1.3 },
    { "tier": "low_single", "hdcp_min": 3, "hdcp_max": 5, "multiplier": 1.5 },
    { "tier": "mid_single", "hdcp_min": 6, "hdcp_max": 9, "multiplier": 1.7 },
    { "tier": "bogey", "hdcp_min": 10, "hdcp_max": 18, "multiplier": 2.2 },
    { "tier": "high_handicap", "hdcp_min": 19, "multiplier": 2.8 }
  ]
}
```

**Scoring formula:**
```
ring_ft(distance, handicap) = base_ft * sqrt(distance / 100) * handicap_multiplier
```

### G.3 Dispersion Benchmarks by Handicap (Research Needed)

**Estimated radial precision (100 yd wedge):**
- Tour pros: 6-8 yd
- Plus handicap: 9-12 yd
- Scratch (0-2): 12-15 yd
- Low single (3-5): 15-18 yd
- Mid single (6-9): 18-22 yd
- Bogey (10-18): 22-30 yd
- High (19+): 30-40+ yd

**Sources to validate:**
- TrackMan Combine percentile data
- Pelz Short Game Bible dispersion research
- Decade Golf scoring system benchmarks
- Lou Stagner / Scott Fawcett analytics
- Arccos/Shot Scope aggregate player data

**Action:** Create TASK for researching and validating these ranges.

### G.4 Implementation Plan (Future ADR Required)

**Phase 1: Research**
- Validate dispersion benchmarks by handicap tier
- Test multipliers with real session data
- Compare to industry scoring systems

**Phase 2: Schema Updates**
- Add `handicap_index` to User model
- Add optional `difficulty_tier` to Drill (override user handicap)
- Create difficulty settings in user profile

**Phase 3: Engine Updates**
- Update scoring engine to apply handicap multipliers
- Re-score existing sessions with new calibration
- Maintain both "raw" (tour) and "calibrated" (handicap-adjusted) scores

**Phase 4: UI Communication**
- Display difficulty level: "Scored at: Mid-Single (6 HDCP)"
- Settings page to adjust handicap
- Toggle between tour-level and handicap-adjusted scores

### G.5 Interim Solution (Current State)

**No code changes for now:**
- Scores remain at tour-level difficulty
- Understood that <50 scores are expected for non-tour players
- UI will communicate: "⚠️ Currently scored at Tour Pro difficulty"

**When implemented:**
- Existing sessions can be recalculated
- Historical tracking of both scoring methods

---

### E.2 Round CSV Format (from fsx_round_export.js)
**Source**: FSX Play web scraper (`/tools/fsx_round_export.js`) produces normalized CSV with these headers:

```csv
session_id,session_course,session_date,hole,hole_par,auto_putt_strokes,shot,shot_id,club,result,carry_yd,total_yd,offline_yd,ball_speed_mph,launch_deg,total_spin_rpm,push_pull_deg,side_spin_rpm,back_spin_rpm,descent_deg,peak_height_yd,club_speed_mph,club_speed_impact_mph,smash,aoa_deg,club_path_deg
```

**Field descriptions**:
- `session_id`: FSX session identifier (encrypted/hashed)
- `session_course`: Course name (often empty if not set in FSX)
- `session_date`: Session date (often empty if not set in FSX)
- `hole`: Hole number (1-18)
- `hole_par`: Par for the hole
- `auto_putt_strokes`: Number of putts auto-assigned by FSX
- `shot`: Shot number within the hole
- `shot_id`: Unique FSX shot identifier
- `club`: Club used (Dr, 3w, 4i, PW, LW, etc.)
- `result`: Landing result (Fairway, Green, Light Rough, Heavy Rough, Bunker, Fringe, Wood, etc.)
- All other fields: Same as practice CSV (already normalized)

**Note**: This format is **already normalized** by the scraper. Headers match practice field names for consistency (e.g., `carry_yd`, `ball_speed_mph`, `smash`). No additional column mapping needed.

### E.3 Course Analytics (separate engine)
- **Fairway & Miss Pattern**: FIR %, lateral bias, start‑line variance (driver/tee shots only).
- **Approach Outcomes**: proximity by bucket (50‑75, 75‑100, …), GIR %, short vs long leave rate.
- **Short Game & Putting**: up‑and‑down %, 3‑putt rate, make rates by distance.
- **(Optional) Strokes‑Gained**: If we add baselines later, compute SG off‑the‑tee, approach, short, putting.

**Note**: No practice targeting logic is applied to round data; engines are fully separated.

### E.4 Round Import Notes
- **Idempotency**: Use `session_id + shot_id` as composite key; if `shot_id` is null, use `hole + shot + club + carry_yd + total_yd + offline_yd` hash
- **Zero/blank handling**: Same policy as practice (mark Unavailable if all-zero; per-row blanks allowed)
- **Missing session metadata**: If `session_course` or `session_date` are empty, prompt user or use filename/import timestamp

---


---

### Change Log (for this document)
- v0.1: Initial blueprint skeleton
- v0.2: Updated Appendix C & E with actual CSV formats from confirmed FSX exports; normalized field names for consistency between practice and round data
- v0.2.1: Added Docker Compose for local PostgreSQL development; documented environment setup in §4
- v0.2.2: Updated DoD checkboxes for M0 (complete), M1 (in progress), §5, §6, §11 to reflect implemented features
- v0.3: Added Appendix F - Quality Gate Reference Library with tour/scratch/acceptable ranges for wedges, irons, driver; established quality gates as bonuses vs outliers as flags
- v0.3.1: Marked M1 scoring engine complete; documented scoring engine architecture in §4
- v0.4: Added Appendix G - Scoring Calibration & Handicap-Based Difficulty; documented ring scaling issue and proposed handicap-tier solution; expanded §7.2 upload wizard requirements with real-world scenarios
- v0.5: M2 started - Implemented Session Detail page (§7.3 MVP complete); split deferred features (strike heatmap, trajectory windows, download) to v1.1+; added proximity stats utilities, API routes, and full UI components with Recharts dispersion chart
- v0.5.1: UI enhancements - Fixed ring breakdown calculation from per_shot scores; added multi-club detection for wedge combines; implemented golf-themed visuals (⛳ flag, green gradients, target markers); fixed chart axis decimal formatting with tickFormatter; improved all stat cards with gradient borders and better number formatting (1 decimal place); added visual hierarchy with emoji icons
- v0.6: Interactive target filtering (§7.3 v1.2) - Added tab navigation per distance/club (reads actual session_targets from DRILL-003: 80/100/115 yd); visible ring circles on dispersion chart using Recharts line scatter; per-target metrics recalculation (proximity stats, start-line, score breakdown); converted session detail to client component with useState for filtering; TargetTabs component with "All Wedges" + per-distance tabs showing club/distance/shot count
- v0.6.1: Bug fixes & UX improvements - Fixed SW/GW tab filtering by renumbering shot indices (proximity calc expects 1-based indices matching target ranges); reordered layout per user preference (tabs/dispersion first, score summary at bottom); proper shot-to-target mapping for filtered views
- v0.6.2: **REVERTED - WRONG APPROACH** - Previous attempt used "nearest target" matching which would reward bad shots. Completely wrong for control drills.
- v0.6.3: **CRITICAL FIX** - Fixed club-to-target mapping for DRILL-003 (§6) - Drills test CONTROL at fixed targets, not proximity to "nearest" target. Implements proper logic: (1) FIXED mapping: LW→80yd, SW→100yd, GW→115yd (from drill definition), (2) Groups shots by club type from CSV, (3) Assigns each club's shot numbers to its DESIGNATED target, (4) Scoring measures deviation from INTENDED target. Example: GW carries 101yd → 14yd SHORT of 115yd target (bad shot), NOT "close to 100yd" (that would reward missing the target). Previous sequential logic (shots 1-10→target 1) failed with reordered shots. New logic reads actual club from CSV and maps to correct fixed target regardless of shot sequence.
- v0.6.4: Rescore utility script (§13) - Created `/scripts/rescore-session.ts` helper to apply target logic updates to existing sessions. Deletes old session_targets and scores, then re-runs scoring with current logic. Added `npm run rescore` command. Usage: `npm run rescore -- --session-id <id> --drill-id <drill>`. Critical for applying v0.6.3 fix to sessions created with old sequential logic. Updated DRILL-003 notes to clarify "FIXED TARGETS" test control. Validated on session cmg6qcns50002ijn7s6s9fbut: SW avg 93.5yd correctly scored against 100yd target (6.5yd short), GW avg 110.5yd against 115yd target (4.5yd short).
- v0.6.5: Compact UI redesign (§7.3 UX) - Reduced padding, font sizes, and spacing across all session detail components for better data density. Changes: (1) Session header: p-8→p-4, text-4xl→text-xl, (2) Target tabs: px-4 py-2→px-3 py-1.5, inline shot counts, (3) Dispersion chart: 500px→350px height, p-6→p-4, (4) Stats cards: p-5→p-3, text-3xl→text-2xl, border-2→border, (5) Score summary: text-7xl→text-5xl, condensed ring labels, (6) **2-column grid layout**: chart left, stats stacked right on desktop (lg:grid-cols-2). Result: Multiple data points visible without scrolling, maintains readability while improving information density per user request.
- v0.6.6: Chart precision & golf realism (§7.3 visuals) - Enhanced dispersion chart readability and context: (1) Thinner lines: ring strokeWidth 2→0.8, strokeDasharray 4→3, (2) Smaller shot dots: r=4 with strokeWidth=1, (3) Added standard green circle (12 yd radius) with semi-transparent fill (#10b98110), (4) Added red flag SVG at target center (pole + triangle flag), (5) Thinner crosshairs (strokeWidth 1, opacity 0.4), (6) Enhanced tooltip: added carry distance and spin RPM to shot hover, (7) Updated legend: smaller icons (w-3 h-3), added green/flag indicators. Result: Professional golf-themed visualization with proper context (green size reference) and better data precision visibility.
- v0.6.7: Chart refinements (§7.3 visuals) - Further precision improvements: (1) Fixed random "}]" text in legend, (2) Ultra-thin scoring rings: strokeWidth 0.5, dash 2 2 for minimal visual clutter, (3) Distinct green boundary: strokeWidth 2.5, solid line (no dash), darker green #047857 to clearly differentiate from scoring rings, (4) Smaller precise dots: r=3, strokeWidth=0.8 for better individual shot visibility. Result: Clear visual hierarchy - green boundary stands out, scoring rings are subtle guides, shots are precise points.
- v0.6.8: **MAJOR FIX** - Proper SVG rings (§7.3 visuals) - Completely rewrote ring rendering: (1) Replaced scatter-plot-line approach with proper SVG circles using custom RingsLayer component, (2) Fixed scaling: maxRadius = greenRadius * 1.3 (focuses view on green area, not outliers at ±21.7 yd), (3) Rings now render as clean SVG circles using Recharts coordinate mapping, (4) Green boundary: solid 2.5px stroke, scoring rings: 0.5px dashed, (5) Dots: r=3, strokeWidth=0.5. Result: Professional chart with 77% of view showing relevant green area instead of empty space. Rings are actual circles, not connected-dot artifacts.
- v0.6.9: Rings rendering fix - Wrapped RingsLayer with Recharts Customized component to properly inject SVG layer into chart render tree. Fixed axis map access using Object.values() for proper coordinate calculation. Removed unused defs block.
- v0.7.0: Final chart scaling & ring visibility (§7.3 visuals) - Chart boundary now matches green boundary (maxRadius = 12 yd, not 15.6 yd): green fills 100% of chart area, no wasted space. Removed redundant green circle (chart bounds = putting surface). Bolder interior rings for visibility: strokeWidth 0.5→1.2, dash 3,2, opacity 0.8 (solid enough to see, subtle enough not to dominate). Result: Clean professional appearance - chart shows exactly the green area, scoring rings are visible guides, shots stand out clearly.
- v0.7.1: **M2 Session Detail COMPLETE** - Marked §7.3 v1.2 complete with all enhancements. Session detail page fully functional with interactive filtering, proper club-to-target mapping (DRILL-003: LW→80yd, SW→100yd, GW→115yd), golf-themed UI, and professional dispersion visualization. Ready for next M2 feature: Upload Wizard (§7.2).
- v0.8.0: **M2 Upload Wizard COMPLETE** (§7.2) - Implemented full 5-step upload wizard: (1) CSV drag-and-drop with proper event handling to prevent browser from opening files, (2) Preview table with shot selection/deselection and outlier warnings, (3) Drill selection from database with drill details, (4) Smart shot-to-target mapping with auto-detection of club groups and auto-mapping via `upload_criteria.club_to_target`, (5) Confirm step with session summary and notes field. Created `/app/upload/page.tsx` (client component with useState), `/app/api/upload/route.ts` (session creation with transaction), `/app/api/drills/route.ts` and `/app/api/drills/[id]/route.ts` (drill endpoints supporting both drillCode and database id lookup). Enhanced DRILL-003 with `upload_criteria` field defining expected clubs, club-to-target mapping, shot counts. Created 6 test fixtures in `/fixtures/practice/wizard/` covering real-world scenarios (perfect 30 shots, extra warmups, incomplete drill, wrong club, mixed order, partial drill). Added clickable step navigation, validation warnings, and proper error handling. Sessions created with default demo user (temporary until Clerk auth). **KNOWN ISSUE**: Session redirect not working yet, manual scoring still required via CLI. **M2 Milestone 100% complete** - all visualize features done. Refs: §7.2, §13 M2, Implementation Manual §1-6.
- v0.8.1: **Shot Renumbering & Tab Order Fix** (§7.2 post-implementation) - Critical fix for mixed-order CSVs: Upload API now renumbers shots sequentially by club group (sorted by target distance) to ensure proper session_target alignment. Example: scrambled input (SW shot 1, LW shot 2, GW shot 3...) gets renumbered to LW: 1-10, SW: 11-20, GW: 21-30. Session detail page now sorts targets by distance before rendering tabs, ensuring consistent LW → SW → GW display order. Fixes issue where mixed-order uploads showed incorrect shot counts per tab and dispersion charts displayed all 30 shots regardless of filter. Preserves original shot numbers in `sessions.envJson.original_shot_numbers` for debugging. Refs: Blueprint v0.6.3 club-to-target mapping, §7.2, §7.3.
- v0.8.2: **Navigation & Session Labels UX** (§7 UX improvements) - Added "Back to Home" link on session detail page for easy navigation. Enhanced session list with richer identifying information: (1) Full timestamp with time ("Sep 30, 2025 at 11:45 PM" instead of just date), (2) Session ID suffix (last 6 chars, e.g., #s6s9fb), (3) Source file name from envJson (e.g., "📁 wedge_combine_perfect_30.csv"), (4) Notes preview (first 60 chars if present), (5) "Not scored" indicator for sessions pending scoring. Enables distinguishing multiple sessions from same day. Refs: §7.1, §7.3 navigation improvements.
- v0.8.3: **Auto-Scoring Integration** (§7.2 completion) - Integrated scoring engine into upload API workflow for immediate session scoring. Upload API now: (1) Creates session + shots + targets in transaction (atomic), (2) Parses `drill.rulesJson` from database to get DrillRules, (3) Calls `scoreSession()` synchronously after transaction commit (~15-30ms overhead), (4) Saves Score record via upsert to `scores` table, (5) Returns scored session data with `normalizedScore` in response. Error handling: Session creation failures return 500; scoring failures save session successfully but return `scored: false` flag (allows manual CLI retry without losing data). Frontend updated to show scoring success message. **Eliminates manual CLI scoring requirement** - complete end-to-end workflow from CSV upload → saved + scored session → redirect to detail page with score visible. Performance: Scoring is 100% synchronous pure computation (no async/await), tested <30ms for 30 shots. Score calculation isolated outside transaction for failure resilience per Blueprint §4 architecture principles. Refs: §4 (Scoring Engine), §6 (Upload), §7.2 (Upload Wizard), Implementation Manual §4.
- v0.8.4: **Manual Score Button & API** (§7.1 UX) - Added on-demand scoring for existing sessions: (1) Created `/app/api/sessions/[id]/score/route.ts` POST endpoint that scores any session with drill + targets defined, (2) Created `ScoreButton` client component with loading state and error handling, (3) Replaced "Not scored" static text on homepage with interactive "🎯 Score Now" button, (4) Button prevents Link navigation, calls score API, shows success alert, refreshes page to display new score. Updated Zod `DrillRules` schema to include `quality_gates` and `upload_criteria` fields (fixes TypeScript errors). Updated upload wizard success message from yellow warning to green confirmation. Enables users to retroactively score old sessions or retry failed auto-scoring. Tested: 15ms scoring duration for 30-shot session. Refs: §7.1 (Homepage), §7.2 (Upload), Implementation Manual §5.
- v0.9.0: **M3 Rounds List & Detail Pages** (§13 M3 start) - Implemented course round analytics UI following Implementation Manual workflow: (1) Created `/app/api/rounds/route.ts` GET endpoint listing all rounds with calculated stats (score to par, holes played, shot counts), (2) Created `/app/api/rounds/[id]/route.ts` GET endpoint with full round data + computed stats (FIR%, GIR%, total putts, putts/hole), (3) Built `/app/rounds/page.tsx` server component displaying rounds in card layout with course, date, score, tees, slope/rating, (4) Built `/app/rounds/[id]/page.tsx` with round summary stats cards (Score, FIR, GIR, Putts) and hole-by-hole scorecard table showing par/score/putts/FIR/GIR per hole, (5) Added "🏌️ View Rounds" navigation button on homepage. Uses existing Round/RoundHole/RoundShot schema and CLI importer from M1. Empty states guide users to import fixture. Shot-level analytics (proximity, dispersion) deferred to future iteration. **M3 Rounds foundation complete** - rounds are now viewable alongside practice sessions. Refs: §13 M3, Appendix E (Round CSV Format), Implementation Manual §5 (API CRUD).
- v0.9.1: **FSX Round Scraper Fixes** (§13 M3 data quality) - Fixed critical bugs in `/tools/fsx_round_export.js` scraper that caused missing course/date/tees data: (1) Updated scorecard summary parsing to use correct `.scorecard-summary-container` and `.scorecard-summary-item` selectors (previously looked for non-existent `.session-info-course-text`), now extracts Course, Date, Par, and Tee Name correctly, (2) Added session settings extraction from `.scorecard-settings-item` elements capturing weather/conditions (Temp, Wind, Elevation, Green Speed, Time of Day, etc.) for future analytics, (3) Fixed critical typo on line 114: `them = parTxt.match(...)` → `const m = parTxt.match(...)` that broke hole par parsing, (4) Added `session_par` and `session_tees` fields to CSV output and keep set, (5) Enhanced console logging with detailed summary showing course, date, par, tees, weather data. Updated `/schemas/zod/round.ts` to include `session_par` (int 54-90) and `session_tees` (string) fields. Updated `/scripts/import-round.ts` to extract and log new fields, and set `Round.tees` from CSV data. **Fixes "Unknown Course" issue** - scraper now properly extracts all session metadata from FSX scorecard page structure. Refs: Appendix E.2 (Round CSV Format), §13 M3.
- v0.9.2: **Delete Functionality for Sessions & Rounds** (§7 UX, §13 M3) - Added delete capability with confirmation dialogs for easy data management and testing: (1) Created `DeleteButton` client component with "Are you sure?" confirmation dialog, loading states, and error handling, (2) Added DELETE method to `/app/api/sessions/[id]/route.ts` that removes session and cascades to shots, scores, and targets (logs deletion with counts), (3) Added DELETE method to `/app/api/rounds/[id]/route.ts` that removes round and cascades to holes and shots (logs deletion with course name), (4) Integrated delete buttons on homepage sessions list and rounds list page positioned next to scores/buttons, (5) Delete button prevents Link navigation via stopPropagation, calls API, refreshes page on success. **Enables re-uploading same session/round** - deleting removes idempotency hash from database, allowing fresh imports for testing. Cascading deletes configured in Prisma schema ensure complete cleanup. Refs: §5 (Domain Model), §7.1 (Homepage), §13 M3 (Rounds).
- v0.9.3: **Unified Upload Wizard with Auto-Detection** (§7.2, §13 M3 completion) - Extended upload wizard to handle both practice sessions AND rounds with smart CSV type detection: (1) Auto-detects CSV type by checking for 'hole' and 'result' columns (round) vs practice headers, (2) Created `/app/api/rounds/upload/route.ts` POST endpoint that processes round CSVs, groups shots by hole, calculates hole scores correctly (shots in CSV + auto_putt_strokes, since FSX CSV only contains shots hit, not putted), FIR (tee shot result on par 4/5), GIR (reached green in regulation = par-2 or fewer shots), saves Round + RoundHole + RoundShot records in transaction with idempotency via fsx_session_id, (3) Added `RoundConfirmStep` component that calculates and displays projected score correctly (groups shots by hole, sums shots + putts per hole), shows score relative to par (e.g., "73 (+1)"), displays breakdown of shots hit (50) vs auto putts (21), (4) Updated wizard step indicators to show Upload → Confirm for rounds (skips Preview/Drill/Mapping steps - not applicable), (5) Dynamic page title and subtitle based on detected type. **Critical fix:** Updated both upload API and CLI importer (`/scripts/import-round.ts`) to calculate hole score as `holeShots.length + autoPutts` - previous logic only counted shots and showed 50 instead of actual golf score. Also added FIR/GIR calculation to CLI importer. **Completes round upload workflow** - users can now upload rounds via UI alongside practice sessions. Round CSVs from updated scraper (v0.9.1) import with full metadata and correct scoring. Refs: §13 M3, Appendix E, Implementation Manual §4.
- v0.9.4: **Decimal Hole Scores Support** (§13 M3 data accuracy, ADR-004) - Fixed schema limitation that truncated FSX decimal hole scores: (1) Created ADR-004 documenting FSX decimal scoring system (scores like 5.1, 4.4, 3.7 vs traditional integer golf), (2) Updated Prisma schema `RoundHole.score` from `Int?` to `Float?` with migration `20251001030450_decimal_hole_scores`, (3) Enhanced scraper (`/tools/fsx_round_export.js`) to extract actual hole scores from FSX scorecard table (finds row with "Me", parses all <td> values with decimals), added `hole_score` field to CSV output with proper decimal preservation, (4) Updated both importers to use scraped `hole_score` if available (preserves FSX decimals like 5.1), fallback to calculated `shots + putts` for backwards compatibility, (5) Updated Zod schema to accept `hole_score: z.number()` (not `.int()`), (6) Updated UI display to show decimals with `.toFixed(1)` formatting in round detail page (hole table and summary card) and rounds list. **Fixes total score accuracy** - round totals now match FSX exactly (78.5 instead of 71 or 79), preserves FSX's penalty/simulation scoring logic. Tested with Teton Pines round showing correct decimal scores per hole. Refs: §13 M3, Appendix E, Implementation Manual §2 (Schema Changes), ADR-004.
- v0.10.0: **Dashboard Redesign** (§7.1 complete) - Transformed home page from basic list to modern information-dense dashboard: (1) Created `/components/Sidebar.tsx` with slide-in navigation menu (hamburger icon, backdrop overlay, active state highlighting), (2) Redesigned top navigation bar with hamburger menu, app title, Train/Upload buttons, (3) Added quick stats cards row showing: Practice Stats (total sessions, last session date, total balls hit, most used club), Rounds Stats (total rounds, last round date), Recent Score (latest practice score/100), (4) Implemented 2-column main content grid: left = Recent Practice Sessions card (last 5 with scores, delete buttons, "View All" link), right = Recent Rounds card (last 5 with FIR%/GIR%, delete buttons, "View All" link), (5) Created `/app/sessions/page.tsx` dedicated page for viewing all practice sessions (accessible via sidebar or "View All" link), (6) Responsive design: 2-column layout on desktop (lg), stacks vertically on mobile/tablet, (7) Maintained guided training flow (Train → drill selection → instructions → upload). **Removes standalone "View Rounds" button** - rounds now integrated into dashboard with better context. Uses `date-fns` for relative time display ("2 days ago"). Calculates most used club from session metadata. Refs: §7.1, Implementation Manual §6 (UI).

