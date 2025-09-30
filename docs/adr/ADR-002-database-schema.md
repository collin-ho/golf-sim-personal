# ADR-002: Database Schema and ORM Choice

**Date:** 2025-09-30  
**Status:** Accepted  
**Refs:** Blueprint §4, §5

## Context

The application needs to store practice sessions, rounds, shots, drills, and derived analytics. We need:
- Type-safe database access
- Migration management
- Support for complex queries (aggregations, time-series)
- Good Next.js integration

## Decision

### ORM: Prisma
- Type-safe client generated from schema
- Excellent TypeScript support
- Built-in migration tooling
- Active community and Next.js examples

### Database: PostgreSQL
- Robust JSON support for flexible fields (`env_json`, `weather_json`)
- Excellent aggregation capabilities
- Mature, well-supported
- Easy local development (Docker) and deployment (Vercel Postgres, Supabase, etc.)

### Schema Conventions

#### Primary Keys
- Use `id String @id @default(cuid())` for all entities
- cuid() provides sortable, URL-safe IDs

#### Timestamps
- `createdAt DateTime @default(now())`
- `updatedAt DateTime @updatedAt`
- Use UTC consistently

#### Soft Deletes
- Add `deletedAt DateTime?` only when needed (user data, sessions)
- Hard delete for transient data (imports, jobs)

#### Indexes
- Composite indexes for common queries:
  - `@@index([user_id, date])` on sessions/rounds
  - `@@index([session_id, shot_number])` on shots
  - `@@unique([round_id, hole])` on round_holes

#### Deduplication Keys
- `dedupeKey String @unique` on shots for idempotent imports
- Composite of: `session_id + shot_id` or hash of shot data

#### JSON Fields
- `env_json Json?` for session environment (temp, altitude, unavailable fields)
- `weather_json Json?` for round conditions
- `breakdown_json Json?` for detailed score breakdowns

## Consequences

### Positive
- Type safety catches errors at compile time
- Migrations are tracked and reversible
- Easy to add fields without breaking changes (nullable fields)
- JSON flexibility for evolving schemas

### Negative
- Prisma client regeneration required after schema changes
- Some query patterns verbose (could use raw SQL in complex cases)
- Migration discipline required in team settings

## Alternatives Considered

1. **Drizzle ORM** - Newer, lighter, but less mature ecosystem
2. **Raw SQL with Kysely** - More control but less type safety
3. **MongoDB** - Rejected due to weaker aggregation story for time-series

## Local Development Setup

### Docker Compose (Chosen Approach)
- **Container:** PostgreSQL 16 Alpine
- **Service name:** `fsx-practice-db`
- **Port:** 5432
- **Database:** `fsx_practice`
- **Credentials:** `fsx_user` / `fsx_dev_password`
- **Volume:** `postgres_data` (persistent storage)

### Setup Commands
```bash
# Start database
docker-compose up -d

# Run migrations
npx prisma migrate dev --name <migration_name>

# Generate Prisma client
npx prisma generate

# Visual DB browser
npx prisma studio
```

### Benefits
- Isolated environment (no global Postgres installation needed)
- Easy reset/teardown (`docker-compose down -v`)
- Matches production Postgres version
- Team consistency (same setup for all developers)
- No port conflicts with other local databases

## Migration Strategy

1. Development: `pnpm db:migrate` creates migration + applies
2. Production: `prisma migrate deploy` (CI/CD step)
3. Seed: `pnpm db:seed` for fixtures and test data

## References
- Blueprint §4: Architecture
- Blueprint §5: Domain Model
- Prisma docs: https://www.prisma.io/docs
- Docker Compose file: `/docker-compose.yml`
