# Environment Setup

## Required Environment Variables

### Database (Required)
```bash
DATABASE_URL="postgresql://fsx_user:fsx_dev_password@localhost:5432/fsx_practice?schema=public"
```

**Setup:**
- Use Docker Compose to start local PostgreSQL: `docker-compose up -d`
- Run Prisma migrations: `npm run db:migrate`
- Database runs on port 5432

## Optional Environment Variables

### Weather API (v0.19.0)
**No API key required!** The app uses Open-Meteo's free public API.

- **API:** https://open-meteo.com/en/docs
- **No signup required**
- **No rate limits** for reasonable use
- **Open source weather data** from NOAA, DWD, and other sources

The weather card will automatically work without any configuration. If the API is unavailable, the card will gracefully show "Weather unavailable" without breaking the app.

## Future Environment Variables

### Authentication (Coming in v1.0+)
```bash
# Clerk Authentication (§11)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=""
CLERK_SECRET_KEY=""
```

These will be required after implementing user authentication to enable:
- Multi-user support
- Personalized user names, locations, and timezones
- Secure session/round data isolation

---

**Last Updated:** v0.19.0 (2025-10-04)
**Refs:** Blueprint §7.1.1 (Weather Hero Card), §11 (Security & Auth)

