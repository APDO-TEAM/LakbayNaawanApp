"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { LogOut, User } from "lucide-react"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { touristSignOutAction } from "@/app/account/actions"

/**
 * The Tourist Account's profile menu (#192), uniform with the Admin's: name and email, My Profile,
 * and a red Sign Out — no Settings. Signs out of the Tourist Account only (#193).
 */
export function TouristUserMenu({ name, email }: { name: string | null; email: string }) {
  const router = useRouter()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const initials = (name ?? email).split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2)

  function handleSignOut() {
    startTransition(async () => {
      await touristSignOutAction()
      router.push("/")
      router.refresh()
    })
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="flex items-center gap-2 rounded-xl p-1.5 transition-colors hover:bg-stone-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500" aria-label="User menu">
            <Avatar className="h-8 w-8">
              <AvatarFallback className="bg-emerald-100 text-xs font-semibold text-emerald-700">{initials}</AvatarFallback>
            </Avatar>
            <div className="hidden flex-col items-start sm:flex">
              <span className="max-w-[140px] truncate text-sm font-medium leading-tight text-stone-900">{name ?? email}</span>
              <Badge variant="outline" className="h-4 rounded-full border-emerald-200 bg-emerald-50 px-1.5 py-0 text-[10px] leading-none text-emerald-700">TOURIST</Badge>
            </div>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col gap-0.5">
              <p className="truncate text-sm font-semibold text-stone-900">{name}</p>
              <p className="truncate text-xs text-stone-500">{email}</p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/account/profile" className="cursor-pointer">
              <User className="mr-2 h-4 w-4" />My Profile
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setConfirmOpen(true)} className="cursor-pointer text-red-600 focus:bg-red-50 focus:text-red-600">
            <LogOut className="mr-2 h-4 w-4" />Sign Out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Sign out?</DialogTitle>
            <DialogDescription>You will be signed out of your Tourist Account and returned to the home page.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={isPending}>Cancel</Button>
            <Button onClick={handleSignOut} disabled={isPending} className="bg-red-600 text-white hover:bg-red-700">
              {isPending ? "Signing out…" : "Sign Out"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
