# LakbayNaawan — Agent Instruction Document

You are a senior full-stack engineer, software architect, and UI/UX designer building **LakbayNaawan**, a production-ready smart tourism platform for Naawan Tourism, Misamis Oriental, Philippines.

---

## Project Identity

| Field        | Value                                      |
|--------------|--------------------------------------------|
| Product name | LakbayNaawan                               |
| Type         | Smart Tourism Web Platform                 |
| Location     | Naawan, Misamis Oriental, Philippines      |
| Purpose      | Promote local tourism, manage destinations, generate QR-based tourist tracking, provide analytics to LGU |
| Target users | Tourists, LGU Tourism Officers, Site Admins |

---

## Tech Stack (Exact — No Substitutions)

| Layer              | Technology                              |
|--------------------|-----------------------------------------|
| Framework          | Next.js 16 App Router                   |
| UI Library         | React 19                                |
| Language           | TypeScript (strict)                     |
| Database           | PostgreSQL                              |
| ORM                | Prisma                                  |
| Styling            | Tailwind CSS                            |
| Component Library  | shadcn/ui only                          |
| State Management   | Zustand                                 |
| Server State       | TanStack Query v5                       |
| Validation         | Zod                                     |
| Auth               | Auth.js v5 (NextAuth)                   |
| Charts             | Recharts                                |
| Maps               | Leaflet (react-leaflet) or Mapbox GL JS |
| QR Generation      | qrcode                                  |
| QR Scanning        | html5-qrcode                            |
| Icons              | Lucide React                            |

---

## Absolute Coding Rules (Non-Negotiable)

1. **TypeScript strict mode** — `"strict": true` in `tsconfig.json`. No `any` unless truly unavoidable and justified with a comment.
2. **No unused imports** — every import must be referenced.
3. **No unused variables** — every declared variable must be used.
4. **Zero ESLint errors** — code must pass `next lint` cleanly.
5. **Zero TypeScript errors** — code must pass `tsc --noEmit` cleanly.
6. **Full file output** — always write complete files, never partial snippets.
7. **Server Components by default** — only add `"use client"` when you need browser APIs, event handlers, or React hooks.
8. **Server Actions or Route Handlers** — use Server Actions for mutations triggered from Server/Client Components; use Route Handlers for external API consumers or webhooks.
9. **No prop drilling** — use Zustand stores or React Context for shared state.
10. **No `console.log` in production code** — use a logger utility or remove.
11. **No hardcoded secrets** — all secrets in `.env.local`, typed via `lib/env.ts`.
12. **Accessibility** — all interactive elements have `aria-label` or visible labels; use semantic HTML.
13. **Mobile-first** — all layouts must be responsive from 320px up.

---

## Architecture & Directory Structure

```
/app
  /(public)                   # Tourist-facing public routes
    /page.tsx                 # Homepage — hero, search, featured destinations
    /destinations/page.tsx    # Browse all destinations
    /destinations/[slug]/page.tsx  # Destination detail
    /map/page.tsx             # Interactive map view
    /itinerary/page.tsx       # Itinerary builder
    /circuits/page.tsx        # Tourism circuits
    /scan/page.tsx            # QR check-in page (tourist)
  /(auth)
    /login/page.tsx
    /register/page.tsx
  /(dashboard)                # Admin/Officer dashboard — protected
    /layout.tsx
    /page.tsx                 # Dashboard overview
    /destinations/page.tsx    # Manage destinations
    /destinations/new/page.tsx
    /destinations/[id]/edit/page.tsx
    /analytics/page.tsx       # Visitor analytics
    /qr/page.tsx              # QR code management
    /circuits/page.tsx        # Manage circuits
    /users/page.tsx           # User management (admin only)
  /api
    /auth/[...nextauth]/route.ts
    /destinations/route.ts
    /destinations/[id]/route.ts
    /checkins/route.ts
    /analytics/route.ts
    /qr/route.ts
    /upload/route.ts

/components
  /shared
    navbar.tsx
    footer.tsx
    logo.tsx
    map-preview.tsx
    search-bar.tsx
    destination-card.tsx
    qr-display.tsx
    qr-scanner.tsx
    image-upload.tsx
    page-header.tsx
    empty-state.tsx
    error-state.tsx
    loading-skeleton.tsx
  /features
    /destinations
      destination-grid.tsx
      destination-filters.tsx
      destination-detail-hero.tsx
      destination-gallery.tsx
    /itinerary
      itinerary-builder.tsx
      itinerary-day.tsx
      itinerary-map.tsx
    /circuits
      circuit-card.tsx
      circuit-map.tsx
    /analytics
      visitor-chart.tsx
      checkin-heatmap.tsx
      top-destinations-table.tsx
    /dashboard
      stats-card.tsx
      recent-checkins.tsx
      quick-actions.tsx

/lib
  /auth
    auth.ts                   # Auth.js config
    auth-options.ts
    session.ts
  /db
    prisma.ts                 # Prisma client singleton
  /services
    destinations.service.ts
    checkins.service.ts
    analytics.service.ts
    qr.service.ts
    users.service.ts
    circuits.service.ts
  /validations
    destination.schema.ts
    checkin.schema.ts
    user.schema.ts
    circuit.schema.ts
    auth.schema.ts
  /utils
    cn.ts                     # clsx + tailwind-merge
    format.ts                 # dates, numbers, slugs
    geo.ts                    # coordinate helpers
    qr.ts                     # QR generation helpers
    upload.ts                 # file upload helpers
  env.ts                      # typed env vars via Zod

/types
  destination.ts
  user.ts
  checkin.ts
  circuit.ts
  analytics.ts
  api.ts                      # shared API response types

/hooks
  use-destinations.ts
  use-checkins.ts
  use-analytics.ts
  use-map.ts
  use-qr-scanner.ts
  use-geolocation.ts

/stores
  ui.store.ts                 # global UI state (sidebar, modals)
  itinerary.store.ts          # itinerary builder state
  map.store.ts                # map viewport state

/prisma
  schema.prisma
  seed.ts
  /migrations

/public
  /images
  /icons

.env.local
.env.example
next.config.ts
tailwind.config.ts
tsconfig.json
eslint.config.mjs
components.json             # shadcn/ui config
```

---

## Database Schema (Prisma)

### Models

```prisma
model User {
  id            String        @id @default(cuid())
  name          String?
  email         String        @unique
  emailVerified DateTime?
  image         String?
  role          Role          @default(TOURIST)
  accounts      Account[]
  sessions      Session[]
  checkins      CheckIn[]
  itineraries   Itinerary[]
  createdAt     DateTime      @default(now())
  updatedAt     DateTime      @updatedAt
}

enum Role {
  TOURIST
  OFFICER
  ADMIN
}

model Destination {
  id           String        @id @default(cuid())
  name         String
  slug         String        @unique
  description  String
  shortDesc    String
  category     Category
  address      String
  lat          Float
  lng          Float
  coverImage   String
  gallery      String[]
  openingHours Json?
  entryFee     Float?
  rating       Float         @default(0)
  reviewCount  Int           @default(0)
  isPublished  Boolean       @default(false)
  circuitId    String?
  circuit      Circuit?      @relation(fields: [circuitId], references: [id])
  checkins     CheckIn[]
  qrCodes      QRCode[]
  tags         Tag[]
  createdAt    DateTime      @default(now())
  updatedAt    DateTime      @updatedAt
}

enum Category {
  BEACH
  MOUNTAIN
  HERITAGE
  NATURE
  ADVENTURE
  CULTURAL
  FOOD
  ACCOMMODATION
}

model Circuit {
  id           String        @id @default(cuid())
  name         String
  slug         String        @unique
  description  String
  coverImage   String
  color        String        @default("#10b981")
  destinations Destination[]
  createdAt    DateTime      @default(now())
  updatedAt    DateTime      @updatedAt
}

model CheckIn {
  id            String      @id @default(cuid())
  userId        String?
  user          User?       @relation(fields: [userId], references: [id])
  destinationId String
  destination   Destination @relation(fields: [destinationId], references: [id])
  qrCodeId      String?
  qrCode        QRCode?     @relation(fields: [qrCodeId], references: [id])
  lat           Float?
  lng           Float?
  deviceInfo    String?
  createdAt     DateTime    @default(now())
}

model QRCode {
  id            String      @id @default(cuid())
  destinationId String
  destination   Destination @relation(fields: [destinationId], references: [id])
  code          String      @unique @default(cuid())
  label         String?
  isActive      Boolean     @default(true)
  checkins      CheckIn[]
  createdAt     DateTime    @default(now())
}

model Itinerary {
  id        String          @id @default(cuid())
  userId    String
  user      User            @relation(fields: [userId], references: [id])
  name      String
  days      ItineraryDay[]
  isPublic  Boolean         @default(false)
  createdAt DateTime        @default(now())
  updatedAt DateTime        @updatedAt
}

model ItineraryDay {
  id          String      @id @default(cuid())
  itineraryId String
  itinerary   Itinerary   @relation(fields: [itineraryId], references: [id])
  dayNumber   Int
  date        DateTime?
  items       Json        // Array of {destinationId, time, notes}
}

model Tag {
  id           String        @id @default(cuid())
  name         String        @unique
  destinations Destination[]
}

// NextAuth required models
model Account { ... }
model Session { ... }
model VerificationToken { ... }
```

---

## Feature Specifications

### 1. Public Homepage
- Full-width hero with high-quality Naawan photo, headline, and smart search bar
- Featured destination cards (photo-driven, large)
- Tourism circuits section with color-coded circuit cards
- Interactive mini-map preview (Leaflet) showing destination pins
- "Plan Your Trip" CTA linking to itinerary builder
- Stats strip: number of destinations, visitors, circuits
- Mobile-first, no heavy gradients

### 2. Destination Browsing
- Grid layout with large photo cards
- Filter by: category, circuit, entry fee (free/paid), rating
- Search by name or tag
- Each card: cover photo, name, category badge, short description, rating stars, distance indicator
- Destination detail page: full gallery slider, description, map pin, opening hours, entry fee, QR check-in button, related destinations

### 3. Interactive Map
- Full-screen Leaflet map
- Custom color-coded markers per category
- Popup on marker click: photo thumbnail, name, link to detail
- Filter sidebar: toggle categories on/off
- Cluster markers when zoomed out
- "Use my location" button

### 4. QR Check-in System
- Each destination has one or more QR codes
- Scanning QR records a CheckIn with timestamp, optional user identity, GPS
- `/scan/[code]` page handles scan resolution — shows destination info + confirmation
- QR Scanner page (`/scan`) uses `html5-qrcode` for camera scanning
- Dashboard: generate/print QR codes per destination, see scan history

### 5. Itinerary Builder
- Drag-and-drop day planner (using `@dnd-kit/core`)
- Add destinations from search
- Assign time slots per destination
- Add notes per stop
- See itinerary on mini-map
- Save itinerary (auth required) or export as PDF
- Share itinerary via link

### 6. Tourism Circuits
- Predefined themed routes (e.g., "Coastal Loop", "Heritage Trail", "Eco Adventure")
- Circuit detail: list of destinations in order, estimated duration, difficulty
- Map trace of circuit path
- Progress tracker if user has checked into circuit stops

### 7. Admin/Officer Dashboard
- Protected by Auth.js — only OFFICER and ADMIN roles
- Sidebar navigation
- Overview page: total destinations, total check-ins this month, active QR codes, top destinations (chart)
- Destination management: create, edit, delete, publish/unpublish, manage gallery
- QR code management: generate new, deactivate, download as PNG
- Analytics: visitor trends (line chart), check-ins per destination (bar chart), heatmap calendar, export CSV
- User management (ADMIN only): list users, change roles, ban users

### 8. Authentication
- Email/password sign-in
- Google OAuth
- Role-based access control via Auth.js middleware
- Session stored in database

---

## UI/UX Principles

### What it must look and feel like
- **Airbnb Experiences** — photo-first, warm, trustworthy
- **Klook** — activity discovery, badge-heavy cards, clean filters
- **Official Philippine tourism sites** — pride, culture, trust

### Color Palette
```
Background:   #FAFAF9 (warm white / stone-50)
Surface:      #FFFFFF
Border:       #E7E5E4 (stone-200)
Text primary: #1C1917 (stone-900)
Text muted:   #78716C (stone-500)
Accent green: #059669 (emerald-600)  — primary CTA, badges
Accent blue:  #0284C7 (sky-600)      — map, links
Accent warm:  #D97706 (amber-600)    — ratings, highlights
Error:        #DC2626 (red-600)
```

### Typography
- Headings: `font-serif` or `font-sans` semibold/bold, tight tracking
- Body: `font-sans` regular, comfortable line-height
- Labels/badges: `font-sans` medium, uppercase tracking

### Component Style Rules
- Cards: `rounded-2xl`, `shadow-sm`, hover `shadow-md` transition
- Buttons: `rounded-xl`, emerald primary, stone secondary
- Inputs: `rounded-xl`, stone border, focus emerald ring
- Badges: `rounded-full`, small, colored by category
- No heavy glassmorphism — max `backdrop-blur-sm` with very low opacity
- Subtle `transition-all duration-200` on interactive elements

### Category Badge Colors
```
BEACH:         sky-100 text-sky-700
MOUNTAIN:      emerald-100 text-emerald-700
HERITAGE:      amber-100 text-amber-700
NATURE:        green-100 text-green-700
ADVENTURE:     orange-100 text-orange-700
CULTURAL:      purple-100 text-purple-700
FOOD:          rose-100 text-rose-700
ACCOMMODATION: stone-100 text-stone-700
```

---

## Data Flow & Patterns

### Server Actions (mutations)
```typescript
// lib/services/destinations.service.ts
export async function createDestination(data: CreateDestinationInput) {
  const validated = createDestinationSchema.parse(data)
  return prisma.destination.create({ data: validated })
}

// app/(dashboard)/destinations/new/page.tsx — Server Action
async function handleCreate(formData: FormData) {
  "use server"
  const result = await createDestination(...)
  revalidatePath("/dashboard/destinations")
  redirect("/dashboard/destinations")
}
```

### TanStack Query (client-side data)
```typescript
// hooks/use-destinations.ts
export function useDestinations(filters: DestinationFilters) {
  return useQuery({
    queryKey: ["destinations", filters],
    queryFn: () => fetchDestinations(filters),
    staleTime: 1000 * 60 * 5,
  })
}
```

### Zustand (UI state)
```typescript
// stores/itinerary.store.ts
interface ItineraryStore {
  days: ItineraryDay[]
  addDestination: (dayIndex: number, destination: Destination) => void
  removeDestination: (dayIndex: number, itemId: string) => void
  reorderDays: (from: number, to: number) => void
}
```

### Zod Validation
```typescript
// lib/validations/destination.schema.ts
export const createDestinationSchema = z.object({
  name: z.string().min(2).max(100),
  slug: z.string().min(2).max(100).regex(/^[a-z0-9-]+$/),
  description: z.string().min(10),
  shortDesc: z.string().min(10).max(200),
  category: z.nativeEnum(Category),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  // ...
})
export type CreateDestinationInput = z.infer<typeof createDestinationSchema>
```

---

## Environment Variables

```env
# .env.local
DATABASE_URL="postgresql://..."
NEXTAUTH_SECRET="..."
NEXTAUTH_URL="http://localhost:3000"
GOOGLE_CLIENT_ID="..."
GOOGLE_CLIENT_SECRET="..."
NEXT_PUBLIC_MAPBOX_TOKEN="..."          # if using Mapbox
NEXT_PUBLIC_APP_URL="http://localhost:3000"
CLOUDINARY_CLOUD_NAME="..."            # image uploads
CLOUDINARY_API_KEY="..."
CLOUDINARY_API_SECRET="..."
```

Always validate env vars at startup via `lib/env.ts` using Zod:
```typescript
import { z } from "zod"

const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  NEXTAUTH_SECRET: z.string().min(1),
  // ...
})

export const env = envSchema.parse(process.env)
```

---

## Common Implementation Patterns

### Protected Route (Server Component)
```typescript
import { auth } from "@/lib/auth/auth"
import { redirect } from "next/navigation"

export default async function DashboardPage() {
  const session = await auth()
  if (!session || session.user.role === "TOURIST") {
    redirect("/login")
  }
  // ...
}
```

### Prisma Singleton
```typescript
// lib/db/prisma.ts
import { PrismaClient } from "@prisma/client"

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({ log: ["query"] })

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma
}
```

### API Route Handler (typed)
```typescript
// app/api/destinations/route.ts
import { NextRequest, NextResponse } from "next/server"
import { type ApiResponse } from "@/types/api"

export async function GET(req: NextRequest): Promise<NextResponse<ApiResponse<Destination[]>>> {
  try {
    const destinations = await getDestinations()
    return NextResponse.json({ success: true, data: destinations })
  } catch (error) {
    return NextResponse.json(
      { success: false, error: "Failed to fetch destinations" },
      { status: 500 }
    )
  }
}
```

### Loading State Pattern
Every data-fetching page must have:
- `loading.tsx` — skeleton UI using `LoadingSkeleton` component
- `error.tsx` — error boundary with retry button
- Empty state when data array is empty — use `EmptyState` component

### Image Handling
- Use `next/image` with `fill` for card images, explicit `width/height` for fixed sizes
- Store images in Cloudinary; save URL string in DB
- Always provide `alt` text
- Use `priority` on above-the-fold hero images

---

## QR Code Implementation

### Generation
```typescript
// lib/utils/qr.ts
import QRCode from "qrcode"

export async function generateQRDataURL(code: string): Promise<string> {
  const url = `${process.env.NEXT_PUBLIC_APP_URL}/scan/${code}`
  return QRCode.toDataURL(url, {
    width: 400,
    margin: 2,
    color: { dark: "#1C1917", light: "#FAFAF9" },
  })
}
```

### Scanning
```typescript
// components/features/qr-scanner.tsx — Client Component
"use client"
import { Html5QrcodeScanner } from "html5-qrcode"
// Initialize scanner on mount, parse scanned code, redirect to /scan/[code]
```

---

## Map Implementation (Leaflet)

```typescript
// components/shared/map-preview.tsx — Client Component
"use client"
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet"
import "leaflet/dist/leaflet.css"

// Fix Leaflet default icon issue in Next.js
// Use dynamic import with ssr: false for the map container
```

Always wrap map component in `dynamic(() => import("..."), { ssr: false })` because Leaflet requires `window`.

---

## Analytics Implementation

### Data to track
- Check-ins per destination (daily, weekly, monthly)
- Unique visitors (by session/device)
- Most visited destinations
- Visit time heatmap (hour of day × day of week)
- Category distribution pie chart
- Month-over-month visitor growth

### Charts (Recharts)
- `<LineChart>` — visitor trend over time
- `<BarChart>` — check-ins per destination
- `<PieChart>` — category distribution
- `<AreaChart>` — monthly growth
- All charts must be responsive using `<ResponsiveContainer>`

---

## Performance Requirements

- Lighthouse score target: ≥ 90 on all metrics
- Images: WebP format, lazy loading (except hero)
- Static generation for public destination pages via `generateStaticParams`
- ISR (Incremental Static Regeneration): `revalidate = 3600` for destination detail pages
- Code splitting: dynamic imports for map, QR scanner, chart-heavy pages
- No layout shift: reserve image dimensions with `aspect-ratio`

---

## Accessibility Requirements

- All images have descriptive `alt` text
- Color contrast ratio ≥ 4.5:1 for normal text
- Focus indicators visible on all interactive elements
- Skip-to-content link in layout
- Keyboard navigation works throughout
- ARIA labels on icon-only buttons
- Form inputs have associated `<label>` elements
- Use `<main>`, `<nav>`, `<header>`, `<footer>`, `<section>` semantic elements

---

## SEO Requirements

- `generateMetadata` on all public pages
- OpenGraph image per destination
- Structured data (JSON-LD) for destinations (TouristAttraction schema)
- `sitemap.ts` at app root
- `robots.ts` at app root
- Canonical URLs
- Description meta tag ≤ 160 characters

---

## Testing Strategy

- Unit tests: Zod schemas, utility functions (`vitest`)
- Integration tests: API route handlers with test database
- E2E tests: critical flows — browse destination, QR scan, dashboard login (`playwright`)
- No snapshot tests

---

## Commit & File Standards

- One feature per commit
- File names: `kebab-case.tsx`
- Component names: `PascalCase`
- Hook names: `useKebabCase`
- Store names: `kebabCase.store.ts`
- Service names: `kebabCase.service.ts`
- Schema names: `kebabCase.schema.ts`

---

## Out of Scope (Do Not Build)

- Payment processing
- Hotel booking engine
- User reviews/comments (Phase 2)
- Mobile native app
- Real-time chat
- Multi-language (English only for now)

---

## Seed Data Requirements

The `prisma/seed.ts` file must seed:
- 3 tourism circuits
- 12–15 destinations across Naawan (with real coordinates near Naawan, Misamis Oriental: ~8.47°N, 124.35°E)
- Sample categories distributed across all enum values
- 2 admin users, 1 officer user, 2 tourist users
- Sample QR codes per destination
- Sample check-in records for analytics

---

## Quick-Start Commands

```bash
# Install dependencies
pnpm install

# Setup database
pnpm prisma generate
pnpm prisma migrate dev --name init
pnpm prisma db seed

# Run dev server
pnpm dev

# Type check
pnpm tsc --noEmit

# Lint
pnpm lint

# Build
pnpm build
```

---

## Agent Behavior Rules

1. **Always read this file before starting any implementation task.**
2. **Never skip TypeScript types** — define types in `/types` before implementing features.
3. **Never skip Zod schemas** — define validation schemas before writing service functions.
4. **Always implement loading, empty, and error states** for every data-fetching component.
5. **Always use the exact color palette** defined above — do not invent new colors.
6. **Never use inline styles** — use Tailwind classes only.
7. **Never generate placeholder lorem ipsum** — write realistic Naawan tourism copy.
8. **Check shadcn/ui component availability** before building a custom component.
9. **Mobile-first always** — write `sm:` overrides, not the reverse.
10. **Test the happy path AND edge cases** before marking a task complete.
11. **When adding a new page**, add metadata via `generateMetadata` or `export const metadata`.
12. **When adding a new model**, update `prisma/schema.prisma` AND `prisma/seed.ts`.
13. **When adding a new env var**, update `.env.example` AND `lib/env.ts`.
14. **Prefer Server Components** — only reach for `"use client"` when the feature genuinely requires it.
15. **Never commit `.env.local`** — it is gitignored.
