import fs from "node:fs"
import path from "node:path"

/**
 * The Naawan Town Hall HD photo is the cover for Destinations, Dining and Stay
 * (Revision Report v3 §2.2–2.4). Until the file is added at
 * public/naawan-town-hall.jpg, pages keep their current cover.
 */
export function townHallCover(): string | null {
  try {
    return fs.existsSync(path.join(process.cwd(), "public", "naawan-town-hall.jpg")) ? "/naawan-town-hall.jpg" : null
  } catch {
    return null
  }
}
