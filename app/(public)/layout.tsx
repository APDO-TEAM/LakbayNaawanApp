import { Navbar } from "@/components/shared/navbar"
import { Footer } from "@/components/shared/footer"
import { HideOnHome } from "@/components/shared/hide-on-home"

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      <Navbar />
      <main id="main-content">{children}</main>
      <HideOnHome><Footer /></HideOnHome>
    </>
  )
}
