/**
 * Sample establishments for the demo database (#221). Every name ends in "(Sample)": these places are
 * made up for testing and must never be mistaken for real Naawan establishments. Barangays are
 * Naawan's real barangays; locations are placed near the barangay's other places.
 * Photos are labeled placeholders (public/demo/placeholders), never photos of other places.
 */

export type SampleSpot = {
  name: string; barangay: string; category: string; photo: string
  short: string; about: string; adult: number; open: string; close: string
  activities: string[]; amenities: string[]; tips: string; safety: string
}

export const SPOTS: SampleSpot[] = [
  { name: "Patag Hilltop Viewpoint (Sample)", barangay: "Patag", category: "Mountain", photo: "mountain", adult: 30, open: "05:00", close: "18:00",
    short: "A grassy hilltop with a wide view of Macajalar Bay — best at sunrise.",
    about: "A short uphill walk from the barangay road ends at an open grassy summit with a view across the farms of Patag down to Macajalar Bay. Benches and a small shed give shade, and the cool morning breeze makes it a favorite sunrise stop.",
    activities: ["Sightseeing", "Trekking", "Picnic"], amenities: ["Restroom", "Parking"],
    tips: "Come before 6 AM for the sunrise; bring water and a light jacket.", safety: "Stay behind the railing at the edge of the viewpoint." },
  { name: "Tuburan Cold Spring Pool (Sample)", barangay: "Tuburan", category: "Nature", photo: "nature", adult: 20, open: "07:00", close: "17:00",
    short: "Spring-fed pools shaded by old trees, with cottages for families.",
    about: "Clear, cold spring water fills two stone-lined pools under tall trees. Families rent bamboo cottages for the day and bring packed lunches; the shallow pool is safe for children.",
    activities: ["Swimming", "Picnic"], amenities: ["Restroom", "Food Stalls", "Parking"],
    tips: "Weekdays are quiet; cottages fill up on Sundays.", safety: "Children must be with an adult at the deep pool." },
  { name: "Tagbalogo River Picnic Grove (Sample)", barangay: "Tagbalogo", category: "Nature", photo: "nature", adult: 20, open: "07:00", close: "17:00",
    short: "A shaded riverbank for picnics, wading and bird watching.",
    about: "A flat, shaded stretch of the Tagbalogo riverbank with picnic tables and a shallow wading area. Kingfishers and egrets are often seen in the early morning.",
    activities: ["Picnic", "Watching Birds", "Swimming"], amenities: ["Restroom", "Parking"],
    tips: "Bring your own food and take your trash home.", safety: "Avoid the river after heavy rain; the water rises quickly." },
  { name: "Mapulog Pine Ridge Campsite (Sample)", barangay: "Mapulog", category: "Mountain", photo: "mountain", adult: 50, open: "06:00", close: "21:00",
    short: "Tent sites on a pine ridge with bonfire nights and starry skies.",
    about: "Level tent sites along a pine-covered ridge, with a common bonfire area, shared restrooms and drinking water. Overnight campers get a clear view of the stars and the lights of the coast.",
    activities: ["Camping", "Bonfire", "Trail"], amenities: ["Restroom", "Parking"],
    tips: "Book overnight camping a day ahead; tents can be rented.", safety: "Bonfires only in the marked fire pits." },
  { name: "Don Pedro Mangrove Boardwalk (Sample)", barangay: "Don Pedro", category: "Nature", photo: "nature", adult: 30, open: "06:00", close: "17:30",
    short: "A raised boardwalk through mangroves, with a lookout over the bay.",
    about: "A wooden boardwalk winds through a stand of mangroves to a lookout over the bay. Signs explain the mangroves' role in protecting the coast, and fiddler crabs and mudskippers are easy to spot at low tide.",
    activities: ["Marine Ecosystem", "Watching Birds", "Sightseeing"], amenities: ["Restroom", "Parking"],
    tips: "Low tide is best for seeing crabs and mudskippers.", safety: "Stay on the boardwalk; the mud is deep." },
  { name: "Maputi Shoreline Snorkel Cove (Sample)", barangay: "Maputi", category: "Beach", photo: "beach", adult: 50, open: "07:00", close: "17:00",
    short: "A calm cove with clear water and a small reef close to shore.",
    about: "A sheltered cove with a sandy entry and a small patch of reef a few meters out. Snorkel sets can be rented, and a lifeguard is on duty on weekends.",
    activities: ["Swimming", "Beach", "Marine Ecosystem"], amenities: ["Lifeguard", "Restroom", "Food Stalls"],
    tips: "Mornings have the clearest water.", safety: "Do not stand on or touch the coral." },
  { name: "Linangkayan Heritage Chapel Grounds (Sample)", barangay: "Linangkayan", category: "Heritage", photo: "heritage", adult: 0, open: "06:00", close: "18:00",
    short: "A quiet chapel garden used for fiesta processions.",
    about: "A small chapel and garden that serves as the gathering point for the barangay's fiesta procession. Visitors are welcome outside service times.",
    activities: ["Cultural Heritage", "Sightseeing"], amenities: ["Restroom", "Parking"],
    tips: "Dress modestly and keep quiet during services.", safety: "Mind the steps at the chapel entrance." },
  { name: "Lubilan Twin Cascades (Sample)", barangay: "Lubilan", category: "Adventure", photo: "waterfall", adult: 30, open: "07:00", close: "16:00",
    short: "Two small waterfalls reached by a 20-minute forest trail.",
    about: "A marked forest trail leads to two cascades that drop into a shared basin. Local guides lead groups on weekends and explain the plants along the way.",
    activities: ["Waterfall Trekking", "Trekking", "Swimming"], amenities: ["Restroom"],
    tips: "Wear shoes with good grip; the trail is muddy after rain.", safety: "Groups must register at the trail entrance." },
  { name: "Mat-i Farm Trail & Orchard (Sample)", barangay: "Mat-i", category: "Nature", photo: "nature", adult: 40, open: "07:00", close: "17:00",
    short: "A farm walk through orchards, with fresh fruit in season.",
    about: "A guided walk through a working farm and fruit orchard, ending at a hut that serves fresh coconut and seasonal fruit.",
    activities: ["Trail", "Biking", "Picnic"], amenities: ["Restroom", "Food Stalls", "Parking"],
    tips: "Fruit season is May to August.", safety: "Stay on the farm paths." },
  { name: "Poblacion Seaside Sunset Park (Sample)", barangay: "Poblacion", category: "Cultural", photo: "beach", adult: 0, open: "05:00", close: "22:00",
    short: "A seaside park for evening walks, food stalls and sunsets.",
    about: "A landscaped seaside park with walkways, benches and evening food stalls. Families gather here at sunset, and small cultural shows are held on weekends.",
    activities: ["Sightseeing", "Festival"], amenities: ["Food Stalls", "Restroom", "WiFi"],
    tips: "Weekend evenings have live music.", safety: "Keep children away from the seawall edge." },
]

export type SampleDining = { name: string; barangay: string; short: string; tags: string[]; meals: ("BREAKFAST" | "LUNCH" | "DINNER")[]; min: number; max: number; open: string; close: string; specialties: string; atSpot?: string }

export const DININGS: SampleDining[] = [
  { name: "Kusina sa Baybay (Sample)", barangay: "Poblacion", short: "Home-style Filipino meals by the sea.", tags: ["Filipino Cuisine", "Seafood"], meals: ["LUNCH", "DINNER"], min: 80, max: 250, open: "10:00", close: "21:00", specialties: "Sinigang na isda, grilled squid" },
  { name: "Linangkayan Lutong Bahay (Sample)", barangay: "Linangkayan", short: "Carinderia with daily ulam and rice.", tags: ["Local Cuisine", "Filipino Cuisine"], meals: ["BREAKFAST", "LUNCH"], min: 50, max: 120, open: "06:00", close: "15:00", specialties: "Adobo, pinakbet, tinola" },
  { name: "Maputi Grill & Sutukil (Sample)", barangay: "Maputi", short: "Pick your seafood; have it grilled, stewed or raw.", tags: ["Seafood", "Local Cuisine"], meals: ["LUNCH", "DINNER"], min: 150, max: 450, open: "11:00", close: "22:00", specialties: "Kinilaw, grilled tuna belly" },
  { name: "Poblacion Bakeshop & Café (Sample)", barangay: "Poblacion", short: "Fresh bread, pastries and brewed coffee.", tags: ["Café"], meals: ["BREAKFAST"], min: 30, max: 150, open: "05:30", close: "19:00", specialties: "Pandesal, ensaymada, kape" },
  { name: "Kanto Barbecue Hub (Sample)", barangay: "Poblacion", short: "Street-style barbecue and grilled chicken.", tags: ["Local Cuisine", "Fast Food"], meals: ["DINNER"], min: 40, max: 200, open: "16:00", close: "23:00", specialties: "Pork barbecue, isaw, inasal" },
  { name: "Mat-i Farm Kitchen (Sample)", barangay: "Mat-i", short: "Farm-to-table meals near the orchards.", tags: ["Vegetarian-Friendly", "Filipino Cuisine"], meals: ["LUNCH"], min: 120, max: 300, open: "10:00", close: "16:00", specialties: "Vegetable kare-kare, fresh buko", atSpot: "Mat-i Farm Trail & Orchard (Sample)" },
  { name: "Don Pedro Seafood Shack (Sample)", barangay: "Don Pedro", short: "Simple seafood plates beside the mangroves.", tags: ["Seafood"], meals: ["LUNCH", "DINNER"], min: 100, max: 350, open: "10:00", close: "20:00", specialties: "Crab in coconut milk, fried fish", atSpot: "Don Pedro Mangrove Boardwalk (Sample)" },
  { name: "Tagbalogo Halo-Halo Stop (Sample)", barangay: "Tagbalogo", short: "Cold desserts and snacks for trekkers.", tags: ["Local Cuisine", "Vegetarian-Friendly"], meals: ["LUNCH"], min: 35, max: 120, open: "09:00", close: "17:00", specialties: "Halo-halo, banana cue, turon" },
  { name: "Boulevard Silogan (Sample)", barangay: "Poblacion", short: "All-day silog breakfasts near the boulevard.", tags: ["Filipino Cuisine", "Fast Food"], meals: ["BREAKFAST", "LUNCH", "DINNER"], min: 60, max: 150, open: "06:00", close: "22:00", specialties: "Tapsilog, longsilog, bangsilog" },
  { name: "Lubilan Riverside Eatery (Sample)", barangay: "Lubilan", short: "Rice meals and grilled tilapia by the river.", tags: ["Local Cuisine", "Seafood"], meals: ["LUNCH"], min: 70, max: 200, open: "09:00", close: "17:00", specialties: "Grilled tilapia, chicken binakol" },
  { name: "Mapulog Coffee Roasters (Sample)", barangay: "Mapulog", short: "Locally roasted coffee and light meals.", tags: ["Café", "Vegan-Friendly"], meals: ["BREAKFAST", "LUNCH"], min: 80, max: 220, open: "07:00", close: "18:00", specialties: "Pour-over coffee, banana bread" },
  { name: "Naawan Pancit House (Sample)", barangay: "Linangkayan", short: "Noodle dishes for sharing.", tags: ["Filipino Cuisine"], meals: ["LUNCH", "DINNER"], min: 70, max: 280, open: "09:00", close: "20:00", specialties: "Pancit canton, bam-i, lomi" },
  { name: "Tuburan Native Delicacies (Sample)", barangay: "Tuburan", short: "Kakanin and native snacks.", tags: ["Local Cuisine", "Vegetarian-Friendly"], meals: ["BREAKFAST"], min: 20, max: 100, open: "06:00", close: "14:00", specialties: "Suman, puto, bibingka", atSpot: "Tuburan Cold Spring Pool (Sample)" },
  { name: "Patag Hilltop Snack Bar (Sample)", barangay: "Patag", short: "Hot drinks and snacks at the viewpoint.", tags: ["Café", "Fast Food"], meals: ["BREAKFAST", "LUNCH"], min: 30, max: 150, open: "05:00", close: "17:00", specialties: "Hot chocolate, champorado", atSpot: "Patag Hilltop Viewpoint (Sample)" },
]

export type SampleStay = { name: string; barangay: string; type: string; short: string; rooms: [string, number, number][]; amenities: string[]; atSpot?: string }

// rooms: [name, capacity, price per night]
export const STAYS: SampleStay[] = [
  { name: "Baybay Homestay (Sample)", barangay: "Poblacion", type: "Homestay", short: "Family-run rooms a short walk from the sea.", rooms: [["Fan Room", 2, 700], ["Family Room", 4, 1300]], amenities: ["WiFi"] },
  { name: "Maputi Beach Cottages (Sample)", barangay: "Maputi", type: "Resort", short: "Native cottages right on the beach.", rooms: [["Beach Cottage", 4, 1800], ["Couple Cottage", 2, 1200]], amenities: ["Parking", "Restroom"], atSpot: "Maputi Shoreline Snorkel Cove (Sample)" },
  { name: "Linangkayan Pension House (Sample)", barangay: "Linangkayan", type: "Pension House", short: "Budget rooms near the town hall.", rooms: [["Single Room", 1, 500], ["Double Room", 2, 800]], amenities: ["WiFi", "Parking"] },
  { name: "Mapulog Ridge Lodge (Sample)", barangay: "Mapulog", type: "Lodge", short: "Wooden lodge rooms with mountain views.", rooms: [["Standard Room", 2, 1500], ["Bunk Room", 6, 2400]], amenities: ["Parking"], atSpot: "Mapulog Pine Ridge Campsite (Sample)" },
  { name: "Don Pedro Bay Inn (Sample)", barangay: "Don Pedro", type: "Inn", short: "Quiet inn rooms facing the bay.", rooms: [["Bay View Room", 2, 1400], ["Garden Room", 2, 1100]], amenities: ["WiFi", "Parking"] },
  { name: "Tuburan Spring Lodge (Sample)", barangay: "Tuburan", type: "Lodge", short: "Cool rooms next to the spring pools.", rooms: [["Twin Room", 2, 1200], ["Family Room", 5, 2200]], amenities: ["Parking", "Restroom"], atSpot: "Tuburan Cold Spring Pool (Sample)" },
  { name: "Poblacion Traveler's Inn (Sample)", barangay: "Poblacion", type: "Inn", short: "Clean rooms near the bus terminal.", rooms: [["Standard Room", 2, 900], ["Deluxe Room", 3, 1300]], amenities: ["WiFi", "Parking"] },
  { name: "Mat-i Orchard Farm Stay (Sample)", barangay: "Mat-i", type: "Homestay", short: "Stay on a working farm; breakfast from the garden.", rooms: [["Farm Room", 2, 1000], ["Nipa Hut", 4, 1600]], amenities: ["Parking"], atSpot: "Mat-i Farm Trail & Orchard (Sample)" },
  { name: "Seaside Sunset Suites (Sample)", barangay: "Poblacion", type: "Resort", short: "Air-conditioned suites by the seaside park.", rooms: [["Suite", 2, 2500], ["Family Suite", 5, 3800]], amenities: ["WiFi", "Parking", "Lifeguard"] },
  { name: "Tagbalogo Riverside Rooms (Sample)", barangay: "Tagbalogo", type: "Homestay", short: "Simple rooms near the river grove.", rooms: [["Fan Room", 2, 650], ["Group Room", 6, 1800]], amenities: ["Parking"] },
  { name: "Lubilan Falls Guesthouse (Sample)", barangay: "Lubilan", type: "Lodge", short: "A base for trekkers heading to the falls.", rooms: [["Dorm Bed", 1, 350], ["Private Room", 2, 1000]], amenities: ["Restroom"], atSpot: "Lubilan Twin Cascades (Sample)" },
  { name: "Patag Hilltop Cabins (Sample)", barangay: "Patag", type: "Lodge", short: "Cabins for watching the sunrise.", rooms: [["Cabin", 2, 1500], ["Big Cabin", 4, 2300]], amenities: ["Parking"], atSpot: "Patag Hilltop Viewpoint (Sample)" },
  { name: "Naawan Coastal Pension (Sample)", barangay: "Maputi", type: "Pension House", short: "Affordable rooms along the highway.", rooms: [["Single Room", 1, 450], ["Double Room", 2, 750]], amenities: ["WiFi"] },
  { name: "Linangkayan Garden Resort (Sample)", barangay: "Linangkayan", type: "Resort", short: "Garden rooms with a small pool.", rooms: [["Garden Room", 2, 1900], ["Pool Villa", 4, 3200]], amenities: ["WiFi", "Parking", "Restroom"] },
  { name: "Don Pedro Mangrove Huts (Sample)", barangay: "Don Pedro", type: "Homestay", short: "Stilt huts near the mangrove boardwalk.", rooms: [["Stilt Hut", 2, 900]], amenities: ["Restroom"], atSpot: "Don Pedro Mangrove Boardwalk (Sample)" },
  { name: "Poblacion Backpackers (Sample)", barangay: "Poblacion", type: "Inn", short: "Dorm beds and a shared kitchen.", rooms: [["Dorm Bed", 1, 300], ["Private Room", 2, 800]], amenities: ["WiFi"] },
  { name: "Mapulog View Homestay (Sample)", barangay: "Mapulog", type: "Homestay", short: "A family home with a view of the coast.", rooms: [["Guest Room", 2, 850], ["Family Room", 4, 1400]], amenities: ["Parking"] },
]

// [title, activity, venue, day offset from today, days long, fee note]
export const EVENTS: [string, string, string, number, number, string][] = [
  ["Naawan Coastal Clean-Up Drive (Sample)", "Beach", "Naawan Boulevard", -120, 1, "Free; bring gloves"],
  ["Mangrove Planting Day (Sample)", "Marine Ecosystem", "Don Pedro Mangrove Boardwalk (Sample)", -95, 1, "Free; seedlings provided"],
  ["Kanapulan Trail Run (Sample)", "Trail", "Kanapulan Falls", -70, 1, "₱350 registration"],
  ["Barangay Fiesta Food Fair (Sample)", "Festival", "Poblacion Seaside Sunset Park (Sample)", -50, 3, "Free entrance"],
  ["Bird Watching Morning Walk (Sample)", "Watching Birds", "Tagbalogo River Picnic Grove (Sample)", -35, 1, "₱50 guide fee"],
  ["Sunrise Yoga at Patag Hilltop (Sample)", "Sightseeing", "Patag Hilltop Viewpoint (Sample)", -21, 1, "₱100"],
  ["Mountain Bike Fun Ride (Sample)", "Biking", "Mat-i Farm Trail & Orchard (Sample)", -10, 1, "₱200 registration"],
  ["Pine Ridge Overnight Camp-Out (Sample)", "Camping", "Mapulog Pine Ridge Campsite (Sample)", -2, 3, "₱250 per tent"],
  ["Seaside Acoustic Nights (Sample)", "Festival", "Poblacion Seaside Sunset Park (Sample)", -1, 5, "Free"],
  ["Waterfalls Photo Walk (Sample)", "Waterfall Trekking", "Lubilan Twin Cascades (Sample)", 6, 1, "₱150 guide fee"],
  ["Kids' Swimming Clinic (Sample)", "Swimming", "Tuburan Cold Spring Pool (Sample)", 12, 2, "₱300 per child"],
  ["Heritage Chapel Lantern Walk (Sample)", "Cultural Heritage", "Linangkayan Heritage Chapel Grounds (Sample)", 18, 1, "Free"],
  ["Bonfire Storytelling Night (Sample)", "Bonfire", "Mapulog Pine Ridge Campsite (Sample)", 25, 1, "₱100"],
  ["Snorkeling Day for Beginners (Sample)", "Marine Ecosystem", "Maputi Shoreline Snorkel Cove (Sample)", 33, 1, "₱400 with gear"],
  ["Elson's Peak Sunrise Hike (Sample)", "Trekking", "Elson's Peak", 41, 1, "₱150 guide fee"],
  ["Boat Parade on the Bay (Sample)", "Boating", "Naawan Boulevard", 55, 1, "Free to watch"],
  ["Farm Harvest Festival (Sample)", "Picnic", "Mat-i Farm Trail & Orchard (Sample)", 70, 2, "₱80 entrance"],
  ["Naawan Christmas Bazaar (Sample)", "Festival", "Naawan Town Hall", 85, 7, "Free entrance"],
  ["New Year Beach Run (Sample, Cancelled)", "Beach", "Naawan Boulevard", 44, 1, "Cancelled by the organizer"],
]

// Approximate locations of the barangays that have no places yet
export const BARANGAY_FALLBACK: Record<string, { lat: number; lng: number }> = {
  Patag: { lat: 8.4055, lng: 124.3195 },
  Tuburan: { lat: 8.3995, lng: 124.3605 },
  Poblacion: { lat: 8.4320, lng: 124.2935 },
}
