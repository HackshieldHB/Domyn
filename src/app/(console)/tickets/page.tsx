"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useMemo, useState } from "react"
import type { ColumnDef } from "@tanstack/react-table"
import { DataTable } from "@/components/data-table"
import { useResource } from "@/lib/client"
import { Badge, Empty, ErrorNote, Loading, statusTone } from "@/components/ui"
import { labelOf } from "@/lib/labels"

type TicketList = {
  items: Array<{
    id: string
    reference: string
    status: string
    priority: string
    rating: number
    category: string
    locationName: string
    buildingName: string
    assignedStaffName: string | null
    fallbackUserName: string | null
    reasons: Array<{ label: string }>
    receivedAt: string
    sla: { primary: string; ageMinutes: number }
  }>
  total: number
  page: number
  timeZone: string
}

type Boot = { user: { roleKey: string; staffId: string | null; permissions: string[] } }
type CheckIns = { missing: Array<{ staffName: string; locationName: string; shiftName: string }> }

export default function TicketsPage() {
  const router = useRouter()
  const search = useSearchParams()
  const boot = useResource<Boot>("/api/v1/bootstrap")
  const mineAsked = search.get("mine") === "1"
  const [choice, setChoice] = useState<{ mine: boolean; view: "open" | "mine" | "all" } | null>(null)
  const view = choice && choice.mine === mineAsked ? choice.view : mineAsked ? "mine" : "open"
  const [status, setStatus] = useState("")
  const [q, setQ] = useState("")
  const staffId = boot.data?.user.staffId
  const params = new URLSearchParams()
  if (view !== "all") params.set("open", "1")
  if (view === "mine" && staffId) params.set("staffId", staffId)
  if (status && view !== "mine") params.set("status", status)
  if (q) params.set("q", q)
  params.set("pageSize", "100")
  const { data, error, loading } = useResource<TicketList>(boot.data && (view !== "mine" || staffId) ? `/api/v1/tickets?${params.toString()}` : null)
  const checkins = useResource<CheckIns>(boot.data?.user.roleKey === "STAFF" ? "/api/v1/checkins?pageSize=1" : null)
  const columns = useMemo<ColumnDef<TicketList["items"][number], unknown>[]>(() => [
    { header: "Reference", cell: ({ row }) => <Link className="font-medium text-ink underline decoration-line underline-offset-2" href={`/tickets/${row.original.id}`}>{row.original.reference}</Link> },
    { header: "Place", cell: ({ row }) => <span>{row.original.locationName}<span className="block text-xs text-muted">{row.original.buildingName} · {labelOf(row.original.category)}</span></span> },
    { header: "Priority", cell: ({ row }) => <Badge tone={row.original.priority === "HIGH" || row.original.priority === "URGENT" ? "danger" : "neutral"}>{labelOf(row.original.priority)}</Badge> },
    { header: "Rating", cell: ({ row }) => `${row.original.rating}/5` },
    { header: "Reasons", cell: ({ row }) => row.original.reasons.map((reason) => reason.label).join(", ") || "—" },
    { header: "Person", cell: ({ row }) => row.original.assignedStaffName || row.original.fallbackUserName || "Unassigned" },
    { header: "Status", cell: ({ row }) => <Badge tone={statusTone(row.original.status)}>{labelOf(row.original.status)}</Badge> },
    { header: "SLA", cell: ({ row }) => <span><Badge tone={statusTone(row.original.sla.primary)}>{labelOf(row.original.sla.primary)}</Badge><span className="block text-xs text-muted">{Math.round(row.original.sla.ageMinutes)} min</span></span> },
    { header: "Received", cell: ({ row }) => new Date(row.original.receivedAt).toLocaleString("en-GB", { timeZone: data?.timeZone, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "short" }) },
  ], [data?.timeZone])

  function choose(next: "open" | "mine" | "all") {
    setChoice({ mine: next === "mine", view: next })
    setStatus("")
    router.replace(next === "mine" ? "/tickets?mine=1" : "/tickets")
  }

  const statuses = view === "all" ? ["", "NEW", "ASSIGNED", "IN_PROGRESS", "RESOLVED", "CLOSED"] : ["", "NEW", "ASSIGNED", "IN_PROGRESS"]
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="kicker">Building operations</p>
          <h1 className="text-[26px] font-semibold tracking-tight">{view === "mine" ? "My tickets" : "Tickets"}</h1>
          <p className="mt-1 max-w-2xl text-[13px] text-muted">
            {view === "all" ? "Everything received in the last 30 days, newest first." : "Still open, longest waiting first. Acknowledgement, progress, resolution, and closure stay separate."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input className="control w-56" placeholder="Place, person, or reference" value={q} onChange={(event) => setQ(event.target.value)} aria-label="Search tickets" />
          {status || q ? <button type="button" className="h-8 rounded-md px-2 text-[13px] text-muted hover:bg-hover" onClick={() => { setStatus(""); setQ("") }}>Clear</button> : null}
        </div>
      </div>
      {boot.data?.user.roleKey === "STAFF" ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line px-3 py-3">
          <div>
            <p className="text-[13px] font-medium">Check in when you arrive</p>
            <p className="text-[12px] text-muted">Presence only. It does not show that cleaning was completed.</p>
            {checkins.data?.missing.length ? <p className="mt-1 text-[13px]">{checkins.data.missing.map((item) => `${item.locationName} · ${item.shiftName}`).join("; ")}</p> : null}
          </div>
          <Link href="/check-in" className="inline-flex h-8 items-center rounded-md bg-accent px-3 text-[13px] font-medium text-ink">Check in</Link>
        </div>
      ) : null}
      <div className="mb-3 flex flex-wrap gap-1 rounded-lg bg-surface-2 p-1" role="tablist" aria-label="Queue">
        {([["open", "Open"], ["mine", "Mine"], ["all", "All"]] as const).map(([value, label]) => (
          <button key={value} type="button" className={`h-8 rounded-md px-3 text-[13px] ${view === value ? "bg-accent font-medium text-ink" : "text-muted hover:bg-white"}`} onClick={() => choose(value)}>{label}</button>
        ))}
      </div>
      {view === "mine" ? null : (
        <div className="mb-3 flex flex-wrap gap-1" role="tablist" aria-label="Status">
          {statuses.map((item) => (
            <button key={item || "all"} type="button" className={`h-8 rounded-md px-3 text-[13px] ${status === item ? "border border-line bg-white font-medium text-ink" : "text-muted hover:bg-hover"}`} onClick={() => setStatus(item)}>{item ? labelOf(item) : "Any status"}</button>
          ))}
        </div>
      )}
      {!boot.data || loading ? <Loading /> : null}
      {error ? <ErrorNote message={error} /> : null}
      {view === "mine" && boot.data && !staffId ? <ErrorNote message="This login is not linked to a staff record, so Mine has nothing to show." /> : null}
      {data && !loading && !data.items.length ? <Empty title="No tickets" body={view === "all" ? "Nothing in the last 30 days matches this filter." : "Nothing open matches this filter."} /> : null}
      {data && !loading && data.items.length ? <DataTable columns={columns} data={data.items} rowHref={(row) => `/tickets/${row.id}`} /> : null}
      {data ? <p className="mt-2 text-xs text-muted">{data.total} {data.total === 1 ? "ticket" : "tickets"} in this view.</p> : null}
    </div>
  )
}
