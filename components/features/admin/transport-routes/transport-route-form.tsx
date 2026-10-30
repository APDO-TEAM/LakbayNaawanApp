"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useForm, Controller } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { Loader2, AlertCircle, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  transportRouteSchema,
  type TransportRouteInput,
  TRANSPORT_TYPES,
  TRANSPORT_TYPE_LABELS,
} from "@/lib/validations/transport-route.schema"
import {
  createTransportRouteAction,
  updateTransportRouteAction,
} from "@/app/admin/(protected)/transport-routes/actions"
import { useConfirm } from "@/components/shared/confirm-dialog"

interface TransportRouteFormProps {
  mode: "create" | "edit"
  routeId?: string
  defaultValues?: Partial<TransportRouteInput>
  spots: { id: string; name: string }[]
}

export function TransportRouteForm({ mode, routeId, defaultValues, spots }: TransportRouteFormProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isDirty },
  } = useForm<TransportRouteInput>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(transportRouteSchema) as any,
    defaultValues: {
      transportType: "TRICYCLE",
      isBidirectional: true,
      isActive: true,
      ...defaultValues,
    },
  })

  const confirm = useConfirm()
  // Leaving with unsaved changes asks first (Revision Report v3 §1.2)
  async function cancelEdit(to: string) {
    if (isDirty && !(await confirm({ title: "Discard your changes?", description: "You have unsaved changes on this form. They will be lost.", confirmLabel: "Discard Changes", cancelLabel: "Keep Editing", tone: "danger" }))) return
    router.push(to)
  }

  function onSubmit(data: TransportRouteInput) {
    setSuccessMsg(null)
    setErrorMsg(null)
    startTransition(async () => {
      const result =
        mode === "create"
          ? await createTransportRouteAction(data)
          : await updateTransportRouteAction(routeId!, data)

      if (!result.success) {
        setErrorMsg(result.error)
        return
      }
      setSuccessMsg(mode === "create" ? "Route created!" : "Changes saved.")
      if (mode === "create") {
        setTimeout(() => router.push("/admin/transport-routes"), 1000)
      }
    })
  }

  const err = (field: keyof TransportRouteInput) =>
    errors[field]?.message as string | undefined

  return (
    <form
      onSubmit={handleSubmit(onSubmit as unknown as Parameters<typeof handleSubmit>[0])}
      className="space-y-6"
      noValidate
    >
      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {successMsg}
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>From Location <span className="text-red-500">*</span></Label>
            <Controller
              name="fromSpotId"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger><SelectValue placeholder="Select From Location" /></SelectTrigger>
                  <SelectContent>
                    {spots.map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {err("fromSpotId") && <p className="text-xs text-red-600">{err("fromSpotId")}</p>}
          </div>

          <div className="space-y-1.5">
            <Label>To Location <span className="text-red-500">*</span></Label>
            <Controller
              name="toSpotId"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger><SelectValue placeholder="Select To Location" /></SelectTrigger>
                  <SelectContent>
                    {spots.map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {err("toSpotId") && <p className="text-xs text-red-600">{err("toSpotId")}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Transport Type <span className="text-red-500">*</span></Label>
            <Controller
              name="transportType"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger><SelectValue placeholder="Select Transport Type" /></SelectTrigger>
                  <SelectContent>
                    {TRANSPORT_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>{TRANSPORT_TYPE_LABELS[t]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="fare">Fare Price (₱) <span className="text-red-500">*</span></Label>
            <Input
              id="fare"
              type="number"
              min={0}
              step="any"
              placeholder="e.g. 50"
              {...register("fare", { setValueAs: (v) => (v === "" ? undefined : Number(v)) })}
            />
            {err("fare") && <p className="text-xs text-red-600">{err("fare")}</p>}
          </div>
        </div>

        <div className="flex items-center gap-3 p-4 rounded-xl bg-stone-50 border border-stone-200">
          <input
            id="isBidirectional"
            type="checkbox"
            className="h-4 w-4 rounded border-stone-300 text-emerald-600"
            {...register("isBidirectional")}
          />
          <div>
            <label htmlFor="isBidirectional" className="text-sm font-medium text-stone-900 cursor-pointer">
              Use same fare for reverse route
            </label>
            <p className="text-xs text-stone-500">
              The fare also applies from the To location back to the From location. Turn this off if the reverse direction has a different official fare, then register it separately.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 p-4 rounded-xl bg-stone-50 border border-stone-200">
          <input
            id="isActive"
            type="checkbox"
            className="h-4 w-4 rounded border-stone-300 text-emerald-600"
            {...register("isActive")}
          />
          <div>
            <label htmlFor="isActive" className="text-sm font-medium text-stone-900 cursor-pointer">
              Active
            </label>
            <p className="text-xs text-stone-500">
              Only active routes are used when pricing itinerary transportation.
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 pt-2">
        <Button
          type="button"
          variant="outline"
          className="rounded-xl"
          onClick={() => cancelEdit("/admin/transport-routes")}
          disabled={isPending}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isPending}
          className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white min-w-[120px]"
        >
          {isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving…
            </>
          ) : mode === "create" ? (
            "Add Route"
          ) : (
            "Save Changes"
          )}
        </Button>
      </div>
    </form>
  )
}
