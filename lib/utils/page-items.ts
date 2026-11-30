/**
 * The page numbers to show (#405): the first, the last and the ones beside the current page, with "gap"
 * for the rest — never more than 7 items, however many pages there are. 1 2 3 … 36, 1 … 17 18 19 … 36.
 */
export function pageItems(page: number, total: number): (number | "gap")[] {
  const last = Math.max(1, Math.floor(total) || 1)
  const current = Math.min(Math.max(1, Math.floor(page) || 1), last)
  const start = Math.max(1, Math.min(current - 1, last - 2))
  const shown = [...new Set([1, start, start + 1, start + 2, last])].filter((n) => n <= last).sort((a, b) => a - b)
  const items: (number | "gap")[] = []
  shown.forEach((n, i) => {
    const before = shown[i - 1]
    // A gap of one page shows that page instead of dots
    if (i > 0 && n - before === 2) items.push(n - 1)
    else if (i > 0 && n - before > 2) items.push("gap")
    items.push(n)
  })
  return items
}
