"use client"

import * as React from "react"
import { Clock } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface TimePickerProps {
  value?: string       // "HH:MM" 24-hour format
  onChange: (value: string | undefined) => void
  disabled?: boolean
  className?: string
  id?: string
}

function generateHours() {
  return Array.from({ length: 24 }, (_, i) =>
    String(i).padStart(2, "0")
  )
}

function generateMinutes() {
  return ["00", "15", "30", "45"]
}

function to12Hour(hour: string): string {
  const h = parseInt(hour, 10)
  if (h === 0) return "12 AM"
  if (h < 12) return `${h} AM`
  if (h === 12) return "12 PM"
  return `${h - 12} PM`
}

export function TimePicker({
  value,
  onChange,
  disabled,
  className,
  id,
}: TimePickerProps) {
  const [hour, minute] = value ? value.split(":") : ["", ""]

  function handleHourChange(h: string) {
    const m = minute || "00"
    onChange(`${h}:${m}`)
  }

  function handleMinuteChange(m: string) {
    const h = hour || "08"
    onChange(`${h}:${m}`)
  }

  return (
    <div className={cn("flex items-center gap-2", className)} id={id}>
      {/* Hour */}
      <Select
        value={hour || undefined}
        onValueChange={handleHourChange}
        disabled={disabled}
      >
        <SelectTrigger className="flex-1 rounded-xl">
          <Clock className="mr-1.5 h-3.5 w-3.5 text-stone-400 shrink-0" />
          <SelectValue placeholder="Hour" />
        </SelectTrigger>
        <SelectContent className="max-h-56">
          {generateHours().map((h) => (
            <SelectItem key={h} value={h}>
              {to12Hour(h)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <span className="text-stone-400 font-medium text-sm shrink-0">:</span>

      {/* Minute */}
      <Select
        value={minute || undefined}
        onValueChange={handleMinuteChange}
        disabled={disabled}
      >
        <SelectTrigger className="w-20 rounded-xl">
          <SelectValue placeholder="Min" />
        </SelectTrigger>
        <SelectContent>
          {generateMinutes().map((m) => (
            <SelectItem key={m} value={m}>
              :{m}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
