import type { TaxonomyKind } from "@/lib/services/taxonomy.service"

/**
 * #385: commonly used names offered in a searchable list when adding a Tourist Spot Category, Amenity or
 * Dining Tag (an "Others (Please Specify)" entry allows a custom name). Names already registered are left out.
 */
export const TAXONOMY_PRESETS: Record<TaxonomyKind, string[]> = {
  category: ["Adventure", "Beach", "Cultural", "Heritage", "Historical", "Mountain", "Nature", "Park", "Religious", "Resort", "Waterfall", "River", "Spring", "Farm", "Viewpoint", "Camping", "Eco-Tourism", "Recreational"],
  amenity: ["Parking", "Restroom", "Shower Room", "Changing Room", "Cottages", "Picnic Tables", "Swimming Pool", "Kiddie Pool", "Lifeguard", "First Aid", "Wi-Fi", "Food Stalls", "Restaurant", "Drinking Water", "Videoke", "Function Hall", "Air Conditioning", "Camping Area", "Souvenir Shop", "Wheelchair Access", "CCTV", "Prayer Room"],
  diningTag: ["Seafood", "Filipino", "Local Delicacies", "Fast Food", "Café", "Bakery", "Barbecue", "Grill", "Vegetarian", "Vegan-Friendly", "Halal", "Desserts", "Milk Tea", "Coffee", "Family-Friendly", "Budget-Friendly", "Buffet", "Street Food", "Pizza", "Noodles"],
}
export const OTHERS_OPTION = "Others (Please Specify)"
