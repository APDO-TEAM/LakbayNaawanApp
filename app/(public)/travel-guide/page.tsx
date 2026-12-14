import { redirect } from "next/navigation"

// Outside-Naawan travel guides were removed (Revision Report v3 §4.3); travel
// guidance now lives in each itinerary's Naawan Travel Guide.
export default function TravelGuideRedirect() {
  redirect("/itinerary")
}
