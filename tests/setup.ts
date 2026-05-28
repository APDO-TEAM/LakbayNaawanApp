import "@testing-library/jest-dom"
import { vi } from "vitest"

// Mock environment variables for tests
process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test"
process.env.NEXTAUTH_SECRET = "test-secret-for-tests-minimum-16-chars"
// NODE_ENV is read-only; Vitest sets it to "test" automatically

// Mock next/navigation for component tests
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}))

// Mock next/headers
vi.mock("next/headers", () => ({
  headers: () => ({
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    get: (_k: string) => null,
  }),
  cookies: () => ({
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    get: (_k: string) => null,
    set: vi.fn(),
  }),
}))
