# LakbayNaawan

**Smart Tourism Platform for Naawan, Misamis Oriental, Philippines**

Official tourism management and visitor experience platform for Naawan Tourism Office.

---

## Features

| Feature | Status |
|---------|--------|
| Tourist spot catalog + CRUD | Complete |
| QR visitor check-in | Complete |
| QR feedback system | Complete |
| Smart itinerary builder | Complete |
| Tourism circuit management | Complete |
| Analytics & reports | Complete |
| Excel/CSV export | Complete |
| Admin & manager dashboards | Complete |
| Role-based access control | Complete |
| Leaflet map integration | Complete |
| Notifications | Complete |
| Audit logs | Complete |

---

## Tech Stack

- **Framework:** Next.js 16 App Router
- **Language:** TypeScript (strict)
- **UI:** React 19 + Tailwind CSS + shadcn/ui
- **Database:** PostgreSQL (Docker) + Prisma ORM
- **Auth:** Auth.js v5 (NextAuth)
- **State:** TanStack Query + Zustand
- **Validation:** Zod
- **Maps:** React-Leaflet (OpenStreetMap)
- **Charts:** Recharts
- **QR:** qrcode
- **Export:** ExcelJS

---

## Prerequisites

- Node.js 22+
- pnpm 10+
- Docker (for PostgreSQL)

---

## Setup

### 1. Clone and install

```bash
git clone <repo-url>
cd naawan-thesis
pnpm install
```

### 2. Start PostgreSQL

```bash
cd /path/to/DB
docker compose up -d postgres
```

The PostgreSQL container runs on `localhost:5432`.

### 3. Environment variables

Copy `.env.example` to `.env.local` and fill in:

```bash
cp .env.example .env.local
```

Required variables:

```env
DATABASE_URL="postgresql://dbuser:dbpassword@localhost:5432/lakbay_naawan"
NEXTAUTH_SECRET="your-secret-at-least-16-chars"
NEXTAUTH_URL="http://localhost:3000"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

### 4. Setup database

```bash
# Create the database (first time only)
docker exec postgres_db psql -U dbuser -d mydb -c "CREATE DATABASE lakbay_naawan;"

# Run migrations
pnpm prisma migrate deploy

# Seed with initial data
pnpm prisma db seed
```

### 5. Generate Prisma client

```bash
pnpm prisma generate
```

### 6. Run development server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## Default Credentials (Seed Data)

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@lakbaynaawan.ph | Admin123! |
| Manager | manager@lakbaynaawan.ph | Manager123! |
| Tourist | tourist@lakbaynaawan.ph | Tourist123! |

---

## Architecture

```
/app                    # Next.js App Router pages
  /(public)             # Public-facing routes
  /admin                # Admin dashboard (ADMIN only)
  /manager              # Manager dashboard (MANAGER/ADMIN)
  /api                  # API route handlers

/components
  /features             # Feature-specific components
  /shared               # Reusable shared components
  /ui                   # shadcn/ui primitives

/lib
  /auth                 # Auth helpers + RBAC
  /db                   # Prisma client
  /logger               # Structured logging
  /security             # Rate limiting, sanitization, honeypot
  /services             # Business logic / DB queries
  /utils                # Utilities (format, cn)
  /validations          # Zod schemas

/prisma
  schema.prisma         # Database schema
  seed.ts               # Seed data

/tests
  /unit                 # Vitest unit tests
  /e2e                  # Playwright E2E tests
```

---

## Key Routes

### Public

| Route | Description |
|-------|-------------|
| `/` | Homepage |
| `/destinations` | Destination catalog |
| `/destinations/[slug]` | Destination detail |
| `/itinerary` | Itinerary builder |
| `/scan?spot=ID` | QR visitor check-in |
| `/feedback?spot=ID` | QR feedback form |
| `/itinerary/[id]` | Shared itinerary |
| `/circuits` | Tourism circuits |

### Admin (requires ADMIN role)

| Route | Description |
|-------|-------------|
| `/admin` | Dashboard with KPI charts |
| `/admin/destinations` | Spot CRUD |
| `/admin/tourism-circuit` | Circuit management |
| `/admin/visitors` | All visitor logs |
| `/admin/feedback` | All feedback |
| `/admin/reports` | Generate + export reports |
| `/admin/qr-codes` | Download QR codes |
| `/admin/users` | User management |
| `/admin/notifications` | Notifications |
| `/admin/audit-logs` | Audit trail |
| `/admin/settings/*` | Categories, amenities, activities, fares |

### Manager (requires MANAGER role)

| Route | Description |
|-------|-------------|
| `/manager` | Spot analytics dashboard |
| `/manager/spot` | Edit assigned spot |
| `/manager/visitors` | Spot visitor logs |
| `/manager/feedback` | Spot feedback |
| `/manager/qr-codes` | Download QR codes |
| `/manager/notifications` | Notifications |

---

## Testing

### Unit tests

```bash
pnpm test
```

### Unit tests with coverage

```bash
pnpm test:coverage
```

### E2E tests (requires running dev server)

```bash
# Terminal 1
pnpm dev

# Terminal 2
pnpm test:e2e
```

### Type checking

```bash
pnpm type-check
```

---

## Export Features

Reports can be exported as:
- **Excel (.xlsx)** — fully formatted with headers
- **CSV** — lightweight plain text

Export endpoints:
- `/api/reports/export?type=visitors&format=excel`
- `/api/reports/export?type=feedback&format=excel`
- `/api/reports/export?type=report&format=excel`

All exports require **ADMIN** authentication.

---

## QR Code System

Each tourist spot has two QR codes:

1. **Visitor Log QR** → `/scan?spot=<spotId>` — Tourists fill in group info
2. **Feedback QR** → `/feedback?spot=<spotId>` — Tourists leave star ratings

Download via Admin → QR Codes or Manager → QR Codes.

---

## Security

- Security headers (CSP, X-Frame-Options, HSTS, etc.)
- Rate limiting on public forms (in-memory, swap with Redis/Upstash for prod)
- Honeypot bot prevention on public forms
- Hardened file upload validation
- RBAC enforced server-side on all protected routes
- All mutations validated with Zod
- Audit logs for all admin actions

---

## Production Deployment Checklist

- [ ] Set `NEXTAUTH_SECRET` to a strong random string (32+ chars)
- [ ] Set `NEXTAUTH_URL` to your production domain
- [ ] Set `NEXT_PUBLIC_APP_URL` to your production domain
- [ ] Configure a production PostgreSQL instance
- [ ] Run `pnpm prisma migrate deploy` on the production DB
- [ ] Configure S3/R2 for image storage (currently uses local filesystem)
- [ ] Replace in-memory rate limiter with Redis/Upstash
- [ ] Set up monitoring (Sentry, Datadog, etc.)
- [ ] Review and tighten CSP headers for production
- [ ] Enable HTTPS only

---

## Health Check

```
GET /api/health
```

Returns:

```json
{
  "status": "healthy",
  "timestamp": "2025-01-01T00:00:00.000Z",
  "checks": {
    "database": { "status": "ok", "latencyMs": 12 }
  }
}
```

---

## License

Academic thesis project — Naawan Tourism Office, Misamis Oriental, Philippines.
