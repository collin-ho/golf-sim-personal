# Cursor Implementation Manual (v0.1)

> Put this file at `/docs/cursor_manual.md`. It gives Cursor (and you) a repeatable, guarded workflow. Cursor should **always** follow these steps unless an ADR says otherwise.

---

## 0) Quick Start — Tell Cursor what to do

**Paste this into Cursor before each task** (modify the bracketed parts):

```
You are my coding agent for the FSX Practice App. Read /docs/blueprint.md (sections: §0.1, §3, §6–§8, Appendix C–E) before coding. Do not change contracts unless you also update /docs/adr.

Ask me first: “What feature are we adding today?”
When I answer, classify it as one of: [schema change | importer | API CRUD | drill rules | UI page | review/analytics]. Then generate a plan:
- Sections of blueprint touched
- Files to create/modify (paths)
- Tests to add
- DoD items to satisfy
Wait for my “OK” and then implement.

For every change, follow this order:
1) Schema & ADRs ➜ 2) Prisma & migrations ➜ 3) Zod validators ➜ 4) Importers/Services ➜ 5) API routes ➜ 6) UI ➜ 7) Tests ➜ 8) Docs updates.

Guardrails: Use naming/units/sign conventions in §3. Idempotency rules from Appendix C/E. Always add/modify tests. Commits must reference section IDs and TASK/ADR IDs.
```

---

## 1) Standard Plan Template (Cursor should propose this to you)

- **Feature name:** <concise>
- **Type:** schema | importer | API CRUD | drill rules | UI | analytics
- **Blueprint refs:** e.g., §3, §6, Appendix C/D/E
- **Files to touch:**
  - Prisma: `/prisma/schema.prisma`
  - Zod: `/schemas/zod/<entity>.ts`
  - Importer/Service: `/server/importers/<name>.ts` or `/server/services/<name>.ts`
  - API: `/app/api/<entity>/route.ts`
  - UI: `/app/(app)/<page>/page.tsx`
  - Tests: `/tests/<entity>.spec.ts`
  - Docs: `/docs/adr/ADR-###.md`, `/docs/blueprint.md`
- **DoD checkboxes:**
  - [ ] Contracts honored (schemas + units)
  - [ ] Migrations applied
  - [ ] Tests included & passing
  - [ ] Docs/ADRs updated
  - [ ] Package scripts updated (if needed)

Cursor should present this plan and wait for approval.

---

## 2) Schema (SQL/Prisma) Implementation Flow

**When Type includes “schema change”, Cursor must:**
1. Draft an ADR: `/docs/adr/ADR-###.md` (context, decision, consequences). Reference Blueprint sections.
2. Edit `/prisma/schema.prisma` using conventions:
   - `id String @id @default(cuid())`
   - `createdAt DateTime @default(now())` / `updatedAt DateTime @updatedAt`
   - Foreign keys with `@@index` covering common queries (see §5 domain model)
   - Soft delete `deletedAt DateTime?` *only if* the entity needs it
3. Run: `pnpm db:migrate -n "<short title>"`
4. Update seed if relevant.

**Model template (example)**
```prisma
model Round {
  id          String   @id @default(cuid())
  course      String
  date        DateTime
  tees        String?
  slope       Int?
  rating      Float?
  weatherJson Json?
  holes       RoundHole[]
  shots       RoundShot[]
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  @@index([date])
}
```

---

## 3) Zod Schemas (Validators)

Cursor creates/updates a Zod module per entity.

**Example: practice shots (normalized)**
```ts
// /schemas/zod/practice.ts
import { z } from "zod";

export const zPracticeShot = z.object({
  session_id: z.string().uuid().optional(),
  shot_number: z.number().int().positive(),
  club: z.string().min(1),
  ball_speed_mph: z.number().nullable().optional(),
  club_speed_mph: z.number().nullable().optional(),
  launch_deg: z.number().nullable().optional(),
  spin_rpm: z.number().nullable().optional(),
  sidespin_rpm: z.number().nullable().optional(),
  carry_yds: z.number(),
  total_yds: z.number().nullable().optional(),
  offline_yds: z.number(),
  peak_yds: z.number().nullable().optional(),
  descent_deg: z.number().nullable().optional(),
  aoa_deg: z.number().nullable().optional(),
  club_path_deg: z.number().nullable().optional(),
  face_to_target_deg: z.number().nullable().optional(),
  eff_smash: z.number().nullable().optional(),
  ts: z.string().optional(),
});
```

**Rounds (normalized headers from Appendix E.2.1)**
```ts
// /schemas/zod/round.ts
import { z } from "zod";
export const zRoundRow = z.object({
  session_id: z.string().nullable().optional(),
  session_course: z.string().nullable().optional(),
  session_date: z.string().nullable().optional(),
  hole: z.number().int(),
  hole_par: z.number().int().nullable().optional(),
  auto_putt_strokes: z.number().int().nullable().optional(),
  shot: z.number().int(),
  shot_id: z.string().nullable().optional(),
  club: z.string(),
  result: z.string().nullable().optional(),
  carry_yd: z.number(),
  total_yd: z.number(),
  offline_yd: z.number(), // +R / -L
  ball_speed_mph: z.number().nullable().optional(),
  launch_deg: z.number().nullable().optional(),
  total_spin_rpm: z.number().nullable().optional(),
  push_pull_deg: z.number().nullable().optional(),
  side_spin_rpm: z.number().nullable().optional(),
  back_spin_rpm: z.number().nullable().optional(),
  descent_deg: z.number().nullable().optional(),
  peak_height_yd: z.number().nullable().optional(),
  club_speed_mph: z.number().nullable().optional(),
  club_speed_impact_mph: z.number().nullable().optional(),
  smash: z.number().nullable().optional(),
  aoa_deg: z.number().nullable().optional(),
  club_path_deg: z.number().nullable().optional(),
});
```

---

## 4) Importer (CRUD) Pattern — CSV ➜ DB

Cursor should scaffold a **CLI importer** with idempotency and validation.

**CLI skeleton**
```ts
// /scripts/import-round.ts (run with: pnpm import:round --file fixtures/rounds/sample.csv)
import fs from "node:fs";
import { parse } from "csv-parse/sync";
import { zRoundRow } from "../schemas/zod/round";
import { prisma } from "../server/prisma";
import crypto from "node:crypto";

const file = process.argv[process.argv.indexOf("--file") + 1];
if (!file) throw new Error("--file is required");

const csv = fs.readFileSync(file, "utf8");
const rows = parse(csv, { columns: true, skip_empty_lines: true });

// idempotency: stable session hash
const hash = crypto.createHash("sha256").update(file + rows.length).digest("hex");

let inserts = 0, skips = 0;
for (const r of rows) {
  const row = zRoundRow.parse(coerce(r));
  const shotKey = row.shot_id ?? `${row.hole}|${row.shot}|${row.club}|${row.carry_yd}|${row.total_yd}|${row.offline_yd}`;
  const exists = await prisma.roundShot.findFirst({ where: { dedupeKey: shotKey } });
  if (exists) { skips++; continue; }
  await ensureRoundAndHole(row, hash);
  await prisma.roundShot.create({ data: mapToRoundShot(row, shotKey) });
  inserts++;
}
console.log({ file, inserts, skips });

function coerce(r:any){
  // convert strings to numbers as needed; trust CSV headers are normalized
  const num = (v:any)=> v===""||v==null ? null : +v;
  return {
    ...r,
    hole: +r.hole, shot: +r.shot,
    hole_par: r.hole_par?+r.hole_par:null,
    carry_yd: +r.carry_yd,
    total_yd: +r.total_yd,
    offline_yd: +r.offline_yd,
    ball_speed_mph: num(r.ball_speed_mph), launch_deg: num(r.launch_deg),
    total_spin_rpm: num(r.total_spin_rpm), push_pull_deg: num(r.push_pull_deg),
    side_spin_rpm: num(r.side_spin_rpm), back_spin_rpm: num(r.back_spin_rpm),
    descent_deg: num(r.descent_deg), peak_height_yd: num(r.peak_height_yd),
    club_speed_mph: num(r.club_speed_mph), club_speed_impact_mph: num(r.club_speed_impact_mph),
    smash: num(r.smash), aoa_deg: num(r.aoa_deg), club_path_deg: num(r.club_path_deg),
  };
}

async function ensureRoundAndHole(row:any, sessionHash:string){
  const round = await prisma.round.upsert({
    where: { uniqueSession: { course: row.session_course ?? "unknown", date: new Date(row.session_date ?? Date.now()) } },
    update: {},
    create: { course: row.session_course ?? "unknown", date: new Date(row.session_date ?? Date.now()), weatherJson: { sessionHash } },
  });
  await prisma.roundHole.upsert({
    where: { roundId_hole: { roundId: round.id, hole: row.hole } },
    update: { par: row.hole_par ?? undefined },
    create: { roundId: round.id, hole: row.hole, par: row.hole_par ?? null },
  });
}

function mapToRoundShot(r:any, dedupeKey:string){
  return {
    roundId: undefined as any, // set in ensureRoundAndHole if you prefer nested create
    hole: r.hole,
    shotIndex: r.shot,
    club: r.club,
    carryYd: r.carry_yd,
    totalYd: r.total_yd,
    offlineYd: r.offline_yd,
    result: r.result ?? null,
    ballSpeedMph: r.ball_speed_mph,
    launchDeg: r.launch_deg,
    totalSpinRpm: r.total_spin_rpm,
    pushPullDeg: r.push_pull_deg,
    sideSpinRpm: r.side_spin_rpm,
    backSpinRpm: r.back_spin_rpm,
    descentDeg: r.descent_deg,
    peakHeightYd: r.peak_height_yd,
    clubSpeedMph: r.club_speed_mph,
    clubSpeedImpactMph: r.club_speed_impact_mph,
    smash: r.smash,
    aoaDeg: r.aoa_deg,
    clubPathDeg: r.club_path_deg,
    dedupeKey,
  };
}
```

> Cursor should also add a **practice importer** with the same pattern, using Practice Zod and writing to `sessions`, `session_targets`, and `shots` (per Blueprint §6 and Appendix C).

---

## 5) API CRUD (Next.js App Router)

Cursor scaffolds a typed route per entity. Minimal pattern:

```ts
// /app/api/rounds/route.ts
import { prisma } from "@/server/prisma";
import { NextResponse } from "next/server";

export async function GET(){
  const rounds = await prisma.round.findMany({ orderBy: { date: "desc" } });
  return NextResponse.json(rounds);
}

export async function POST(req: Request){
  const body = await req.json();
  const r = await prisma.round.create({ data: body });
  return NextResponse.json(r, { status: 201 });
}
```

Add PATCH/DELETE handlers as needed.

---

## 6) Tests & Scripts

- **Vitest**: add `/tests/*.spec.ts` for importers and services.
- **Fixtures**: put CSV samples under `/fixtures/practice` and `/fixtures/rounds`.
- **Scripts** (`package.json`):
```json
{
  "scripts": {
    "import:practice": "tsx scripts/import-practice.ts",
    "import:round": "tsx scripts/import-round.ts",
    "test": "vitest run",
    "db:migrate": "prisma migrate dev"
  }
}
```

---

## 7) “Ask-Me” Prompts Library (Cursor can paste these back to you)

**Add a Drill**
```
Propose DRILL-### with name/description/distances/points per §2. Generate /drills/DRILL-###.json, update /drills/index.json, add scoring tests using /fixtures/. Don’t change contracts. Refs: §2, Appendix A.
```

**Add Practice Importer**
```
Implement practice importer per §6 and Appendix C. Create /schemas/zod/practice.ts, /server/importers/practice.ts, /scripts/import-practice.ts, tests. Handle gc3 always-zero fields. Idempotent session hash. Refs: §3, §6, Appendix C.
```

**Add Round Importer**
```
Implement round importer per Appendix E using normalized headers (E.2.1). Use shot_id or composite key for dedupe. Ensure Round/Hole upserts, then create shots. Add tests. Refs: Appendix E.
```

**Create Trends Page**
```
Create /app/(app)/trends/page.tsx. Read skill_history and render rolling 4-week medians with Recharts. Empty/loading/error states included. Refs: §7.4.
```

**Monthly Review Generator**
```
Add a service that computes weakest skills (last 4 weeks), PRs, and drill recommendations. Expose via /app/api/reviews/route.ts and render on a Reviews page. Refs: §8.
```

---

## 8) Commit & PR Discipline (what Cursor must include)

- **Commit message pattern** from Blueprint §0.
- Reference sections + TASK/ADR IDs.
- Update `/docs/blueprint.md` when contracts or flows change.
- Add ADRs for structural decisions.

---

## 9) Troubleshooting

- **Schema mismatch?** Update Zod + Prisma together; add ADR.
- **CSV header mismatch?** Update column-map schema(s) and add a test fixture.
- **Idempotency issues?** Verify hash and dedupe keys match exporter.

---

**End of manual.**

