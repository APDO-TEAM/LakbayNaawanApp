# Demo seeder: a year of sample records

`pnpm db:seed:demo` fills the **demo database** used by the demo site (the one with the "Demo data" banner) with a realistic year of records. It never writes to the live (production) database; it stops if it's pointed anywhere else.

## What it creates

1. **Establishments.** It copies the real tourist spots, dining places, accommodations, rooms, entrance fees, Things to Do, events and fare routes from the live site. Nothing is changed there; it only reads.
   - Real people are not copied. Managers become demo accounts.
   - Real check-ins, reviews and notifications stay on the live site.
2. **Missing details.** It fills these with sample values:
   - entrance fees, opening hours and room prices
   - fare routes between every pair of destinations
   - a Travel Guide for each tourist spot (rides from Naawan Bus Terminal)
3. **One year of activity, ending yesterday.** There's more activity on weekends, in summer and at Christmas.
   - about **2,600 visitor check-ins**, with group size, sex, residence and purpose
   - **tourist spot reviews** (10–24 each), **dining reviews** (6–15 each) and **accommodation reviews** (6–15 each). The comments fit the kind of place, and about 80% are approved.
   - **30 Naawan Tourism Feedback** messages
   - **12 saved itineraries**, made with the app's own itinerary generator

Running it again rebuilds the demo data from scratch: the same mix and patterns, with dates that follow today.

## How to run it

You need two local files from the project lead. They contain passwords, so never commit or share them.

| File | What it gives the seeder |
|---|---|
| `.env.local` | `DATABASE_URL`: the live database, read only, as the source of establishments |
| `.env.staging` | `DEMO_DIRECT_URL`: the demo database to fill; `DEMO_PASSWORD`: the password of the demo accounts |

Then run:

```bash
pnpm install
pnpm db:seed:demo
```

It prints what it added: the spots and fees filled, the visitor check-ins, the reviews and the itineraries. It takes a few minutes. Then open the demo site to check the dashboard, reports, reviews and visitor records.

## Adding more without a rebuild

`pnpm demo:seed` adds sample establishments, fare routes and Travel Guides to the demo database without
wiping it, and can be run again safely. `pnpm demo:seed --remove` takes them out. See
`seeders/demo/README.md`.
