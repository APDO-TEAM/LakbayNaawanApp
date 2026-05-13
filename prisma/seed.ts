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
    prisma.amenity.upsert({ where: { name: "Parking" }, update: {}, create: { name: "Parking", icon: "ParkingCircle" } }),
    prisma.amenity.upsert({ where: { name: "Restroom" }, update: {}, create: { name: "Restroom", icon: "Toilet" } }),
    prisma.amenity.upsert({ where: { name: "Food Stalls" }, update: {}, create: { name: "Food Stalls", icon: "UtensilsCrossed" } }),
    prisma.amenity.upsert({ where: { name: "Lifeguard" }, update: {}, create: { name: "Lifeguard", icon: "Anchor" } }),
    prisma.amenity.upsert({ where: { name: "WiFi" }, update: {}, create: { name: "WiFi", icon: "Wifi" } }),
  ])

  console.log(`✅ ${amenities.length} amenities created`)

  // Activities
  const activities = await Promise.all([
    prisma.activity.upsert({ where: { name: "Swimming" }, update: {}, create: { name: "Swimming", icon: "Waves" } }),
    prisma.activity.upsert({ where: { name: "Hiking" }, update: {}, create: { name: "Hiking", icon: "TrendingUp" } }),
    prisma.activity.upsert({ where: { name: "Snorkeling" }, update: {}, create: { name: "Snorkeling", icon: "Fish" } }),
    prisma.activity.upsert({ where: { name: "Photography" }, update: {}, create: { name: "Photography", icon: "Camera" } }),
    prisma.activity.upsert({ where: { name: "Bird Watching" }, update: {}, create: { name: "Bird Watching", icon: "Bird" } }),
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

  const manager = await prisma.user.upsert({
    where: { email: "manager@lakbaynaawan.ph" },
    update: {},
    create: {
      name: "Cultural Center Manager",
      email: "manager@lakbaynaawan.ph",
      password: managerPassword,
      role: "MANAGER",
      status: "ACTIVE",
    },
  })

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

  const spotsData = [
    {
      name: "Naawan White Beach",
      slug: "naawan-white-beach",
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
      managerId: manager.id,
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
      managerId: manager.id,
      amenities: [amenParking.id, amenRestroom.id, amenWifi.id],
      activities: [actPhotography.id],
      fareRates: [],
    },
    {
      name: "Macajalar Bay Overlook",
      slug: "macajalar-bay-overlook",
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
  ]

  const spots: TouristSpot[] = []
  for (const spotData of spotsData) {
    const { amenities: amenityIds, activities: activityIds, fareRates, ...data } = spotData
    const spot = await prisma.touristSpot.upsert({
      where: { slug: data.slug },
      update: {},
      create: {
        ...data,
        amenities: { connect: amenityIds.map((id) => ({ id })) },
        activities: { connect: activityIds.map((id) => ({ id })) },
        fareRates: { create: fareRates },
      },
    })
    spots.push(spot)
  }

  console.log(`✅ ${spots.length} tourist spots created`)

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

  // Sample Visitor Logs
  const visitorNames = [
    "Maria Santos", "Juan dela Cruz", "Ana Reyes", "Carlos Mapa",
    "Rosa Flores", "Miguel Lim", "Patricia Go", "Rafael Torres",
    "Cristina Dy", "Eduardo Tan",
  ]

  const visitorLogs = []
  for (let i = 0; i < 20; i++) {
    const spot = spots[i % spots.length]
    const name = visitorNames[i % visitorNames.length]
    const daysAgo = Math.floor(Math.random() * 30)
    const visitedAt = new Date()
    visitedAt.setDate(visitedAt.getDate() - daysAgo)

    visitorLogs.push(
      prisma.visitorLog.create({
        data: {
          spotId: spot.id,
          userId: i % 3 === 0 ? tourist.id : null,
          visitorName: name,
          visitorType: i % 2 === 0 ? "Tourist" : "Local",
          lat: spot.lat + (Math.random() - 0.5) * 0.001,
          lng: spot.lng + (Math.random() - 0.5) * 0.001,
          visitedAt,
        },
      })
    )
  }

  await Promise.all(visitorLogs)
  console.log("✅ 20 visitor logs created")

  // Sample Feedback
  const feedbackData = [
    { rating: 5, comment: "Absolutely beautiful! The water is crystal clear and the sand is pristine. A must-visit when in Misamis Oriental.", sentiment: "POSITIVE" as const },
    { rating: 5, comment: "Mount Naawan Trail is worth every step. The view from the top is breathtaking — you can see all the way to Cagayan de Oro on a clear day!", sentiment: "POSITIVE" as const },
    { rating: 4, comment: "Naawan Heritage Church is a piece of living history. The architecture and the quiet atmosphere make it a wonderful place for reflection.", sentiment: "POSITIVE" as const },
    { rating: 5, comment: "Iponan Cove is my new favorite beach spot. So peaceful and uncrowded. The snorkeling was fantastic!", sentiment: "POSITIVE" as const },
    { rating: 4, comment: "The Cultural Center gave me a deep appreciation for Naawanon heritage. The exhibits were well-curated and informative.", sentiment: "POSITIVE" as const },
    { rating: 4, comment: "Balingasag Spring is a hidden gem. The water is refreshingly cool even on the hottest days.", sentiment: "POSITIVE" as const },
    { rating: 5, comment: "The Macajalar Bay Overlook has the most stunning sunset views. We stayed until after dark — absolutely worth it.", sentiment: "POSITIVE" as const },
    { rating: 3, comment: "Nice beach but could use better facilities. More trash bins and cleaner restrooms would make a big difference.", sentiment: "NEUTRAL" as const },
    { rating: 4, comment: "The Eco Adventure Park was thrilling! My kids loved the zip line. Staff were very professional and safety-conscious.", sentiment: "POSITIVE" as const },
    { rating: 5, comment: "Naawan is truly a paradise waiting to be discovered. Every destination we visited was memorable. Will definitely return!", sentiment: "POSITIVE" as const },
  ]

  const feedbackRecords = feedbackData.map((fd, i) => {
    const spot = spots[i % spots.length]
    return prisma.feedback.create({
      data: {
        spotId: spot.id,
        userId: i % 2 === 0 ? tourist.id : null,
        rating: fd.rating,
        comment: fd.comment,
        sentiment: fd.sentiment,
        visitorName: visitorNames[i % visitorNames.length],
        isApproved: true,
      },
    })
  })

  await Promise.all(feedbackRecords)
  console.log("✅ 10 feedback records created")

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
