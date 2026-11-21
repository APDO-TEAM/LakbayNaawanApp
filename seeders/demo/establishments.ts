/**
 * Establishments seeder (#221) — DEMO DATABASE ONLY.
 *
 *   pnpm demo:seed:establishments            complete existing records and add the sample ones (safe to re-run)
 *   pnpm demo:seed:establishments --remove   remove the sample establishments, events and managers
 *
 * 1. Completes missing details of the existing (copied) records with sample values, in the demo
 *    database only: a spot's category, themes and cover photo; a dining place's location and hours;
 *    an accommodation's check-in/out times and a room when it has none. Values already there are kept.
 * 2. Adds sample tourist spots, dining places, accommodations (with rooms), Things to Do offerings and
 *    events (seeders/demo/data.ts), so each list has 20+ records. Every name ends in "(Sample)" and
 *    every photo is a labeled placeholder. Records already there (same slug) are skipped, so a
 *    re-run adds nothing twice.
 * 3. Categories, tags, amenities and Things to Do categories are the Admin's existing ones (no new
 *    categories). Spots get the Itinerary Themes that fit their category; themes already assigned to
 *    real spots are left alone.
 * 4. Each sample tourist spot gets its own manager account (manager.<slug>@demo.lakbaynaawan.ph,
 *    password DEMO_PASSWORD), who sees only that spot.
 */
import { hash } from "bcryptjs"
import { args, connectDemo, DEMO_PASSWORD, inTransaction, insertRows, sampleId, seeded, TAG, TERMINAL_SLUG, type Db } from "./lib"
import { BARANGAY_FALLBACK, DININGS, EVENTS, SPOTS, STAYS } from "./data"

const slugify = (s: string) => s.toLowerCase().replace(/\(sample.*?\)/g, "sample").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
const ph = (kind: string, v: 1 | 2 = 1) => `/demo/placeholders/${kind}-${v}.jpg`
const mapsUrl = (lat: number, lng: number) => `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`

// The Itinerary Themes that fit a category; every published destination is part of the Complete Tourism Circuit
const THEMES_FOR: Record<string, string[]> = {
  Beach: ["COMPLETE_CIRCUIT", "RELAXATION_WELLNESS"],
  Mountain: ["COMPLETE_CIRCUIT", "MOUNTAIN_ADVENTURE", "NATURE_WATERFALLS"],
  Nature: ["COMPLETE_CIRCUIT", "NATURE_WATERFALLS", "RELAXATION_WELLNESS"],
  Adventure: ["COMPLETE_CIRCUIT", "MOUNTAIN_ADVENTURE", "NATURE_WATERFALLS"],
  Heritage: ["COMPLETE_CIRCUIT"],
  Cultural: ["COMPLETE_CIRCUIT"],
}

export async function seedEstablishments(db: Db, log = console.log) {
  const { rand, pick } = seeded(221)
  const jitter = () => (rand() - 0.5) * 0.008
  const byName = async (table: string) => new Map((await db.q<{ id: string; name: string }>(`select id, name from "${table}"`)).map((r) => [r.name, r.id]))
  // One query at a time: a pg client runs queries in sequence
  const categories = await byName("Category"), activities = await byName("Activity"), amenities = await byName("Amenity"), tags = await byName("DiningTag")
  const spotRows = await db.q<{ id: string; name: string; slug: string; lat: number; lng: number; barangay: string | null }>(`select id, name, slug, lat, lng, barangay from "TouristSpot"`)
  // A barangay's location: the middle of its places, or the fallback for barangays with none
  const center = (b: string) => {
    const xs = spotRows.filter((s) => s.barangay === b && s.slug !== TERMINAL_SLUG)
    return xs.length ? { lat: xs.reduce((a, s) => a + s.lat, 0) / xs.length, lng: xs.reduce((a, s) => a + s.lng, 0) / xs.length } : BARANGAY_FALLBACK[b] ?? BARANGAY_FALLBACK.Poblacion
  }
  const counts: Record<string, number> = {}
  const add = (k: string, n = 1) => { counts[k] = (counts[k] ?? 0) + n }

  await inTransaction(db, async () => {
    // ── 1. Complete the existing records (demo only; values already there are kept) ──
    for (const s of await db.q<{ id: string; name: string; category: string | null; nthemes: number | null; coverImage: string | null; status: string; slug: string }>(
      `select s.id, s.name, c.name as category, cardinality(s.themes) as nthemes, s."coverImage", s.status, s.slug from "TouristSpot" s left join "Category" c on c.id = s."categoryId"`)) {
      if (s.slug === TERMINAL_SLUG) continue
      let cat = s.category
      if (!cat) {
        cat = /beach|resort|cove|shore/i.test(s.name) ? "Beach" : /falls|spring|cascade/i.test(s.name) ? "Nature" : /peak|mountain|ridge/i.test(s.name) ? "Mountain" : null
        if (cat && categories.has(cat)) { await db.q(`update "TouristSpot" set "categoryId" = $2 where id = $1`, [s.id, categories.get(cat)]); add("spot categories filled") }
      }
      if (s.status === "PUBLISHED" && cat && !s.nthemes && THEMES_FOR[cat]) {
        await db.q(`update "TouristSpot" set themes = $2 where id = $1`, [s.id, THEMES_FOR[cat]]); add("spot themes filled")
      }
      if (!s.coverImage) {
        const r = await db.q(`update "TouristSpot" t set "coverImage" = i.url from (select url from "TouristSpotImage" where "spotId" = $1 order by "isCover" desc, "order" limit 1) i where t.id = $1 returning t.id`, [s.id])
        if (r.length) add("spot covers filled")
      }
    }
    for (const d of await db.q<{ id: string; barangay: string | null; lat: number | null; openingTime: string | null }>(`select id, barangay, lat, "openingTime" from "DiningEstablishment"`)) {
      if (d.lat == null) {
        const c = center(d.barangay ?? "Poblacion")
        const lat = c.lat + jitter(), lng = c.lng + jitter()
        await db.q(`update "DiningEstablishment" set lat = $2, lng = $3, "googleMapsUrl" = coalesce("googleMapsUrl", $4) where id = $1`, [d.id, lat, lng, mapsUrl(lat, lng)]); add("dining locations filled")
      }
      if (!d.openingTime) { await db.q(`update "DiningEstablishment" set "openingTime" = '08:00', "closingTime" = coalesce("closingTime", '20:00') where id = $1`, [d.id]); add("dining hours filled") }
    }
    for (const a of await db.q<{ id: string; checkInTime: string | null; rooms: string }>(`select a.id, a."checkInTime", (select count(*) from "RoomType" r where r."accommodationId" = a.id) rooms from "Accommodation" a`)) {
      if (!a.checkInTime) { await db.q(`update "Accommodation" set "checkInTime" = '14:00', "checkOutTime" = coalesce("checkOutTime", '12:00') where id = $1`, [a.id]); add("check-in times filled") }
      if (Number(a.rooms) === 0) {
        await insertRows(db, "RoomType", [{ id: sampleId(), accommodationId: a.id, name: "Standard Room (Sample)", capacity: 2, pricePerNight: 1500, imageUrls: [ph("room")], updatedAt: new Date() }]); add("rooms filled")
      }
    }

    // ── 2. Sample tourist spots, each with its own manager ──
    const passwordHash = await hash(DEMO_PASSWORD, 12)
    const existingSlugs = new Set(spotRows.map((s) => s.slug))
    const newSpotIds = new Map<string, string>()
    for (const [i, s] of SPOTS.entries()) {
      const slug = slugify(s.name)
      const found = spotRows.find((r) => r.slug === slug)
      if (found) { newSpotIds.set(s.name, found.id); continue }
      const c = center(s.barangay), lat = c.lat + jitter(), lng = c.lng + jitter()
      const managerId = sampleId()
      await insertRows(db, "User", [{ id: managerId, email: `manager.${slug}@demo.lakbaynaawan.ph`, name: `Demo Manager — ${s.name}`, role: "MANAGER", status: "ACTIVE", password: passwordHash, updatedAt: new Date() }])
      const id = sampleId()
      const v = (i % 2 + 1) as 1 | 2
      await insertRows(db, "TouristSpot", [{
        id, name: s.name, slug, description: `${s.about}\n\nThis is a sample destination for testing the LakbayNaawan demo. It is not a real establishment.`,
        shortDesc: s.short, address: `Brgy. ${s.barangay}, Naawan, Misamis Oriental`, barangay: s.barangay, lat, lng,
        coverImage: ph(s.photo, v), status: "PUBLISHED", adultFee: s.adult, childFee: Math.round(s.adult / 2), seniorFee: Math.round(s.adult * 0.8), entryFee: s.adult,
        openingTime: s.open, closingTime: s.close, contactEmail: `info.${slug}@demo.lakbaynaawan.ph`, googleMapsUrl: mapsUrl(lat, lng),
        travelTips: s.tips, safetyNotes: s.safety, rulesAndRegulations: "No littering. Follow the staff's instructions.",
        categoryId: categories.get(s.category) ?? null, managerId, themes: THEMES_FOR[s.category] ?? ["COMPLETE_CIRCUIT"], updatedAt: new Date(),
      }])
      await insertRows(db, "TouristSpotImage", [
        { id: sampleId(), spotId: id, url: ph(s.photo, v), alt: `${s.name} (sample photo)`, order: 0, isCover: true },
        { id: sampleId(), spotId: id, url: ph(s.photo === "waterfall" ? "nature" : "activity", v === 1 ? 2 : 1), alt: `${s.name} (sample photo)`, order: 1, isCover: false },
      ])
      for (const a of s.amenities) if (amenities.has(a)) await db.q(`insert into "_AmenityToTouristSpot"("A","B") values ($1,$2) on conflict do nothing`, [amenities.get(a), id])
      for (const a of s.activities) {
        const aid = activities.get(a)
        if (!aid) continue
        await db.q(`insert into "_ActivityToTouristSpot"("A","B") values ($1,$2) on conflict do nothing`, [aid, id])
        await insertRows(db, "ActivityOffering", [{
          // #246: the manager's own activity name; sample ones are already reviewed and approved
          id: sampleId(), activityId: aid, name: a, spotId: id, photoUrl: ph("activity", v), photoUrls: [ph("activity", v)],
          description: `${a} at ${s.name.replace(" (Sample)", "")}. ${s.short} ${s.about.split(". ")[0]}.`,
          bestTimeToVisit: `${s.open}–${s.close}`, accessInfo: "Included in the entrance fee",
          visitorTips: `Bring water, sunscreen and comfortable clothes. ${s.safety}`, isActive: true, createdById: managerId,
          approvalStatus: "APPROVED", reviewedAt: new Date(), updatedAt: new Date(),
        }])
        add("Things to Do offerings")
      }
      newSpotIds.set(s.name, id)
      existingSlugs.add(slug)
      add("tourist spots"); add("manager accounts")
    }

    // ── 3. Sample dining places ──
    const diningSlugs = new Set((await db.q<{ slug: string }>(`select slug from "DiningEstablishment"`)).map((r) => r.slug))
    for (const [i, d] of DININGS.entries()) {
      const slug = slugify(d.name)
      if (diningSlugs.has(slug)) continue
      const c = center(d.barangay), lat = c.lat + jitter(), lng = c.lng + jitter()
      const id = sampleId(), v = (i % 2 + 1) as 1 | 2
      await insertRows(db, "DiningEstablishment", [{
        id, name: d.name, slug, shortDesc: d.short, description: `${d.short} Popular for ${d.specialties.toLowerCase()}.\n\nThis is a sample dining place for testing the LakbayNaawan demo. It is not a real establishment.`,
        address: `Brgy. ${d.barangay}, Naawan, Misamis Oriental`, barangay: d.barangay, lat, lng, coverImage: ph("dining", v),
        recommendedMeals: d.meals, priceMin: d.min, priceMax: d.max, availability: "AVAILABLE", openingTime: d.open, closingTime: d.close,
        avgWaitMinutes: pick([10, 15, 20]), specialties: d.specialties, googleMapsUrl: mapsUrl(lat, lng),
        placeSpotId: d.atSpot ? newSpotIds.get(d.atSpot) ?? null : null, updatedAt: new Date(),
      }])
      await insertRows(db, "DiningImage", [
        { id: sampleId(), diningId: id, url: ph("dining", v), alt: `${d.name} (sample photo)`, order: 0, isCover: true, imageType: "GENERAL" },
        { id: sampleId(), diningId: id, url: ph("menu", v), alt: `${d.name} menu (sample)`, order: 1, isCover: false, imageType: "MENU" },
      ])
      for (const t of d.tags) if (tags.has(t)) await db.q(`insert into "_DiningEstablishmentToDiningTag"("A","B") values ($1,$2) on conflict do nothing`, [id, tags.get(t)])
      if (d.atSpot && newSpotIds.get(d.atSpot)) await db.q(`insert into "_DiningEstablishmentToTouristSpot"("A","B") values ($1,$2) on conflict do nothing`, [id, newSpotIds.get(d.atSpot)])
      add("dining places")
    }

    // ── 4. Sample accommodations with rooms ──
    const staySlugs = new Set((await db.q<{ slug: string }>(`select slug from "Accommodation"`)).map((r) => r.slug))
    for (const [i, s] of STAYS.entries()) {
      const slug = slugify(s.name)
      if (staySlugs.has(slug)) continue
      const c = center(s.barangay), lat = c.lat + jitter(), lng = c.lng + jitter()
      const id = sampleId(), v = (i % 2 + 1) as 1 | 2
      await insertRows(db, "Accommodation", [{
        id, name: s.name, slug, shortDesc: s.short, description: `${s.short}\n\nThis is a sample accommodation for testing the LakbayNaawan demo. It is not a real establishment.`,
        address: `Brgy. ${s.barangay}, Naawan, Misamis Oriental`, barangay: s.barangay, lat, lng, coverImage: ph("stay", v), status: "PUBLISHED",
        accommodationType: s.type, checkInTime: "14:00", checkOutTime: "12:00", contactEmail: `stay.${slug}@demo.lakbaynaawan.ph`, googleMapsUrl: mapsUrl(lat, lng),
        spotId: s.atSpot ? newSpotIds.get(s.atSpot) ?? null : null, updatedAt: new Date(),
      }])
      await insertRows(db, "AccommodationImage", [
        { id: sampleId(), accommodationId: id, url: ph("stay", v), alt: `${s.name} (sample photo)`, order: 0, isCover: true },
        { id: sampleId(), accommodationId: id, url: ph("room", v), alt: `${s.name} room (sample photo)`, order: 1, isCover: false },
      ])
      await insertRows(db, "RoomType", s.rooms.map(([name, capacity, price], k) => ({
        id: sampleId(), accommodationId: id, name, capacity, pricePerNight: price, isAvailable: true, bedCount: Math.max(1, Math.ceil(capacity / 2)),
        bedType: capacity > 2 ? "Double + Single" : "Double", amenities: k ? ["Fan", "Private bathroom"] : ["Air-conditioning", "Private bathroom"], imageUrls: [ph("room", ((k % 2) + 1) as 1 | 2)], updatedAt: new Date(),
      })))
      for (const a of s.amenities) if (amenities.has(a)) await db.q(`insert into "_AccommodationToAmenity"("A","B") values ($1,$2) on conflict do nothing`, [id, amenities.get(a)])
      add("accommodations"); add("rooms", s.rooms.length)
    }

    // ── 5. Sample events (past, ongoing, upcoming and one cancelled) — Events Management fields (#159) ──
    const EVENT_CATEGORY: Record<string, string> = { Festival: "FESTIVAL", "Cultural Heritage": "CULTURAL", Bonfire: "ENTERTAINMENT", Boating: "ENTERTAINMENT", Sightseeing: "ENTERTAINMENT" }
    const today = new Date(); today.setHours(8, 0, 0, 0)
    const eventFields = (title: string, activity: string, venue: string, offset: number, days: number, fee: string) => {
      const eventStartAt = new Date(today.getTime() + offset * 86_400_000)
      const eventEndAt = new Date(eventStartAt.getTime() + (days - 1) * 86_400_000 + 9 * 3_600_000)
      const amount = Number(fee.match(/₱(\d+)/)?.[1] ?? 0)
      const spot = spotRows.find((r) => r.name === venue)
      return {
        category: EVENT_CATEGORY[activity] ?? "COMMUNITY", venue: venue.replace(" (Sample)", ""), address: `${spot?.barangay ? `Brgy. ${spot.barangay}, ` : ""}Naawan, Misamis Oriental`,
        lat: spot?.lat ?? null, lng: spot?.lng ?? null, organizer: "Naawan Tourism Office (sample)", entranceFee: amount > 0 ? amount : null,
        eventStartAt, eventEndAt,
        // Shown on the website from a month before until the event ends
        startAt: new Date(eventStartAt.getTime() - 30 * 86_400_000), endAt: eventEndAt,
      }
    }
    const existingEvents = await db.q<{ id: string; title: string; venue: string | null }>(`select id, title, venue from "ActivityAdvertisement"`)
    for (const [i, [title, activity, venue, offset, days, fee]] of EVENTS.entries()) {
      const f = eventFields(title, activity, venue, offset, days, fee)
      const cancelled = /Cancelled/.test(title)
      const description = `${title.replace(/ \(Sample.*\)/, "")} at ${f.venue}, Naawan. ${fee}.${cancelled ? " This event was cancelled." : ""}\n\nSample event for testing the LakbayNaawan demo.`
      const found = existingEvents.find((e) => e.title === title)
      if (found) {
        // An older sample event gets the new details once
        if (!found.venue && found.id.startsWith(TAG)) {
          await db.q(`update "ActivityAdvertisement" set category=$2, venue=$3, address=$4, lat=$5, lng=$6, organizer=$7, "entranceFee"=$8, "eventStartAt"=$9, "eventEndAt"=$10, "startAt"=$11, "endAt"=$12, description=$13 where id=$1`,
            [found.id, f.category, f.venue, f.address, f.lat, f.lng, f.organizer, f.entranceFee, f.eventStartAt, f.eventEndAt, f.startAt, f.endAt, description])
          add("events completed")
        }
        continue
      }
      await insertRows(db, "ActivityAdvertisement", [{
        id: sampleId(), activityId: activities.get(activity) ?? null, imageUrl: ph("event", ((i % 2) + 1) as 1 | 2), title, description,
        ...f, isActive: !cancelled, updatedAt: new Date(),
      }])
      add("events")
    }
  })

  const total = (await db.q<Record<string, string>>(`select
    (select count(*) from "TouristSpot" where status = 'PUBLISHED' and slug <> '${TERMINAL_SLUG}') spots,
    (select count(*) from "DiningEstablishment") dining, (select count(*) from "Accommodation" where status = 'PUBLISHED') stays,
    (select count(*) from "ActivityOffering" where "isActive" and "approvalStatus" = 'APPROVED' and "deletedAt" is null) offerings, (select count(*) from "ActivityAdvertisement") events`))[0]
  log(`Establishments: ${Object.entries(counts).map(([k, n]) => `${n} ${k}`).join(", ") || "nothing new"}`)
  log(`  now ${total.spots} tourist spots, ${total.dining} dining places, ${total.stays} accommodations, ${total.offerings} Things to Do offerings, ${total.events} events`)
}

export async function removeEstablishments(db: Db, log = console.log) {
  await inTransaction(db, async () => {
    const n: Record<string, number> = {}
    // What testers attached to the sample spots goes with them (itinerary stops, reviews, check-ins, saved places, QR codes)
    for (const t of ["ItineraryStop", "Feedback", "VisitorLog", "SavedPlace", "QRCode"]) {
      n[t] = (await db.q(`delete from "${t}" where "spotId" like '${TAG}%' returning id`)).length
    }
    for (const t of ["ActivityAdvertisement", "ActivityOffering", "DiningEstablishment", "Accommodation", "TouristSpot"]) {
      n[t] = (await db.q(`delete from "${t}" where id like '${TAG}%' returning id`)).length
    }
    // Sample rooms added to copied accommodations; the sample spots' managers
    n.RoomType = (await db.q(`delete from "RoomType" where id like '${TAG}%' returning id`)).length
    n.managers = (await db.q(`delete from "User" where id like '${TAG}%' and role = 'MANAGER' returning id`)).length
    log("Establishments: removed", n, "(filled-in details of copied records stay until the next `pnpm db:seed:demo`)")
  })
}

if (process.argv[1]?.endsWith("establishments.ts")) {
  (async () => {
    const db = await connectDemo()
    if (args.has("--remove")) await removeEstablishments(db)
    else await seedEstablishments(db)
    await db.end()
  })().catch((e) => { console.error(e); process.exit(1) })
}
