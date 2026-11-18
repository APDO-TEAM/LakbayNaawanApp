# Demo seeders

These scripts fill the **demo database** (Supabase project `egnqrzzktcngwmxskngx`, the one the demo
site with the "Demo system" banner uses). They refuse to run against any other database, including the live one.

They need `.env.staging` from the project lead (never commit it):

| Variable | Used for |
|---|---|
| `DEMO_DIRECT_URL` | the demo database |
| `DEMO_PASSWORD` | the password of the demo accounts |

Every row a seeder adds has an id that starts with `demo`. That is how the admin screens mark
them as samples (for example, fares show **Estimated**), and how `--remove` takes out exactly those rows.
Real records copied from the live site keep their own ids and are never changed by `--remove`.

## Transportation Fare Routes (#222)

```bash
pnpm demo:seed:routes            # add the missing routes; safe to run again
pnpm demo:seed:routes --remove   # remove the sample routes again
```

- **Locations:** Naawan Bus Terminal, Naawan Town Hall and every published tourist spot. A fare route
  in this system runs between two tourist spot records, so dining places and accommodations are reached
  through the spot they belong to.
- **Ride types:** only the types registered in Transportation Fare Routes, taken from the real routes.
  A Van (or any other type) is used only when it is registered.
- **Which ride fits:** upland spots (mountains, falls, springs, camps, the barangays south of the
  highway) get habal-habal. Places in town and along the coast get tricycle and Bajaj. No other
  connections are created.
- **Coverage:** every pair of locations, priced both ways, so return trips are covered.
- **What is never changed:** registered fares. A pair that already has a ride is left alone. A re-run
  adds only what is missing, for example routes for newly added spots.
- **Rides that don't fit:** an older sample route whose ride doesn't fit the leg, such as a Bajaj up to
  an upland spot, is taken out.
- **Fares:** estimates from the road distance (about 1.3× the straight-line distance). The admin list
  marks them **Estimated**. Every route shows its distance and the ride time the itinerary uses.

Run it before the Travel Guide seeder, because guides use these routes for their fares. If you remove
the routes, run the Travel Guide seeder again afterwards.

Tip: `pnpm db:seed:demo` rebuilds the whole demo database from the live site (it wipes the demo
database first). See `docs/demo-seeder.md`.
