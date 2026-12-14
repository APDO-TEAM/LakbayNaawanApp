// One year of visitor activity and reviews (#168, #203, #209), shared by the demo seeder
// (scripts/seed-demo.ts) and the live-site year (scripts/seed-live-year.ts). Pure: returns rows,
// the caller inserts them. Dates run over the 365 days before \`end\`; summer, Holy Week, December
// and weekends are busier; popular spots get more visits.

export interface YearInput {
  /** Published tourist spots (the bus terminal is skipped for reviews) */
  published: { id: string; slug: string }[]
  /** Published accommodations and the spot each belongs to */
  stays: { id: string; spotId: string | null }[]
  dinings: { id: string }[]
  rand: () => number
  /** New row id */
  cuid: () => string
  /** Share of reviews already approved (the live site uses 1 so managers get no queue) */
  approvedShare?: number
  end?: Date
}

export function yearOfRecords({ published, stays, dinings, rand, cuid, approvedShare = 0.8, end: endAt }: YearInput) {
  const int = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1))
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)]
  const weighted = <T,>(xs: readonly { v: T; w: number }[]) => {
    let r = rand() * xs.reduce((s, x) => s + x.w, 0)
    for (const x of xs) { if ((r -= x.w) <= 0) return x.v }
    return xs[xs.length - 1].v
  }
  const MONTH_WEIGHT = [0.8, 0.8, 1.2, 1.6, 1.8, 1.1, 0.8, 0.8, 0.7, 0.8, 0.9, 1.5]
  const DAY_WEIGHT = [1.9, 0.7, 0.6, 0.6, 0.7, 1.0, 2.0] // Sun..Sat
  const popularity = new Map(published.map((s, i) => [s.id, i % 4 === 0 ? 3 : i % 3 === 0 ? 2 : 1]))
  const ORIGINS = [
    { residence: "Cagayan de Oro City", province: "Misamis Oriental", w: 30 }, { residence: "Naawan", province: null, w: 12 } /* locals: the reports count a log without a province as Local (#203) */,
    { residence: "Initao", province: "Misamis Oriental", w: 8 }, { residence: "Manticao", province: "Misamis Oriental", w: 6 },
    { residence: "Iligan City", province: "Lanao del Norte", w: 14 }, { residence: "Opol", province: "Misamis Oriental", w: 5 },
    { residence: "Malaybalay City", province: "Bukidnon", w: 5 }, { residence: "Ozamiz City", province: "Misamis Occidental", w: 4 },
    { residence: "Davao City", province: "Davao del Sur", w: 3 }, { residence: "Cebu City", province: "Cebu", w: 3 },
    { residence: "Manila", province: "Metro Manila", w: 2 },
    // A few foreign visitors (#203)
    { residence: "Seoul", province: null, country: "South Korea", w: 1.2 }, { residence: "Los Angeles", province: null, country: "United States", w: 0.8 },
    { residence: "Tokyo", province: null, country: "Japan", w: 0.5 }, { residence: "Sydney", province: null, country: "Australia", w: 0.4 },
  ].map((o) => ({ v: o as { residence: string; province: string | null; country?: string; w: number }, w: o.w }))
  // Visitor names from common Filipino first and last names, so a year of records doesn't repeat a few people (#203)
  const FIRST = ["Maria", "Juan", "Angelica", "Mark", "Kristine", "Rodel", "Jessa Mae", "Ramon", "Grace", "Paolo", "Liezel", "Jun", "Shiela Mae", "Arnel", "Rhea", "Joshua", "Princess", "Kenneth", "Jerome", "Mae Ann", "Christian", "Daisy", "Rey", "Lovely", "Jonathan", "Cherry", "Bryan", "Kimberly", "Ronald", "Hazel", "Vincent", "Joy", "Carlo", "Ana Marie", "Dennis", "April", "Jayson", "Nicole", "Romeo", "Sarah"]
  const LAST = ["Santos", "dela Cruz", "Reyes", "Villanueva", "Bautista", "Gonzales", "Tan", "Abellana", "Lumbre", "Cabahug", "Pabillore", "Ladera", "Ochea", "Dagondon", "Galarrita", "Emata", "Sabio", "Pacana", "Lagura", "Ybañez", "Daba", "Neri", "Acenas", "Roa", "Chaves", "Valmores", "Bacus", "Jamisola", "Labis", "Salvaña"]
  const person = () => `${pick(FIRST)} ${pick(LAST)}`
  const end = new Date(endAt ?? new Date()); end.setHours(0, 0, 0, 0)
  const days: { date: Date; w: number }[] = []
  for (let i = 365; i >= 1; i--) {
    const d = new Date(end); d.setDate(d.getDate() - i)
    let w = MONTH_WEIGHT[d.getMonth()] * DAY_WEIGHT[d.getDay()]
    if (d.getMonth() === 11 && d.getDate() >= 24 && d.getDate() <= 31) w *= 1.8 // holidays
    days.push({ date: d, w })
  }
  // About 7 check-ins a day on average over the year, more on weekends, summer and the holidays (#203)
  const TOTAL = 2600
  const logs: Record<string, unknown>[] = []
  const spotWeights = published.filter((s) => s.slug !== "naawan-bus-terminal").map((s) => ({ v: s, w: popularity.get(s.id) ?? 1 }))
  for (let i = 0; i < TOTAL; i++) {
    const day = weighted(days.map((d) => ({ v: d.date, w: d.w })))
    const s = weighted(spotWeights)
    const stay = stays.find((a) => a.spotId === s.id)
    const visitType = stay ? weighted([{ v: "TOURIST_SPOT", w: 6 }, { v: "BOTH", w: 3 }, { v: "ACCOMMODATION", w: 1 }]) : "TOURIST_SPOT"
    const group = weighted([{ v: 1, w: 2 }, { v: 2, w: 4 }, { v: int(3, 5), w: 4 }, { v: int(6, 12), w: 2 }, { v: int(13, 30), w: 0.5 }])
    const male = int(0, group)
    const o = weighted(ORIGINS)
    const at = new Date(day); at.setHours(int(7, 16), int(0, 59))
    logs.push({
      id: cuid(), spotId: visitType === "ACCOMMODATION" ? null : s.id, accommodationId: visitType === "TOURIST_SPOT" ? null : stay?.id ?? null,
      visitType, visitorName: person(), groupSize: group, maleCount: male, femaleCount: group - male,
      residence: o.residence, province: o.province, country: o.country ?? "Philippines", source: rand() < 0.8 ? "QR" : "MANUAL",
      visitPurpose: pick(["Leisure", "Family outing", "Swimming", "Sightseeing", "Team building", "Hiking"]), visitedAt: at,
    })
  }
  // ─── 5. Reviews and Naawan Tourism Feedback ───────────────────────────────
  // Comments fit the kind of place and are built from parts, so a year of reviews reads naturally (#203)
  type Kind = "spot" | "dining" | "stay"
  const OPEN: Record<"good" | "mid" | "bad", string[]> = {
    good: ["Highly recommended!", "We had a great time.", "Will definitely come back.", "Sulit kaayo!", "Worth the trip.", "Five stars from our family.", "Loved our visit.", "A must-visit in Naawan."],
    mid: ["Okay overall.", "Not bad.", "Decent experience.", "It was fine.", "Good, but could be better."],
    bad: ["A bit disappointing this time.", "Needs improvement.", "Not what we expected."],
  }
  const DETAIL: Record<Kind, Record<"good" | "mid" | "bad", string[]>> = {
    spot: {
      good: ["The view is beautiful, especially in the late afternoon.", "Clean surroundings and friendly staff.", "Perfect for a family day trip — the kids loved it.", "The water was clear and refreshing.", "Affordable entrance fee for what you get.", "Well-maintained cottages and clean comfort rooms.", "Great spot for photos.", "Easy to reach from the highway by habal-habal."],
      mid: ["It gets crowded on weekends.", "Parking was a bit limited.", "Some cottages need repainting.", "Bring your own food, there are few stores nearby.", "Signage going there could be clearer."],
      bad: ["The comfort rooms need more cleaning.", "The road going there is rough after the rain.", "Too crowded during the holidays.", "Some trash around the area."],
    },
    dining: {
      good: ["The food was delicious and the servings are big.", "Fresh seafood at a fair price.", "Fast service and friendly staff.", "Their grilled dishes are the best in town.", "Cozy place, good for groups.", "Great coffee and desserts."],
      mid: ["Food was good but the service was slow at lunch.", "A bit pricey for the serving size.", "Limited seats on weekends.", "Some items on the menu were not available."],
      bad: ["We waited almost an hour for our orders.", "The food was cold when served.", "The place was not very clean."],
    },
    stay: {
      good: ["Clean rooms and comfortable beds.", "Friendly staff and quick check-in.", "Good value for the price.", "Quiet place, we slept well.", "Near the beach, very convenient.", "The aircon and hot shower worked well."],
      mid: ["Room was okay but a little small.", "Wi-Fi was slow in the evening.", "Check-in took a while.", "Bathroom could be cleaner."],
      bad: ["The aircon was not cold enough.", "Noisy at night.", "The room smelled damp."],
    },
  }
  const review = (kind: Kind) => {
    const rating = weighted([{ v: 5, w: 5 }, { v: 4, w: 4 }, { v: 3, w: 2 }, { v: 2, w: 0.6 }, { v: 1, w: 0.3 }])
    const tone = rating >= 4 ? "good" : rating === 3 ? "mid" : "bad"
    const comment = rand() < 0.35 ? pick(DETAIL[kind][tone]) : `${pick(OPEN[tone])} ${pick(DETAIL[kind][tone])}`
    const at = weighted(days.map((d) => ({ v: d.date, w: d.w })))
    const approved = rand() < approvedShare
    return { id: cuid(), rating, comment, sentiment: rating >= 4 ? "POSITIVE" : rating === 3 ? "NEUTRAL" : "NEGATIVE", visitorName: person(), isApproved: approved, isReviewed: approved, createdAt: at }
  }
  const spotReviews = published.filter((s) => s.slug !== "naawan-bus-terminal").flatMap((s) => Array.from({ length: int(10, 24) }, () => ({ ...review("spot"), spotId: s.id, source: "QR" })))
  const dReviews = dinings.flatMap((d) => Array.from({ length: int(6, 15) }, () => ({ ...review("dining"), diningId: d.id })))
  const aReviews = stays.flatMap((a) => Array.from({ length: int(6, 15) }, () => ({ ...review("stay"), accommodationId: a.id })))
  // A year of Naawan Tourism Feedback, each message once, the newest few still unread (#203)
  const TOURISM = ["Please add more signage going to the waterfalls.", "Naawan is beautiful! Hope there will be more food stalls at the boulevard.", "The QR check-in was easy to use. Thank you!", "Suggest adding a map at the bus terminal for first-time visitors.", "More garbage bins at the beach please.", "Can you post the habal-habal fares at the terminal?", "Loved the festival! Please share the schedule earlier next year.",
    "The itinerary planner helped us plan our weekend. Salamat!", "Please improve the road going to the mountain resorts.", "More lights at the boulevard at night would be safer.", "We enjoyed the sunset at the boulevard. Very relaxing.", "Hope there will be a tourist information desk at the town hall.", "The fares listed on the website matched what we paid. Very helpful.", "Add more parking near the beach resorts during weekends.", "Please post the opening hours of the waterfalls at the entrance.", "Friendly people everywhere we went. We'll be back!",
    "Can you add more pictures of the accommodations on the website?", "Suggest a shuttle from the bus terminal to the resorts on holidays.", "Clean beaches compared to last year. Good job!", "The QR code at one resort was faded, please replace it.", "More vegetarian options in the restaurants would be nice.", "The events page helped us catch the fireworks display.", "Please add life guards at the public beach on weekends.", "Hope the Travel Guide can include jeepney routes too.",
    "Very affordable trip for our barkada.", "Some comfort rooms at the tourist spots need water.", "Thank you for the warm welcome during the fiesta!", "Please add an English and Bisaya version of the signs.", "Nice website, easy to find the dining places.", "Suggest a bike lane along the national highway."]
  const feedbackDates = TOURISM.map(() => weighted(days.map((d) => ({ v: d.date, w: d.w })))).sort((a, b) => b.getTime() - a.getTime())
  const tourismFeedback = TOURISM.map((message, i) => ({ id: cuid(), message, isRead: i > 3, createdAt: feedbackDates[i] }))
  return { visitorLogs: logs, spotReviews, diningReviews: dReviews, stayReviews: aReviews, tourismFeedback }
}
