import { config } from "dotenv"
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient, type TouristSpot } from "@prisma/client"
import { hash } from "bcryptjs"

config({ path: ".env.local" })
config({ path: ".env" })

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const prisma = new PrismaClient({ adapter })

async function main() {
  console.log("🌱 Seeding database...")

  // Categories
  const categories = await Promise.all([
    prisma.category.upsert({
      where: { slug: "beach" },
      update: {},
      create: { name: "Beach", slug: "beach", description: "Coastal beach destinations", icon: "Waves", color: "#0284C7" },
    }),
    prisma.category.upsert({
      where: { slug: "mountain" },
      update: {},
      create: { name: "Mountain", slug: "mountain", description: "Mountain trails and highlands", icon: "Mountain", color: "#059669" },
    }),
    prisma.category.upsert({
      where: { slug: "heritage" },
      update: {},
      create: { name: "Heritage", slug: "heritage", description: "Historical and cultural heritage sites", icon: "Landmark", color: "#D97706" },
    }),
    prisma.category.upsert({
      where: { slug: "nature" },
      update: {},
      create: { name: "Nature", slug: "nature", description: "Natural parks and scenic spots", icon: "Leaf", color: "#16A34A" },
    }),
    prisma.category.upsert({
      where: { slug: "adventure" },
      update: {},
      create: { name: "Adventure", slug: "adventure", description: "Outdoor adventure activities", icon: "Zap", color: "#EA580C" },
    }),
    prisma.category.upsert({
      where: { slug: "cultural" },
      update: {},
      create: { name: "Cultural", slug: "cultural", description: "Cultural centers and performance venues", icon: "Theater", color: "#7C3AED" },
    }),
  ])

  console.log(`✅ ${categories.length} categories created`)

  // Amenities
  const amenities = await Promise.all([
    prisma.amenity.upsert({ where: { name: "Parking" }, update: {}, create: { name: "Parking", slug: "parking", icon: "ParkingCircle" } }),
    prisma.amenity.upsert({ where: { name: "Restroom" }, update: {}, create: { name: "Restroom", slug: "restroom", icon: "Toilet" } }),
    prisma.amenity.upsert({ where: { name: "Food Stalls" }, update: {}, create: { name: "Food Stalls", slug: "food-stalls", icon: "UtensilsCrossed" } }),
    prisma.amenity.upsert({ where: { name: "Lifeguard" }, update: {}, create: { name: "Lifeguard", slug: "lifeguard", icon: "Anchor" } }),
    prisma.amenity.upsert({ where: { name: "WiFi" }, update: {}, create: { name: "WiFi", slug: "wifi", icon: "Wifi" } }),
  ])

  console.log(`✅ ${amenities.length} amenities created`)

  // Activities
  const activities = await Promise.all([
    prisma.activity.upsert({ where: { name: "Swimming" }, update: {}, create: { name: "Swimming", slug: "swimming", icon: "Waves" } }),
    prisma.activity.upsert({ where: { name: "Hiking" }, update: {}, create: { name: "Hiking", slug: "hiking", icon: "TrendingUp" } }),
    prisma.activity.upsert({ where: { name: "Snorkeling" }, update: {}, create: { name: "Snorkeling", slug: "snorkeling", icon: "Fish" } }),
    prisma.activity.upsert({ where: { name: "Photography" }, update: {}, create: { name: "Photography", slug: "photography", icon: "Camera" } }),
    prisma.activity.upsert({ where: { name: "Bird Watching" }, update: {}, create: { name: "Bird Watching", slug: "bird-watching", icon: "Bird" } }),
  ])

  console.log(`✅ ${activities.length} activities created`)

  // Users
  const adminPassword = await hash("Admin123!", 12)
  const managerPassword = await hash("Manager123!", 12)
  const touristPassword = await hash("Tourist123!", 12)

  await prisma.user.upsert({
    where: { email: "admin@lakbaynaawan.ph" },
    update: {},
    create: {
      name: "System Admin",
      email: "admin@lakbaynaawan.ph",
      password: adminPassword,
      role: "ADMIN",
      status: "ACTIVE",
    },
  })

  // One manager account per destination (13 total)
  const managerSeedData = [
    { slug: "naawan-white-beach", name: "Rosario Bagaipo", email: "manager.whitebeach@lakbaynaawan.ph" },
    { slug: "mount-naawan-trail", name: "Teodoro Lim-it", email: "manager.mountnaawan@lakbaynaawan.ph" },
    { slug: "naawan-heritage-church", name: "Fr. Vicente Olarte", email: "manager.heritagechurch@lakbaynaawan.ph" },
    { slug: "balingasag-natural-spring", name: "Corazon Sumalpong", email: "manager.naturalspring@lakbaynaawan.ph" },
    { slug: "iponan-cove", name: "Benjie Cuizon", email: "manager.iponancove@lakbaynaawan.ph" },
    { slug: "naawan-eco-adventure-park", name: "Mark Anthony Diaz", email: "manager.ecoadventure@lakbaynaawan.ph" },
    { slug: "naawan-cultural-center", name: "Lourdes Pacana", email: "manager.culturalcenter@lakbaynaawan.ph" },
    { slug: "macajalar-bay-overlook", name: "Samuel Tampos", email: "manager.bayoverlook@lakbaynaawan.ph" },
    { slug: "naawan-marine-sanctuary", name: "Imelda Cagaanan", email: "manager.marinesanctuary@lakbaynaawan.ph" },
    { slug: "naawan-mangrove-boardwalk", name: "Joel Anoos", email: "manager.mangroveboardwalk@lakbaynaawan.ph" },
    { slug: "linggang-falls", name: "Vicenta Maputi", email: "manager.linggangfalls@lakbaynaawan.ph" },
    { slug: "naawan-fish-port-view", name: "Reynaldo Bacolod", email: "manager.fishportview@lakbaynaawan.ph" },
    { slug: "tagbalogo-ridge-camp", name: "Annalyn Suarez", email: "manager.ridgecamp@lakbaynaawan.ph" },
    // Existing production destinations (added via admin UI) — one manager each
    { slug: "bolyok-spring", name: "Wilfredo Cagoco", email: "manager.bolyokspring@lakbaynaawan.ph" },
    { slug: "elson-peak", name: "Genalyn Dagohoy", email: "manager.elsonpeak@lakbaynaawan.ph" },
    { slug: "kanapulan-falls", name: "Rommel Sumagang", email: "manager.kanapulanfalls@lakbaynaawan.ph" },
    { slug: "mahanggob-water-park", name: "Cherry Anne Bolisay", email: "manager.mahanggobwaterpark@lakbaynaawan.ph" },
    { slug: "berteri-resort", name: "Edgar Pacquiao", email: "manager.berteriresort@lakbaynaawan.ph" },
    { slug: "mati-mountain-resort", name: "Susana Villarin", email: "manager.matimountainresort@lakbaynaawan.ph" },
    { slug: "naawan-boulevard", name: "Federico Abragan", email: "manager.naawanboulevard@lakbaynaawan.ph" },
    { slug: "beat-naawan-resort", name: "Marivic Conol", email: "manager.beatnaawanresort@lakbaynaawan.ph" },
    { slug: "villa-christina-resort", name: "Noel Espina", email: "manager.villachristinaresort@lakbaynaawan.ph" },
    { slug: "naawan-town-hall", name: "Perla Buot", email: "manager.naawantownhall@lakbaynaawan.ph" },
    { slug: "la-concepcion-beach-resort", name: "Arnel Gabuya", email: "manager.laconcepcionbeachresort@lakbaynaawan.ph" },
    { slug: "redgs-green-village-camping-site-wellness-hub", name: "Leah Mariano", email: "manager.redgsgreenvillage@lakbaynaawan.ph" },
    { slug: "joehanz-swimming-pool", name: "Dexter Olano", email: "manager.joehanzswimmingpool@lakbaynaawan.ph" },
  ]

  const managersBySlug: Record<string, { id: string }> = {}
  for (const m of managerSeedData) {
    const created = await prisma.user.upsert({
      where: { email: m.email },
      update: {},
      create: {
        name: m.name,
        email: m.email,
        password: managerPassword,
        role: "MANAGER",
        status: "ACTIVE",
      },
    })
    managersBySlug[m.slug] = created
  }

  console.log(`✅ ${managerSeedData.length} destination managers created`)

  const tourist = await prisma.user.upsert({
    where: { email: "tourist@lakbaynaawan.ph" },
    update: {},
    create: {
      name: "Maria Santos",
      email: "tourist@lakbaynaawan.ph",
      password: touristPassword,
      role: "TOURIST",
      status: "ACTIVE",
    },
  })

  console.log("✅ 3 users created")

  // Tourist Spots
  const [catBeach, catMountain, catHeritage, catNature, catAdventure, catCultural] = categories
  const [amenParking, amenRestroom, amenFood, amenLifeguard, amenWifi] = amenities
  const [actSwimming, , actSnorkeling, actPhotography, actBirdWatching] = activities

  // Curated Unsplash images — Philippines/tropical destinations
  // All use Unsplash CDN which is allowlisted in next.config.ts
  // Local image paths — stored in /public/images/destinations/
  // Downloaded from Unsplash (Unsplash License — free for commercial/non-commercial use)
  // See IMAGE_SOURCES.md at project root for full attribution.
  const SPOT_IMAGES: Record<string, string> = {
    "naawan-white-beach":       "/images/destinations/naawan-white-beach-hero.jpg",
    "mount-naawan-trail":       "/images/destinations/mount-naawan-trail-hero.jpg",
    "naawan-heritage-church":   "/images/destinations/naawan-heritage-church-hero.jpg",
    "balingasag-natural-spring":"/images/destinations/balingasag-natural-spring-hero.jpg",
    "iponan-cove":              "/images/destinations/iponan-cove-hero.jpg",
    "naawan-eco-adventure-park":"/images/destinations/naawan-eco-adventure-park-hero.jpg",
    "naawan-cultural-center":   "/images/destinations/naawan-cultural-center-hero.jpg",
    "macajalar-bay-overlook":   "/images/destinations/macajalar-bay-overlook-hero.jpg",
  }

  // Gallery images per spot (2 per spot)
  const SPOT_GALLERIES: Record<string, { url: string; alt: string }[]> = {
    "naawan-white-beach": [
      { url: "/images/destinations/naawan-white-beach-gallery-1.jpg", alt: "Naawan White Beach coastline with clear water" },
      { url: "/images/destinations/naawan-white-beach-gallery-2.jpg", alt: "Visitors enjoying Naawan White Beach at sunset" },
    ],
    "mount-naawan-trail": [
      { url: "/images/destinations/mount-naawan-trail-gallery-1.jpg", alt: "Scenic viewpoint along Mount Naawan Trail" },
      { url: "/images/destinations/mount-naawan-trail-gallery-2.jpg", alt: "Hikers on the Mount Naawan Trail" },
    ],
    "naawan-heritage-church": [
      { url: "/images/destinations/naawan-heritage-church-gallery-1.jpg", alt: "Interior of Naawan Heritage Church" },
      { url: "/images/destinations/naawan-heritage-church-gallery-2.jpg", alt: "Bell tower of the Naawan Heritage Church" },
    ],
    "balingasag-natural-spring": [
      { url: "/images/destinations/balingasag-natural-spring-gallery-1.jpg", alt: "Crystal clear waters of Balingasag Natural Spring" },
      { url: "/images/destinations/balingasag-natural-spring-gallery-2.jpg", alt: "Lush surroundings of Balingasag Natural Spring" },
    ],
    "iponan-cove": [
      { url: "/images/destinations/iponan-cove-gallery-1.jpg", alt: "Turquoise waters of Iponan Cove" },
      { url: "/images/destinations/iponan-cove-gallery-2.jpg", alt: "Snorkeling at Iponan Cove Naawan" },
    ],
    "naawan-eco-adventure-park": [
      { url: "/images/destinations/naawan-eco-adventure-park-gallery-1.jpg", alt: "Zip line activity at Naawan Eco Adventure Park" },
      { url: "/images/destinations/naawan-eco-adventure-park-gallery-2.jpg", alt: "Rope course at Naawan Eco Adventure Park" },
    ],
    "naawan-cultural-center": [
      { url: "/images/destinations/naawan-cultural-center-gallery-1.jpg", alt: "Cultural performance at Naawan Cultural Center" },
      { url: "/images/destinations/naawan-cultural-center-gallery-2.jpg", alt: "Exhibition at Naawan Cultural Center" },
    ],
    "macajalar-bay-overlook": [
      { url: "/images/destinations/macajalar-bay-overlook-gallery-1.jpg", alt: "Panoramic view of Macajalar Bay from the overlook" },
      { url: "/images/destinations/macajalar-bay-overlook-gallery-2.jpg", alt: "Sunset at Macajalar Bay Overlook Naawan" },
    ],
  }

  const spotsData = [
    {
      name: "Naawan White Beach",
      slug: "naawan-white-beach",
      coverImage: SPOT_IMAGES["naawan-white-beach"],
      safetyNotes: "Follow lifeguard instructions at all times. Avoid swimming during red flag conditions or after heavy rainfall. Children must be accompanied by adults near the water.",
      travelTips: "Visit early morning (6–8 AM) for the calmest waters and least crowds. Bring reef-safe sunscreen and pack out all trash. Habal-habal rides available from Naawan town center.",
      description:
        "Naawan White Beach is one of Misamis Oriental's best-kept secrets — a stunning stretch of powdery white sand lapped by the calm, crystal-clear waters of Macajalar Bay. Framed by coconut palms and gentle sea breezes, this beach is the perfect escape from the city. The waters are ideal for swimming, snorkeling, and kayaking, with vibrant marine life just beneath the surface.",
      shortDesc:
        "A pristine white sand beach with crystal-clear waters perfect for swimming and snorkeling along Macajalar Bay.",
      address: "Barangay Poblacion, Naawan, Misamis Oriental",
      barangay: "Poblacion",
      lat: 8.47,
      lng: 124.35,
      status: "PUBLISHED" as const,
      entryFee: 50,
      openingTime: "6:00 AM",
      closingTime: "6:00 PM",
      contactPhone: "+63 88 856-1234",
      contactEmail: "tourism@naawan.gov.ph",
      rating: 4.8,
      reviewCount: 124,
      visitCount: 3200,
      categoryId: catBeach.id,
      amenities: [amenParking.id, amenRestroom.id, amenFood.id, amenLifeguard.id],
      activities: [actSwimming.id, actSnorkeling.id, actPhotography.id],
      fareRates: [
        { label: "Adult", amount: 50, description: "Per person" },
        { label: "Student", amount: 30, description: "With valid school ID" },
        { label: "Child (below 12)", amount: 20, description: "Accompanied by adult" },
      ],
    },
    {
      name: "Mount Naawan Trail",
      slug: "mount-naawan-trail",
      coverImage: SPOT_IMAGES["mount-naawan-trail"],
      safetyNotes: "Wear proper hiking footwear and bring sufficient water (at least 1.5L per person). Inform someone of your itinerary. Hire a local guide for safety — the trail has steep sections. Avoid hiking during or after heavy rain.",
      travelTips: "Start the hike before 7 AM to avoid the midday heat. Bring a light jacket for the summit — it can be cool and windy. The best views are on clear mornings; visibility can be poor after 11 AM.",
      description:
        "The Mount Naawan Trail is a rewarding hike through lush tropical forest that culminates in breathtaking panoramic views of Macajalar Bay and the surrounding municipalities of Misamis Oriental. The trail winds through native flora and fauna, offering a peaceful communion with nature. Experienced local guides are available to lead groups safely through the ascent.",
      shortDesc:
        "A scenic mountain trail offering panoramic views of Macajalar Bay and the lush foothills of Misamis Oriental.",
      address: "Barangay Upper Naawan, Naawan, Misamis Oriental",
      barangay: "Upper Naawan",
      lat: 8.48,
      lng: 124.36,
      status: "PUBLISHED" as const,
      entryFee: 30,
      openingTime: "5:00 AM",
      closingTime: "4:00 PM",
      contactPhone: "+63 88 856-1235",
      contactEmail: "tourism@naawan.gov.ph",
      rating: 4.6,
      reviewCount: 89,
      visitCount: 1800,
      categoryId: catMountain.id,
      amenities: [amenParking.id, amenRestroom.id],
      activities: [actPhotography.id, actBirdWatching.id],
      fareRates: [
        { label: "Adult", amount: 30, description: "Per person" },
        { label: "Guide Fee", amount: 200, description: "Optional, per group" },
      ],
    },
    {
      name: "Naawan Heritage Church",
      slug: "naawan-heritage-church",
      coverImage: SPOT_IMAGES["naawan-heritage-church"],
      safetyNotes: "Be respectful of ongoing religious services. Dress modestly — shoulders and knees should be covered. Photography is permitted in designated areas only.",
      travelTips: "Visit during the 6 AM Mass for an authentic local experience. The church is most beautifully lit in the early morning and late afternoon. Combine with a visit to the adjacent heritage plaza.",
      description:
        "The Naawan Heritage Church, officially known as the Saint John the Baptist Parish Church, stands as a testament to the deep Catholic faith of the Naawanon people and the enduring legacy of Spanish colonial architecture in Mindanao. Built in the 19th century, the church features thick stone walls, ornate wooden altars, and a bell tower that has witnessed generations of local history.",
      shortDesc:
        "A centuries-old church showcasing Spanish colonial architecture and the deep-rooted faith of the Naawanon people.",
      address: "Poblacion, Naawan, Misamis Oriental",
      barangay: "Poblacion",
      lat: 8.468,
      lng: 124.348,
      status: "PUBLISHED" as const,
      entryFee: null,
      openingTime: "6:00 AM",
      closingTime: "7:00 PM",
      contactPhone: "+63 88 856-1001",
      contactEmail: null,
      rating: 4.9,
      reviewCount: 56,
      visitCount: 5100,
      categoryId: catHeritage.id,
      amenities: [amenParking.id, amenRestroom.id],
      activities: [actPhotography.id],
      fareRates: [],
    },
    {
      name: "Balingasag Natural Spring",
      slug: "balingasag-natural-spring",
      coverImage: SPOT_IMAGES["balingasag-natural-spring"],
      safetyNotes: "The spring water is cold — acclimate gradually before diving in. Do not use soap or shampoo in the spring to protect the water source. Watch for slippery rocks near the water's edge.",
      travelTips: "Bring extra clothes as you will likely get wet. The spring is most refreshing during the dry months (November–April). Pack your own food and drinks as facilities are limited.",
      description:
        "Tucked away in the rolling hills of Naawan, the Balingasag Natural Spring is a refreshing freshwater oasis surrounded by dense tropical vegetation. The spring's crystal-clear water emerges from ancient limestone formations, creating a serene pool perfect for a cool dip on a hot afternoon. The surrounding area is rich with native bird species and diverse plant life.",
      shortDesc:
        "A refreshing natural freshwater spring surrounded by lush tropical vegetation and local wildlife.",
      address: "Barangay Balingasag, Naawan, Misamis Oriental",
      barangay: "Balingasag",
      lat: 8.455,
      lng: 124.34,
      status: "PUBLISHED" as const,
      entryFee: 15,
      openingTime: "7:00 AM",
      closingTime: "5:00 PM",
      contactPhone: null,
      contactEmail: null,
      rating: 4.5,
      reviewCount: 43,
      visitCount: 980,
      categoryId: catNature.id,
      amenities: [amenRestroom.id, amenParking.id],
      activities: [actSwimming.id, actPhotography.id, actBirdWatching.id],
      fareRates: [
        { label: "Day Pass", amount: 15, description: "Per person" },
      ],
    },
    {
      name: "Iponan Cove",
      slug: "iponan-cove",
      coverImage: SPOT_IMAGES["iponan-cove"],
      description:
        "Iponan Cove is a secluded coastal gem nestled between rocky headlands on Naawan's eastern shoreline. The cove's turquoise waters are calm and clear, making it an ideal spot for kayaking, snorkeling, and lazy beach days. Its relative seclusion from major roads gives it a peaceful, undiscovered feel — perfect for travelers seeking an authentic Naawan beach experience.",
      shortDesc:
        "A secluded coastal cove with turquoise waters ideal for kayaking, snorkeling, and peaceful beach picnics.",
      address: "Barangay Iponan, Naawan, Misamis Oriental",
      barangay: "Iponan",
      lat: 8.475,
      lng: 124.358,
      status: "PUBLISHED" as const,
      entryFee: 20,
      openingTime: "6:00 AM",
      closingTime: "5:30 PM",
      contactPhone: null,
      contactEmail: null,
      rating: 4.7,
      reviewCount: 77,
      visitCount: 2100,
      categoryId: catBeach.id,
      amenities: [amenFood.id, amenRestroom.id],
      activities: [actSwimming.id, actSnorkeling.id, actPhotography.id],
      fareRates: [
        { label: "Entrance Fee", amount: 20, description: "Per person" },
      ],
    },
    {
      name: "Naawan Eco Adventure Park",
      slug: "naawan-eco-adventure-park",
      coverImage: SPOT_IMAGES["naawan-eco-adventure-park"],
      description:
        "The Naawan Eco Adventure Park is a thrilling outdoor destination offering a range of adrenaline-pumping activities set against the backdrop of Naawan's natural landscape. From zip lines that soar above the treetops to rope courses and rappelling walls, the park caters to adventurers of all ages. Conservation efforts are woven into the park's operations, ensuring the surrounding ecosystem remains protected.",
      shortDesc:
        "An outdoor adventure park offering zip lines, rope courses, and eco-friendly thrills for the whole family.",
      address: "Barangay Taguanao, Naawan, Misamis Oriental",
      barangay: "Taguanao",
      lat: 8.49,
      lng: 124.37,
      status: "PUBLISHED" as const,
      entryFee: 150,
      openingTime: "8:00 AM",
      closingTime: "5:00 PM",
      contactPhone: "+63 912 345-6789",
      contactEmail: "ecoadventure@naawan.ph",
      rating: 4.7,
      reviewCount: 62,
      visitCount: 1560,
      categoryId: catAdventure.id,
      amenities: [amenParking.id, amenRestroom.id, amenFood.id],
      activities: [actPhotography.id],
      fareRates: [
        { label: "Adult Package", amount: 150, description: "All activities included" },
        { label: "Child Package", amount: 100, description: "Ages 5-12" },
      ],
    },
    {
      name: "Naawan Cultural Center",
      slug: "naawan-cultural-center",
      coverImage: SPOT_IMAGES["naawan-cultural-center"],
      description:
        "The Naawan Cultural Center is the vibrant heart of the municipality's arts and cultural scene. Managed by the local government, the center hosts regular exhibitions of traditional Misamis Oriental craftsmanship, theatrical performances by local troupes, and community festivals celebrating the rich indigenous heritage of the region. The center also serves as an educational hub for visiting school groups.",
      shortDesc:
        "The heart of Naawan's cultural scene — hosting festivals, exhibits, and traditional performing arts year-round.",
      address: "Poblacion, Naawan, Misamis Oriental",
      barangay: "Poblacion",
      lat: 8.469,
      lng: 124.349,
      status: "PUBLISHED" as const,
      entryFee: null,
      openingTime: "8:00 AM",
      closingTime: "5:00 PM",
      contactPhone: "+63 88 856-2000",
      contactEmail: "cultural@naawan.gov.ph",
      rating: 4.4,
      reviewCount: 31,
      visitCount: 1450,
      categoryId: catCultural.id,
      amenities: [amenParking.id, amenRestroom.id, amenWifi.id],
      activities: [actPhotography.id],
      fareRates: [],
    },
    {
      name: "Macajalar Bay Overlook",
      slug: "macajalar-bay-overlook",
      coverImage: SPOT_IMAGES["macajalar-bay-overlook"],
      description:
        "Perched on a natural ridge overlooking the vast expanse of Macajalar Bay, this scenic viewpoint offers some of the most spectacular sunsets in Misamis Oriental. The overlook is accessible via a short 15-minute trek from the main road, and the reward at the top is a sweeping 180-degree panorama of the bay, the neighboring coastline, and on clear days, the distant outline of Camiguin Island.",
      shortDesc:
        "A scenic ridge viewpoint with sweeping panoramas of Macajalar Bay — ideal for sunset watching and photography.",
      address: "Barangay Maputi, Naawan, Misamis Oriental",
      barangay: "Maputi",
      lat: 8.462,
      lng: 124.355,
      status: "PUBLISHED" as const,
      entryFee: null,
      openingTime: "5:00 AM",
      closingTime: "7:00 PM",
      contactPhone: null,
      contactEmail: null,
      rating: 4.8,
      reviewCount: 48,
      visitCount: 2800,
      categoryId: catNature.id,
      amenities: [],
      activities: [actPhotography.id, actBirdWatching.id],
      fareRates: [],
    },
    {
      name: "Naawan Marine Sanctuary",
      slug: "naawan-marine-sanctuary",
      coverImage: null,
      description:
        "The Naawan Marine Sanctuary is a protected reef system established to preserve the rich biodiversity of Macajalar Bay. Home to vibrant coral gardens and schools of tropical fish, the sanctuary offers some of the best snorkeling and diving experiences in Misamis Oriental. Local fisherfolk-turned-guides lead guided tours, supporting community-based conservation efforts.",
      shortDesc:
        "A protected coral reef sanctuary teeming with marine life — a top spot for snorkeling and diving in Naawan.",
      address: "Barangay Mat-i, Naawan, Misamis Oriental",
      barangay: "Mat-i",
      lat: 8.478,
      lng: 124.362,
      status: "PUBLISHED" as const,
      entryFee: 100,
      openingTime: "6:00 AM",
      closingTime: "4:00 PM",
      contactPhone: "+63 88 856-3010",
      contactEmail: "marinesanctuary@naawan.gov.ph",
      rating: 4.9,
      reviewCount: 67,
      visitCount: 1340,
      categoryId: catNature.id,
      amenities: [amenParking.id, amenRestroom.id],
      activities: [actSwimming.id, actSnorkeling.id, actPhotography.id],
      fareRates: [
        { label: "Snorkeling Pass", amount: 100, description: "Includes gear rental" },
        { label: "Boat Tour", amount: 250, description: "Per group, up to 4 pax" },
      ],
    },
    {
      name: "Naawan Mangrove Boardwalk",
      slug: "naawan-mangrove-boardwalk",
      coverImage: null,
      description:
        "Winding through a thriving mangrove forest along the Naawan coastline, this elevated boardwalk offers visitors an up-close look at one of the region's most vital ecosystems. Spot herons, kingfishers, and mudskippers as you stroll along the wooden path. The boardwalk is part of a community-led mangrove rehabilitation program that has restored hundreds of hectares of coastal forest.",
      shortDesc:
        "An elevated boardwalk through a restored mangrove forest, ideal for birdwatching and nature walks.",
      address: "Barangay Don Pedro, Naawan, Misamis Oriental",
      barangay: "Don Pedro",
      lat: 8.473,
      lng: 124.345,
      status: "PUBLISHED" as const,
      entryFee: 20,
      openingTime: "6:00 AM",
      closingTime: "6:00 PM",
      contactPhone: null,
      contactEmail: null,
      rating: 4.6,
      reviewCount: 29,
      visitCount: 760,
      categoryId: catNature.id,
      amenities: [amenParking.id],
      activities: [actBirdWatching.id, actPhotography.id],
      fareRates: [
        { label: "Entrance Fee", amount: 20, description: "Per person" },
      ],
    },
    {
      name: "Linggang Falls",
      slug: "linggang-falls",
      coverImage: null,
      description:
        "Hidden in the upland barangays of Naawan, Linggang Falls cascades down moss-covered rocks into a cool, clear pool below. The short trek to the falls passes through farmland and forest, making for a pleasant nature walk. Locals consider it a hidden gem, often visited by adventurous travelers seeking a refreshing dip away from the crowds.",
      shortDesc:
        "A hidden waterfall cascading into a cool natural pool, reached via a scenic upland trek.",
      address: "Barangay Linggangao, Naawan, Misamis Oriental",
      barangay: "Linggangao",
      lat: 8.495,
      lng: 124.382,
      status: "PUBLISHED" as const,
      entryFee: 25,
      openingTime: "7:00 AM",
      closingTime: "4:00 PM",
      contactPhone: null,
      contactEmail: null,
      rating: 4.7,
      reviewCount: 34,
      visitCount: 890,
      categoryId: catNature.id,
      amenities: [amenParking.id],
      activities: [actSwimming.id, actPhotography.id],
      fareRates: [
        { label: "Entrance Fee", amount: 25, description: "Per person" },
        { label: "Local Guide", amount: 150, description: "Optional, per group" },
      ],
    },
    {
      name: "Naawan Fish Port View",
      slug: "naawan-fish-port-view",
      coverImage: null,
      description:
        "Naawan Fish Port View offers visitors a glimpse into the daily life of local fisherfolk as colorful boats return with the morning catch. Early risers can watch the bustling fish auction, browse fresh seafood, and enjoy sweeping views of Macajalar Bay from the pier. It's an authentic, working-class side of Naawan that pairs well with a seafood breakfast nearby.",
      shortDesc:
        "A working fish port offering an authentic glimpse of local fishing life and bay views at sunrise.",
      address: "Naawan Fish Port, Poblacion, Naawan, Misamis Oriental",
      barangay: "Poblacion",
      lat: 8.4715,
      lng: 124.3505,
      status: "PUBLISHED" as const,
      entryFee: null,
      openingTime: "4:00 AM",
      closingTime: "10:00 AM",
      contactPhone: null,
      contactEmail: null,
      rating: 4.3,
      reviewCount: 21,
      visitCount: 610,
      categoryId: catCultural.id,
      amenities: [amenParking.id],
      activities: [actPhotography.id],
      fareRates: [],
    },
    {
      name: "Tagbalogo Ridge Camp",
      slug: "tagbalogo-ridge-camp",
      coverImage: null,
      description:
        "Tagbalogo Ridge Camp is a favorite weekend getaway for campers and stargazers, perched on a breezy upland ridge overlooking the Naawan countryside. The camp offers designated tent sites, bonfire areas, and a clear view of the night sky free from city light pollution. By day, visitors can enjoy short nature walks and panoramic views of the surrounding hills.",
      shortDesc:
        "A breezy upland camping ground with panoramic countryside views — popular for stargazing and bonfire nights.",
      address: "Barangay Tagbalogo, Naawan, Misamis Oriental",
      barangay: "Tagbalogo",
      lat: 8.501,
      lng: 124.375,
      status: "PUBLISHED" as const,
      entryFee: 80,
      openingTime: "8:00 AM",
      closingTime: "10:00 PM",
      contactPhone: "+63 917 234-5680",
      contactEmail: null,
      rating: 4.5,
      reviewCount: 18,
      visitCount: 430,
      categoryId: catAdventure.id,
      amenities: [amenParking.id, amenRestroom.id],
      activities: [actPhotography.id, actBirdWatching.id],
      fareRates: [
        { label: "Camping Fee", amount: 80, description: "Per person, overnight" },
        { label: "Day Use", amount: 40, description: "Per person, no overnight stay" },
      ],
    },
  ]

  const spots: TouristSpot[] = []
  for (const spotData of spotsData) {
    const { amenities: amenityIds, activities: activityIds, fareRates, ...data } = spotData
    const managerId = managersBySlug[data.slug]?.id
    const spot = await prisma.touristSpot.upsert({
      where: { slug: data.slug },
      update: {
        coverImage: data.coverImage ?? undefined,
        safetyNotes: data.safetyNotes ?? undefined,
        travelTips: data.travelTips ?? undefined,
        managerId: managerId ?? undefined,
      },
      create: {
        ...data,
        managerId,
        amenities: { connect: amenityIds.map((id) => ({ id })) },
        activities: { connect: activityIds.map((id) => ({ id })) },
        fareRates: { create: fareRates },
      },
    })
    spots.push(spot)

    // Seed gallery images (skip if already present)
    const existingImages = await prisma.touristSpotImage.count({ where: { spotId: spot.id } })
    if (existingImages === 0) {
      const gallery = SPOT_GALLERIES[data.slug] ?? []
      for (let i = 0; i < gallery.length; i++) {
        await prisma.touristSpotImage.create({
          data: {
            spotId: spot.id,
            url: gallery[i].url,
            alt: gallery[i].alt,
            order: i + 1,
            isCover: false,
          },
        })
      }
    }
  }

  console.log(`✅ ${spots.length} tourist spots created`)

  // Assign managers to existing production destinations not covered by spotsData above
  const seededSlugs = new Set(spotsData.map((s) => s.slug))
  let extraAssigned = 0
  for (const [slug, managerUser] of Object.entries(managersBySlug)) {
    if (seededSlugs.has(slug)) continue
    const updated = await prisma.touristSpot.updateMany({
      where: { slug },
      data: { managerId: managerUser.id },
    })
    extraAssigned += updated.count
  }
  if (extraAssigned > 0) {
    console.log(`✅ ${extraAssigned} additional destinations assigned a manager`)
  }

  // QR Codes
  for (const spot of spots) {
    await prisma.qRCode.upsert({
      where: { code: `qr-${spot.slug}` },
      update: {},
      create: {
        spotId: spot.id,
        code: `qr-${spot.slug}`,
        label: `Main QR — ${spot.name}`,
        isActive: true,
      },
    })
  }

  console.log(`✅ ${spots.length} QR codes created`)

  // ── DEFENSE-QUALITY SEED DATA ────────────────────────────────────────────
  // 350+ visitor logs with realistic seasonal patterns across 6 months

  const existingLogCount = await prisma.visitorLog.count()
  if (existingLogCount < 50) {
    const visitorNames = [
      "Maria Santos", "Juan dela Cruz", "Ana Reyes", "Carlos Mapa", "Rosa Flores",
      "Miguel Lim", "Patricia Go", "Rafael Torres", "Cristina Dy", "Eduardo Tan",
      "Lourdes Villanueva", "Fernando Aquino", "Marites Bautista", "Roberto Castillo",
      "Josephine Mendoza", "Antonio Salazar", "Carmen Herrera", "Ricardo Morales",
      "Teresita Navarro", "Emmanuel Ocampo", "Luz Pedrosa", "Bernardo Quizon",
      "Nora Ramos", "Agustin Sison", "Pilar Uy", "Conrado Valdez",
      "Remedios Wee", "Alfredo Xavier", "Gloria Yap", "Marcos Zamora",
      "David Chen", "Sarah Kim", "James Wilson", "Emily Johnson",
      "Hiroshi Tanaka", "Park Jinhee", "Wang Lei", "Ahmad Hassan",
    ]

    const residences = [
      "Cagayan de Oro City", "Cagayan de Oro City", "Cagayan de Oro City",
      "Iligan City", "Iligan City", "Gingoog City",
      "Butuan City", "Davao City", "Davao City",
      "Manila", "Manila", "Manila", "Manila",
      "Cebu City", "Cebu City", "Quezon City",
      "Makati City", "Pasig City", "Taguig City",
      "Bacolod City", "Iloilo City", "Zamboanga City",
      "General Santos City", "Koronadal City",
    ]

    const provinces = [
      "Misamis Oriental", "Misamis Oriental", "Lanao del Norte",
      "Bukidnon", "Agusan del Norte", "Davao del Norte",
      "Davao del Sur", "Metro Manila", "Metro Manila",
      "Metro Manila", "Cebu", "Cebu", "Negros Occidental",
      "Iloilo", "Zamboanga del Sur",
    ]

    const foreignResidences = [
      "Tokyo, Japan", "Seoul, South Korea", "Beijing, China",
      "Kuala Lumpur, Malaysia", "Singapore", "Sydney, Australia",
      "Los Angeles, USA", "Dubai, UAE",
    ]

    const purposes = [
      "Leisure / Tourism", "Leisure / Tourism", "Leisure / Tourism",
      "Family Outing", "Family Outing",
      "School Field Trip", "Research / Study",
      "Photography", "Adventure / Sports",
    ]

    // Spot weights: popular spots get more visits
    const spotWeights = spots.map((s, i) => ({ spot: s, weight: i < 3 ? 4 : i < 5 ? 3 : 2 }))
    const weightedSpots: TouristSpot[] = []
    for (const { spot, weight } of spotWeights) {
      for (let w = 0; w < weight; w++) weightedSpots.push(spot)
    }

    function pickWeightedSpot() {
      return weightedSpots[Math.floor(Math.random() * weightedSpots.length)]
    }

    function pick<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)] }

    function seededDate(daysAgo: number, hourOverride?: number): Date {
      const d = new Date()
      d.setDate(d.getDate() - daysAgo)
      // Peak hours: 9AM–11AM and 1PM–3PM; weekend spikes
      const isWeekend = d.getDay() === 0 || d.getDay() === 6
      const baseHour = hourOverride ?? (isWeekend ? pick([8, 9, 9, 10, 10, 11, 13, 14, 14, 15]) : pick([9, 9, 10, 11, 13, 14, 15, 16]))
      d.setHours(baseHour, Math.floor(Math.random() * 60), 0, 0)
      return d
    }

    // Monthly volume pattern: dry season peaks (Dec-Apr), wet season drops (Jun-Sep)
    // Working back from today: last 6 months
    type LogEntry = {
      spotId: string
      visitorName: string | null
      groupSize: number
      maleCount: number
      femaleCount: number
      residence: string | null
      province: string | null
      country: string | null
      visitPurpose: string | null
      visitorType: string
      source: string
      visitedAt: Date
      userId: string | null
    }
    const batchLogs: LogEntry[] = []

    // 6 months of data, volume varies by month
    const monthConfigs = [
      { daysBack: 180, daysRange: 30, count: 40 }, // Month 6 (oldest)
      { daysBack: 150, daysRange: 30, count: 45 }, // Month 5
      { daysBack: 120, daysRange: 30, count: 55 }, // Month 4
      { daysBack: 90,  daysRange: 30, count: 65 }, // Month 3
      { daysBack: 60,  daysRange: 30, count: 70 }, // Month 2
      { daysBack: 30,  daysRange: 30, count: 80 }, // Last month (peak)
    ]

    let logIdx = 0
    for (const mc of monthConfigs) {
      for (let i = 0; i < mc.count; i++) {
        const daysAgo = mc.daysBack - Math.floor(Math.random() * mc.daysRange)
        const spot = pickWeightedSpot()
        const isForeign = Math.random() < 0.08
        const isLocal = Math.random() < 0.35
        const groupSize = pick([1, 2, 2, 3, 4, 4, 5, 6, 8, 10, 15, 20])
        const male = Math.floor(groupSize * (0.4 + Math.random() * 0.3))
        const female = groupSize - male

        const visitedAt = seededDate(daysAgo)

        batchLogs.push({
          spotId: spot.id,
          visitorName: pick(visitorNames),
          groupSize,
          maleCount: male,
          femaleCount: female,
          residence: isForeign ? pick(foreignResidences) : pick(residences),
          province: isForeign ? null : pick(provinces),
          country: isForeign ? pick(["Japan", "South Korea", "China", "Australia", "USA", "Singapore"]) : (Math.random() < 0.9 ? "Philippines" : null),
          visitPurpose: pick(purposes),
          visitorType: isLocal ? "Local" : "Tourist",
          source: Math.random() < 0.65 ? "QR" : "MANUAL",
          visitedAt,
          userId: logIdx % 8 === 0 ? tourist.id : null,
        })
        logIdx++
      }
    }

    // Create in batches of 50
    for (let i = 0; i < batchLogs.length; i += 50) {
      const chunk = batchLogs.slice(i, i + 50)
      await prisma.visitorLog.createMany({ data: chunk })
    }

    // Update visitCount for each spot
    for (const spot of spots) {
      const hc = await prisma.visitorLog.aggregate({
        where: { spotId: spot.id },
        _sum: { groupSize: true },
      })
      await prisma.touristSpot.update({
        where: { id: spot.id },
        data: { visitCount: hc._sum.groupSize ?? 0 },
      })
    }

    console.log(`✅ ${batchLogs.length} visitor logs created`)
  } else {
    console.log(`⏭️  Visitor logs already present (${existingLogCount}), skipping`)
  }

  // ── FEEDBACK (rich dataset) ──────────────────────────────────────────────
  const existingFeedbackCount = await prisma.feedback.count()
  if (existingFeedbackCount < 20) {
    const feedbackPool = [
      // 5-star
      { rating: 5, comment: "Absolutely beautiful! The water is crystal clear and the sand is pristine.", sentiment: "POSITIVE" as const },
      { rating: 5, comment: "Mount Naawan Trail is worth every step. The view from the top is breathtaking.", sentiment: "POSITIVE" as const },
      { rating: 5, comment: "Iponan Cove is my new favorite beach spot. So peaceful and uncrowded.", sentiment: "POSITIVE" as const },
      { rating: 5, comment: "Macajalar Bay Overlook has the most stunning sunset views. Absolutely worth it.", sentiment: "POSITIVE" as const },
      { rating: 5, comment: "Naawan is truly a paradise. Every destination we visited was memorable!", sentiment: "POSITIVE" as const },
      { rating: 5, comment: "We came as a family of 6 and had an incredible time. The kids loved the beach.", sentiment: "POSITIVE" as const },
      { rating: 5, comment: "Best day trip we've had in Mindanao. Clean, beautiful, and peaceful.", sentiment: "POSITIVE" as const },
      { rating: 5, comment: "I've been to many beaches in the Philippines, but Naawan's coast is special.", sentiment: "POSITIVE" as const },
      // 4-star
      { rating: 4, comment: "Naawan Heritage Church is a piece of living history. Beautiful architecture.", sentiment: "POSITIVE" as const },
      { rating: 4, comment: "The Cultural Center has well-curated exhibits. Learned a lot about local culture.", sentiment: "POSITIVE" as const },
      { rating: 4, comment: "Balingasag Spring is a hidden gem. The water is refreshingly cool.", sentiment: "POSITIVE" as const },
      { rating: 4, comment: "Eco Adventure Park was thrilling! Staff were very professional and safety-conscious.", sentiment: "POSITIVE" as const },
      { rating: 4, comment: "Good experience overall. The trail is well-marked and the views are amazing.", sentiment: "POSITIVE" as const },
      { rating: 4, comment: "Nice spot for photography. The heritage architecture is stunning in the morning light.", sentiment: "POSITIVE" as const },
      // 3-star neutral
      { rating: 3, comment: "Nice beach but could use better facilities. More trash bins would make a big difference.", sentiment: "NEUTRAL" as const },
      { rating: 3, comment: "Beautiful place but the access road needs improvement. Bring a good vehicle.", sentiment: "NEUTRAL" as const },
      { rating: 3, comment: "Decent experience. The area has potential but needs more maintenance.", sentiment: "NEUTRAL" as const },
      // 2-star negative
      { rating: 2, comment: "Restroom facilities were not clean. Management should improve sanitation standards.", sentiment: "NEGATIVE" as const },
      { rating: 2, comment: "We were disappointed by the lack of shade and seating. Beautiful view but uncomfortable.", sentiment: "NEGATIVE" as const },
      // 1-star negative
      { rating: 1, comment: "Too much plastic waste on the beach when we visited. Needs a cleanup crew.", sentiment: "NEGATIVE" as const },
    ]

    const visitorNamesForFeedback = [
      "Maria Santos", "Juan dela Cruz", "Ana Reyes", "Rosa Flores",
      "Miguel Lim", "Patricia Go", "Eduardo Tan", "Lourdes Villanueva",
      "David Chen", "Sarah Kim", "Marites Bautista", "Carlos Mapa",
    ]

    const feedbackRecords = []
    for (let i = 0; i < feedbackPool.length; i++) {
      const fd = feedbackPool[i]
      const spot = spots[i % spots.length]
      const daysAgo = Math.floor(Math.random() * 90)
      const createdAt = new Date()
      createdAt.setDate(createdAt.getDate() - daysAgo)

      feedbackRecords.push(
        prisma.feedback.create({
          data: {
            spotId: spot.id,
            userId: i % 3 === 0 ? tourist.id : null,
            rating: fd.rating,
            comment: fd.comment,
            sentiment: fd.sentiment,
            visitorName: visitorNamesForFeedback[i % visitorNamesForFeedback.length],
            isApproved: fd.rating >= 2,
            createdAt,
          },
        })
      )
    }

    await Promise.all(feedbackRecords)
    console.log(`✅ ${feedbackPool.length} feedback records created`)
  } else {
    console.log(`⏭️  Feedback already present (${existingFeedbackCount}), skipping`)
  }

  // Update ratings based on feedback
  for (const spot of spots) {
    const feedbacks = await prisma.feedback.findMany({
      where: { spotId: spot.id },
    })
    if (feedbacks.length > 0) {
      const avg = feedbacks.reduce((sum, f) => sum + f.rating, 0) / feedbacks.length
      await prisma.touristSpot.update({
        where: { id: spot.id },
        data: { rating: Math.round(avg * 10) / 10, reviewCount: feedbacks.length },
      })
    }
  }

  console.log("✅ Ratings updated")

  // ── TOURISM CIRCUITS ────────────────────────────────────────────────────
  const circuitCount = await prisma.tourismCircuit.count()
  if (circuitCount === 0 && spots.length >= 4) {
    const circuitsData = [
      {
        name: "Coastal Bliss Circuit",
        slug: "coastal-bliss-circuit",
        description: "Follow Naawan's stunning coastline from cove to bay, discovering hidden beaches and scenic overlooks along Macajalar Bay.",
        color: "#0284C7",
        coverImage: "/images/destinations/circuit-coastal-bliss-banner.jpg",
        isPublished: true,
        stopSlugs: ["naawan-white-beach", "iponan-cove", "macajalar-bay-overlook"].filter(sl => spots.find(s => s.slug === sl)),
      },
      {
        name: "Heritage & Culture Trail",
        slug: "heritage-culture-trail",
        description: "Journey through centuries of Naawan's history — from centuries-old churches to ancestral homes and cultural landmarks.",
        color: "#D97706",
        coverImage: "/images/destinations/circuit-heritage-culture-banner.jpg",
        isPublished: true,
        stopSlugs: ["naawan-heritage-church", "naawan-cultural-center"].filter(sl => spots.find(s => s.slug === sl)),
      },
      {
        name: "Nature & Highlands Loop",
        slug: "nature-highlands-loop",
        description: "Explore Naawan's lush mountains, natural springs, and highland trails with breathtaking panoramic views.",
        color: "#059669",
        coverImage: "/images/destinations/circuit-nature-highlands-banner.jpg",
        isPublished: true,
        stopSlugs: ["mount-naawan-trail", "balingasag-natural-spring", "naawan-eco-adventure-park"].filter(sl => spots.find(s => s.slug === sl)),
      },
    ]

    for (const cd of circuitsData) {
      if (cd.stopSlugs.length < 2) continue
      const circuit = await prisma.tourismCircuit.create({
        data: {
          name: cd.name,
          slug: cd.slug,
          description: cd.description,
          color: cd.color,
          coverImage: cd.coverImage,
          isPublished: cd.isPublished,
        },
      })

      for (let seq = 0; seq < cd.stopSlugs.length; seq++) {
        const spot = spots.find(s => s.slug === cd.stopSlugs[seq])
        if (!spot) continue
        await prisma.tourismCircuitStop.create({
          data: {
            circuitId: circuit.id,
            spotId: spot.id,
            sequence: seq + 1,
            isActive: true,
          },
        })
      }
    }
    console.log("✅ Tourism circuits seeded")
  }

  // Dining establishments
  const diningCount = await prisma.diningEstablishment.count()
  if (diningCount === 0) {
    const diningData = [
      {
        name: "Naawan Public Market Carinderia Row",
        slug: "naawan-public-market-carinderia-row",
        shortDesc: "Rows of local carinderias inside the Naawan public market serving budget Filipino meals.",
        description: "The Naawan Public Market carinderia row is the go-to spot for locals and visitors who want authentic and affordable Filipino home-cooked meals. Offerings include adobo, sinigang, pinakbet, grilled fish, and freshly cooked rice. Open early morning for breakfast and serves through lunch.",
        address: "Naawan Public Market, Poblacion, Naawan, Misamis Oriental",
        barangay: "Poblacion",
        lat: 8.4683,
        lng: 124.3547,
        category: "ALL_DAY" as const,
        priceRange: "BUDGET" as const,
        availability: "AVAILABLE" as const,
        featured: true,
        specialties: "Adobo, Sinigang, Grilled Fish, Pinakbet, Pork Nilaga",
        notes: "Open from 5AM. Best to visit early morning for fresh ulam.",
      },
      {
        name: "Seafront Grill & Restaurant",
        slug: "seafront-grill-restaurant",
        shortDesc: "Seaside grilling restaurant along the Naawan coast serving fresh catch of the day.",
        description: "Located along the scenic Naawan coastline, Seafront Grill serves freshly caught fish and seafood grilled over charcoal. Known for its bangus, tuna panga, and kinilaw. Enjoy meals with a view of Macajalar Bay. A favorite weekend destination for families and groups.",
        address: "Coastal Road, Naawan, Misamis Oriental",
        barangay: "Poblacion",
        lat: 8.4701,
        lng: 124.3521,
        category: "LUNCH" as const,
        priceRange: "MID" as const,
        availability: "AVAILABLE" as const,
        featured: true,
        contactPhone: "0917-555-0101",
        specialties: "Grilled Tuna Panga, Kinilaw na Tanigue, Bangus Sisig, Grilled Squid",
        notes: "Best visited during lunch. Weekends can get busy.",
      },
      {
        name: "Aling Nena's Breakfast Turo-Turo",
        slug: "aling-nenas-breakfast-turo-turo",
        shortDesc: "Popular breakfast turo-turo near the Naawan transport terminal serving lugaw, goto, and champorado.",
        description: "Aling Nena's is a beloved breakfast spot in Naawan, known for its warm and comforting morning meals. The menu features goto, arroz caldo, champorado with tuyo, pan de sal, and hot coffee. A staple stop for commuters and tricycle drivers starting their day.",
        address: "Near Naawan Transport Terminal, Poblacion, Naawan, Misamis Oriental",
        barangay: "Poblacion",
        lat: 8.4675,
        lng: 124.3558,
        category: "BREAKFAST" as const,
        priceRange: "BUDGET" as const,
        availability: "AVAILABLE" as const,
        featured: false,
        specialties: "Goto, Arroz Caldo, Champorado with Tuyo, Pan de Sal, Tapsilog",
        notes: "Open from 4:30AM to 10AM only.",
      },
      {
        name: "Barangay Imelda Lechon Manok",
        slug: "barangay-imelda-lechon-manok",
        shortDesc: "Famous rotisserie chicken stall in Barangay Imelda known for their charcoal-roasted liempo and manok.",
        description: "A well-known roadside lechon manok and liempo stall in Barangay Imelda, Naawan. Their rotisserie chicken is marinated in local spices and slow-roasted over charcoal. Perfect for takeaway lunches and family dinners. Pairs well with their homemade atchara.",
        address: "Barangay Imelda, Naawan, Misamis Oriental",
        barangay: "Imelda",
        lat: 8.4620,
        lng: 124.3490,
        category: "LUNCH" as const,
        priceRange: "BUDGET" as const,
        availability: "AVAILABLE" as const,
        featured: false,
        specialties: "Lechon Manok, Inihaw na Liempo, Atchara",
        notes: "Available starting 11AM. Sells out fast on weekends.",
      },
      {
        name: "Naawan Fishermen's Kainan",
        slug: "naawan-fishermens-kainan",
        shortDesc: "Casual diner near the fish landing area serving ultra-fresh seafood straight from the boats.",
        description: "Strategically located near the Naawan fish landing area, this casual eatery sources its ingredients directly from local fishermen each morning. The menu changes daily depending on the catch but always includes fresh grilled fish, seafood soup, and kinilaw. Rustic, no-frills dining with guaranteed fresh food.",
        address: "Fish Landing Area, Naawan, Misamis Oriental",
        barangay: "Poblacion",
        lat: 8.4712,
        lng: 124.3510,
        category: "LUNCH" as const,
        priceRange: "BUDGET" as const,
        availability: "AVAILABLE" as const,
        featured: true,
        specialties: "Fresh Grilled Fish, Kinilaw, Seafood Sinigang, Tinolang Isda",
        notes: "Daily menu depends on the morning catch. Open 7AM–2PM.",
      },
      {
        name: "Hilltop Viewdeck Cafe",
        slug: "hilltop-viewdeck-cafe",
        shortDesc: "Casual cafe on the hills of Naawan with a panoramic view of Macajalar Bay, serving snacks and light meals.",
        description: "Perched on one of Naawan's scenic hilltops, Hilltop Viewdeck Cafe offers a relaxing dining experience with a sweeping view of Macajalar Bay. The menu features native kakanin, light snacks, brewed coffee, and cold refreshments. A popular spot for sunset viewing and group hangouts.",
        address: "Hilltop Area, Naawan, Misamis Oriental",
        barangay: "Moog",
        lat: 8.4580,
        lng: 124.3470,
        category: "ALL_DAY" as const,
        priceRange: "MID" as const,
        availability: "AVAILABLE" as const,
        featured: true,
        specialties: "Brewed Coffee, Native Kakanin, Pancit Canton, Pork BBQ Skewers",
        notes: "Best visited in the afternoon for the sunset view. Reservations for groups recommended.",
      },
      {
        name: "Manang Coring's Dinuguan at Puto",
        slug: "manang-corings-dinuguan-at-puto",
        shortDesc: "Beloved local lunch spot famous for slow-cooked dinuguan paired with freshly steamed puto.",
        description: "Manang Coring's has been a Naawan lunchtime institution for years. Her signature slow-cooked dinuguan is rich, savory, and spiced just right, best enjoyed with warm steamed puto. Also serves pancit bihon, kaldereta, and seasonal native delicacies.",
        address: "Sitio Centro, Barangay Poblacion, Naawan, Misamis Oriental",
        barangay: "Poblacion",
        lat: 8.4668,
        lng: 124.3552,
        category: "LUNCH" as const,
        priceRange: "BUDGET" as const,
        availability: "AVAILABLE" as const,
        featured: false,
        specialties: "Dinuguan at Puto, Pancit Bihon, Kaldereta, Native Kakanin",
        notes: "Open for lunch only, 10AM–2PM. Dinuguan sells out fast.",
      },
      {
        name: "Seaside Night Market Naawan",
        slug: "seaside-night-market-naawan",
        shortDesc: "Evening food market along the Naawan shoreline with various street food stalls and grilled items.",
        description: "The Seaside Night Market comes alive after sundown along the Naawan shoreline. Local vendors set up stalls offering a wide variety of street food — isaw, barbeque, kwek-kwek, fish balls, grilled corn, and fresh buko juice. A lively spot for evening hangouts with the whole family.",
        address: "Naawan Shoreline, Poblacion, Naawan, Misamis Oriental",
        barangay: "Poblacion",
        lat: 8.4695,
        lng: 124.3530,
        category: "DINNER" as const,
        priceRange: "BUDGET" as const,
        availability: "AVAILABLE" as const,
        featured: true,
        specialties: "Isaw, BBQ, Kwek-kwek, Grilled Corn, Buko Juice, Fish Ball",
        notes: "Opens around 6PM. Best enjoyed on weekends.",
      },
    ]

    for (const d of diningData) {
      await prisma.diningEstablishment.upsert({
        where: { slug: d.slug },
        update: {},
        create: d,
      })
    }
    console.log(`✅ ${diningData.length} dining establishments seeded`)
  } else {
    console.log(`⏭️  Dining establishments already seeded (${diningCount} found)`)
  }

  // Drivers
  const driverCount = await prisma.driver.count()
  if (driverCount === 0) {
    await prisma.driver.createMany({
      data: [
        {
          name: "Rodrigo Dela Cruz",
          phone: "0917-123-4567",
          vehicleType: "Multicab",
          vehiclePlate: "MOR 1234",
          feePerDay: 1200,
          availability: "AVAILABLE",
          notes: "Knows all major tourist spots in Naawan. Can accommodate up to 8 passengers.",
        },
        {
          name: "Ernesto Bautista",
          phone: "0918-234-5678",
          vehicleType: "Van",
          vehiclePlate: "MOR 5678",
          feePerDay: 2000,
          availability: "AVAILABLE",
          notes: "Air-conditioned van. Good for family or group tours. Up to 10 passengers.",
        },
        {
          name: "Juanito Flores",
          phone: "0919-345-6789",
          vehicleType: "Habal-habal",
          vehiclePlate: null,
          feePerDay: 600,
          availability: "AVAILABLE",
          notes: "Best for solo or tandem riders going to hilltop and remote barangays.",
        },
        {
          name: "Marlon Santos",
          phone: "0916-456-7890",
          vehicleType: "Tricycle",
          vehiclePlate: "MOR 9012",
          feePerDay: 800,
          availability: "AVAILABLE",
          notes: "Licensed tricycle operator. Ideal for short-distance town and barangay routes.",
        },
        {
          name: "Danilo Reyes",
          phone: "0920-567-8901",
          vehicleType: "Multicab",
          vehiclePlate: "MOR 3456",
          feePerDay: 1500,
          availability: "AVAILABLE",
          notes: "Experienced tour driver. Familiar with coastal and inland routes of Naawan.",
        },
      ],
    })
    console.log("✅ 5 drivers seeded")
  } else {
    console.log(`⏭️  Drivers already seeded (${driverCount} found)`)
  }

  // Emergency contacts
  const ecCount = await prisma.emergencyContact.count()
  if (ecCount === 0) {
    await prisma.emergencyContact.createMany({
      data: [
        { name: "Naawan Police Station", role: "Police", phone: "0920-911-NAAWAN", address: "Poblacion, Naawan, Misamis Oriental", availability: "24/7", sortOrder: 1 },
        { name: "Naawan Health Center", role: "Medical / Hospital", phone: "0917-555-HLTH", address: "Naawan Municipal Hall Compound", availability: "Mon-Fri 8AM-5PM", sortOrder: 2 },
        { name: "Bureau of Fire Protection - Naawan", role: "Fire Department", phone: "0915-342-FIRE", address: "Poblacion, Naawan", availability: "24/7", sortOrder: 3 },
        { name: "Philippine Coast Guard - CDO Station", role: "Coast Guard", phone: "(088) 856-4518", address: "CDO Port, Misamis Oriental", availability: "24/7", sortOrder: 4 },
        { name: "Naawan Tourism Office", role: "Tourism Office", phone: "0918-888-TOUR", address: "Naawan Municipal Hall, Poblacion", availability: "Mon-Fri 8AM-5PM", sortOrder: 5 },
        { name: "NDRRMC Hotline", role: "Disaster Response", phone: "911", availability: "24/7", sortOrder: 6 },
      ],
    })
    console.log("✅ Emergency contacts seeded")
  }

  console.log("🎉 Seeding complete!")
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (e) => {
    console.error(e)
    await prisma.$disconnect()
    process.exit(1)
  })
