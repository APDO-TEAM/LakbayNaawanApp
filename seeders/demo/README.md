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

## Everything at once

```bash
pnpm demo:seed            # establishments → fare routes → travel guides; safe to run again
pnpm demo:seed --remove   # take out everything the seeders added
```

## Establishments (#221)

```bash
pnpm demo:seed:establishments            # safe to run again
pnpm demo:seed:establishments --remove
```

1. **Completes existing records**, in the demo database only. A copied record keeps the values it
   already has; only missing details get sample values: a spot's category, Itinerary Themes and cover photo, a
   dining place's location and hours, an accommodation's check-in/out times, and a room when it has none.
2. **Adds sample places** (`data.ts`), so each list has 20+ records. On the demo now: 24 tourist spots, 22 dining places,
   21 accommodations (with rooms and prices), 37 Things to Do offerings and 20 events (past, ongoing,
   upcoming and one cancelled).
   - They are in Naawan's real barangays, near each barangay's other places.
   - Every name ends in **(Sample)**. Every description says it is not a real establishment.
   - Every photo is a labeled placeholder (`public/demo/placeholders`, "Sample photo · Demo data"). No photo
     of another place is passed off as theirs.
3. **Uses the Admin's own lists:** existing categories, dining tags, amenities and Things to Do categories.
   No new categories are created. Sample spots get the Itinerary Themes that fit their category.
   Themes already assigned to real spots are left alone.
4. **One manager per sample spot:** `manager.<slug>@demo.lakbaynaawan.ph`, with the `DEMO_PASSWORD` password.
   Each manager sees only that spot.

A record that already exists (same slug or title) is skipped, so nothing is added twice. `--remove`
deletes the sample places, events, rooms and managers, plus anything testers attached to the sample
spots. The details filled into copied records stay until the next `pnpm db:seed:demo`.

The one-year visitor records and reviews (`pnpm db:seed:demo`) are not touched by these seeders.

## Transportation Fare Routes (#222)

```bash
pnpm demo:seed:routes            # add the missing routes; safe to run again
pnpm demo:seed:routes --remove   # remove the sample routes again
```

- **Locations:** Naawan Bus Terminal, Naawan Town Hall and every published tourist spot. A fare route
  in this system runs between two tourist spot records, so dining places and accommodations are reached
  through the spot they belong to.
- **Ride types:** the system's ride types, the ones Add Route offers: Motorcycle, Bajaj and Habal-habal
  (#379, #380, #393). No Tricycle, Jeepney or Van.
- **Which ride fits:** upland spots (mountains, falls, springs, camps, the barangays south of the
  highway) get habal-habal. Places in town and along the coast get motorcycle and Bajaj, and longer
  coastal legs get motorcycle and habal-habal. No other connections are created.
- **Coverage:** every pair of locations, priced both ways, so return trips are covered.
- **What is never changed:** registered fares. A pair that already has a ride is left alone. A re-run
  adds only what is missing, for example routes for newly added spots.
- **Rides that don't fit:** an older sample route whose ride doesn't fit the leg, such as a Tricycle or a
  Bajaj up to an upland spot, is **deactivated**, not deleted. It moves to Deactivated Routes.
- **Fares:** estimates from the road distance (about 1.3× the straight-line distance). The admin list
  marks them **Estimated**. Every route shows its distance and the ride time the itinerary uses.

Run it before the Travel Guide seeder, because guides use these routes for their fares. If you remove
the routes, run the Travel Guide seeder again afterwards.

## Travel Guides (#223)

```bash
pnpm demo:seed:guides            # add or refresh the guides; safe to run again
pnpm demo:seed:guides --remove   # remove the sample guides again
```

- **One guide for every published tourist spot**, starting from Naawan Bus Terminal.
- **The ride** is the registered fare route from the terminal to the spot: habal-habal to upland
  spots, and the cheaper of motorcycle and Bajaj in town. Without a preferred ride, the itinerary
  prices the same cheapest fare, so the guide, the fare routes and the trip cost agree (#393). The step is linked to that route, so the guide always shows the
  route's current fare.
- **Instructions** are short lines in the editor's format (#239), numbered on the spot page and built from
  the spot's coordinates and barangay, for example "From Naawan Bus Terminal, take a habal-habal east,
  inland toward Brgy. Tagbalogo." / "Tell the driver you're going to Kanapulan Falls in Brgy. Tagbalogo."
  / "Get off at Kanapulan Falls entrance." No roads, landmarks or transfers are invented. The page shows
  the distance and time from the map route.
- **No registered route to the spot:** the guide is saved as **Needs Review**. It is inactive, shows in
  Admin → Travel Guide, but is not on the public page until an admin completes and activates it. Its
  fare reads "Fare Not Available".
- **What is kept:** real guides copied from the live site (only a missing travel time is filled in), and
  sample guides an admin has edited. A kept guide's step on a ride that is no longer offered (Tricycle)
  or on a deactivated route moves to the active ride on the same leg. No instruction says "tricycle". Other sample guides are regenerated, so a re-run picks up new spots
  and routes without duplicates.
- **In the admin list:** seeded guides are marked **Sample**.

Tip: `pnpm db:seed:demo` rebuilds the whole demo database from the live site (it wipes the demo
database first). See `docs/demo-seeder.md`.
