"use client"

import { Printer } from "lucide-react"
import { Button } from "@/components/ui/button"

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)

/** Opens the fixed Naawan Tourism Review QR print template (Revision Report v3 §9.5). */
export function openReviewQRPrint({ dataUrl, name, location, services }: { dataUrl: string; name: string; location: string; services: string[] }) {
    const w = window.open("", "_blank", "width=720,height=960")
    if (!w) return
    const logo = `${window.location.origin}/naawan-logo.png`
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Review QR — ${esc(name)}</title>
<style>
  @page { size: A5 portrait; margin: 0 }
  * { box-sizing: border-box }
  body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; background: #f5f5f4; color: #1c1917 }
  .sheet { width: 148mm; min-height: 210mm; margin: 0 auto; background: #fff; padding: 12mm 10mm; text-align: center; border: 6px solid #065f46 }
  .brand { display: flex; flex-direction: column; align-items: center; gap: 4px; color: #065f46; font-weight: 800; letter-spacing: .08em; font-size: 13px }
  .brand img { width: 64px; height: 64px; object-fit: contain }
  .tag { font-style: italic; font-weight: 500; letter-spacing: 0; color: #57534e; font-size: 12px }
  h1 { margin: 10mm 0 2mm; font-size: 26px; line-height: 1.1; color: #064e3b }
  .sub { margin: 0; color: #57534e; font-size: 13px }
  .qr { margin: 7mm auto 3mm; width: 62mm; height: 62mm; border: 2px solid #065f46; border-radius: 12px; padding: 3mm }
  .qr img { width: 100%; height: 100% }
  .scan { display: inline-block; background: #065f46; color: #fff; font-weight: 800; letter-spacing: .12em; padding: 4px 14px; border-radius: 999px; font-size: 13px }
  .name { margin: 6mm 0 1mm; font-size: 18px; font-weight: 800 }
  .loc { margin: 0; color: #57534e; font-size: 12px }
  .svc-title { margin: 6mm 0 2mm; font-size: 12px; font-weight: 800; letter-spacing: .12em; color: #065f46 }
  .svcs { display: flex; justify-content: center; gap: 8px; flex-wrap: wrap }
  .svc { border-radius: 999px; padding: 4px 12px; font-size: 12px; font-weight: 700; color: #fff }
  .s0 { background: #047857 } .s1 { background: #2563eb } .s2 { background: #f97316 }
  .foot { margin-top: 7mm; font-size: 11px; color: #78716c }
  .bar { text-align: center; padding: 12px } .bar button { font: inherit; padding: 8px 18px; border-radius: 10px; border: 0; background: #065f46; color: #fff; font-weight: 700; cursor: pointer }
  @media print { .bar { display: none } body { background: #fff } }
</style></head><body>
<div class="bar"><button onclick="window.print()">Print</button></div>
<div class="sheet">
  <div class="brand"><img src="${logo}" alt="" />NAAWAN TOURISM<span class="tag">Naawan is Home</span></div>
  <h1>YOUR FEEDBACK<br/>MATTERS TO US.</h1>
  <p class="sub">Help us improve our services by sharing your experience.</p>
  <div class="qr"><img src="${dataUrl}" alt="Review QR code" /></div>
  <span class="scan">SCAN ME</span>
  <p class="name">${esc(name)}</p>
  <p class="loc">${esc(location)}</p>
  <p class="svc-title">REVIEW OUR SERVICES</p>
  <div class="svcs">${services.map((s, i) => `<span class="svc s${i % 3}">${esc(s)}</span>`).join("")}</div>
  <p class="foot">Reviews are checked by the Naawan Tourism Office before they appear. · LakbayNaawan</p>
</div></body></html>`)
    w.document.close()
}

/** Preview → Print of the fixed Naawan Tourism Review QR template. */
export function ReviewQRPrintButton(props: { dataUrl: string; name: string; location: string; services: string[] }) {
  return (
    <Button type="button" variant="outline" className="rounded-xl" onClick={() => openReviewQRPrint(props)}>
      <Printer className="mr-1.5 h-4 w-4" />Preview &amp; Print
    </Button>
  )
}
