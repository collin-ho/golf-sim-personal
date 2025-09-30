# FSX Practice App

Personal training platform for FSX Play golf simulator data. Transforms practice sessions and rounds into actionable drills, scores, and long-term improvement insights.

## Project Status

**Phase:** Foundation (M0 - Contracts) ✅  
**Version:** 0.2.0

## Quick Start

```bash
# Install dependencies
npm install  # or pnpm install

# Set up database
cp .env.example .env
# Edit .env with your DATABASE_URL

# Initialize Prisma
pnpm db:generate
pnpm db:migrate

# Run development server
pnpm dev
```

## Project Structure

```
/docs/                    # Documentation and ADRs
  /adr/                   # Architecture Decision Records
  blueprint.md            # Single source of truth for scope & contracts
  cursor_implementation_manual_v_0.md  # LLM implementation guide

/schemas/                 # Data contracts
  /json/                  # JSON schemas for validation
  /zod/                   # Runtime validators (TypeScript)

/drills/                  # Drill definitions
  index.json              # Drill registry
  DRILL-*.json            # Individual drill rules

/hardware_profiles/       # Launch monitor configs
  gc3.json                # GC3/Launch Pro always-zero fields

/fixtures/                # Test data
  /practice/              # Practice session CSVs
  /rounds/                # Round CSVs

/prisma/                  # Database schema & migrations
  schema.prisma           # Prisma schema

/tools/                   # Utilities
  fsx_round_export.js     # Web scraper for FSX Play rounds
```

## Data Sources

### Practice Sessions
FSX Play practice exports with headers like:
- `"Ball Speed (mph)"`, `"Carry (yds)"`, `"Offline (yds L-/R+)"`
- Normalized to: `ball_speed_mph`, `carry_yd`, `offline_yd`
- See: `/schemas/json/practice-column-map.json`

### Rounds
FSX Play web scraper output (already normalized):
- Headers: `session_id`, `hole`, `club`, `result`, `carry_yd`, etc.
- See: `/tools/fsx_round_export.js`

## Key Concepts

### Sign Conventions (ADR-001)
- **Lateral/Offline:** `+R / −L`
- **Push/Pull:** `+R / −L`  
- **Club Path:** `+in-out / −out-in`
- **Face Angle:** `+open / −closed`

### Scoring (ADR-003)
- Ring-based proximity scoring (baseline: 8/15/25 ft at 100 yd)
- √distance scaling for fairness
- Normalized 0–100 scale per drill

### Hardware Profile (GC3)
- Bushnell Launch Pro / GC3 always returns 0 for:
  - Face angle, lie, loft, impact location, closure rate
- Parser marks these as unavailable automatically

## Documentation

- **Blueprint:** `/docs/blueprint.md` - Complete spec
- **ADRs:** `/docs/adr/` - Key architectural decisions
- **Implementation Manual:** `/docs/cursor_implementation_manual_v_0.md`

## Scripts

```bash
pnpm dev              # Start Next.js dev server
pnpm build            # Production build
pnpm db:migrate       # Run Prisma migrations
pnpm db:studio        # Open Prisma Studio
pnpm import:practice  # Import practice CSV (TBD)
pnpm import:round     # Import round CSV (TBD)
pnpm test             # Run tests
```

## Tech Stack

- **Framework:** Next.js 14 (App Router)
- **Database:** PostgreSQL + Prisma
- **Auth:** Clerk
- **UI:** Tailwind CSS + shadcn/ui
- **Charts:** Recharts
- **Validation:** Zod
- **Testing:** Vitest

## Next Steps

1. Implement practice CSV importer
2. Implement round CSV importer
3. Build scoring engine
4. Create session detail page
5. Add trend visualization

## License

Private project
