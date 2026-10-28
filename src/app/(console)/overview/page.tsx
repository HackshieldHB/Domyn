"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useState } from "react"
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { useResource } from "@/lib/client"
import { useDataLabel } from "@/components/shell"
import { Badge, Empty, ErrorNote, Loading } from "@/components/ui"
import { labelOf } from "@/lib/labels"

type Dashboard = {
  from: string
  to: string
  timeZone: string
  dataLabel: string
  definitions: Record<string, string>
  kpis: {
    feedback: number
    averageRating: number | null
    positive: number
    negative: number
    openComplaints: number
    overdue: number
    overdueIsLiveThreshold: boolean
    coverageLocations: number
    coveredLocations: number
    devicesOnline: number
    devicesOffline: number
  }
  ratings: Array<{ rating: string; count: number }>
  trend: Array<{ day: string; count: number; average: number }>
  reasons: Array<{ label: string; count: number }>
  byStatus: Array<{ status: string; count: number }>
  byLocation: Array<{ label: string; count: number }>
  rangeNote: string
  todayCoverageNote: string
}

type Boot = {
  user: { roleKey: string; permissions: string[]; staffId: string | null }
  shifts: Array<{ name: string; startMinute: number; endMinute: number }>
}

type Ticket = {
  id: string
  reference: string
  status: string
  locationName: string
  category: string
  assignedStaffName: string | null
  fallbackUserName: string | null
  sla: { primary: string; ageMinutes: number }
}

type Device = { id: string; name: string; status: string; locationName: string }
type Alarm = { id: string; severity: string; message: string; buildingName: string; assetName: string | null; clearedAt: string | null; raisedAt: string }
type Missing = { staffName: string; locationName: string; shiftName: string }

type Action = { id: string; href: string; title: string; detail: string; meta: string; tone: "danger" | "warning"; rank: number; age: number }

const INK = "#242424"
const MUTED = "#686868"
const GRID = "#EAEAEA"
const tooltipStyle = { border: "1px solid #EAEAEA", borderRadius: 10, fontSize: 12, color: INK }
const RATING_FILL: Record<string, string> = { "1": "#FF927D", "2": "#FFD8B8", "3": "#FFD02F", "4": "#D8F56A", "5": "#BDEFD8" }
const STATUS_BAR: Record<string, string> = { New: "#FF927D", Assigned: "#FFD8B8", "In progress": "#FFD02F", Resolved: "#D8F56A", Closed: "#BDEFD8" }

export default function OverviewPage() {
  const router = useRouter()
  const dataLabel = useDataLabel()
  const boot = useResource<Boot>("/api/v1/bootstrap")
  const role = boot.data?.user.roleKey
  const perms = boot.data?.user.permissions ?? []
  const can = (permission: string) => perms.includes(permission)
  const [preset, setPreset] = useState<"shift" | "today" | "14">("14")
  const [custom, setCustom] = useState<{ from: string; to: string } | null>(null)
  const timeZone = "Asia/Jakarta"
  const range = useMemo(() => {
    if (custom) return custom
    if (preset === "14") return null
    if (preset === "today") {
      const today = zonedDate(timeZone)
      return { from: today, to: today }
    }
    return shiftWindow(timeZone, boot.data?.shifts ?? [])
  }, [preset, custom, boot.data?.shifts, timeZone])
  const dashQuery = new URLSearchParams()
  if (range?.from) dashQuery.set("from", range.from)
  if (range?.to) dashQuery.set("to", range.to)
  const dash = useResource<Dashboard>(can("dashboard.view") ? `/api/v1/dashboard?${dashQuery.toString()}` : null)
  const tickets = useResource<{ items: Ticket[] }>(can("tickets.view") ? "/api/v1/tickets?open=1&pageSize=100" : null)
  const devices = useResource<Device[]>(can("devices.view") ? "/api/v1/devices" : null)
  const alarms = useResource<{ items: Alarm[] }>(can("alarms.view") ? "/api/v1/alarms" : null)
  const checkins = useResource<{ missing: Missing[] }>(can("checkin.view") ? "/api/v1/checkins?pageSize=1" : null)

  useEffect(() => {
    if (boot.data && !boot.data.user.permissions.includes("dashboard.view")) router.replace("/tickets?mine=1")
  }, [boot.data, router])

  if (boot.error) return <ErrorNote message={boot.error} />
  if (boot.loading || !boot.data || !can("dashboard.view")) return <Loading label="Opening today's work…" />

  const experience = role === "MANAGEMENT"
  const showTrends = role === "MANAGEMENT" || role === "ADMIN"
  const actions = buildActions(tickets.data?.items ?? [], devices.data ?? [], alarms.data?.items ?? [], checkins.data?.missing ?? [])
  const visible = actions.slice(0, 12)

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-ink">{experience ? "Satisfaction and coverage" : "What needs a person right now"}</h1>
          <p className="mt-1 max-w-xl text-[13px] leading-5 text-muted">
            {experience ? "Ratings and planned coverage for the selected dates. Open work is listed under the figures." : "Open work is live. The figures under it follow the dates you pick."}
          </p>
        </div>
      </div>

      {experience ? <Figures data={dash.data} error={dash.error} loading={dash.loading} dataLabel={dataLabel} experience /> : null}
      {experience && dash.data ? <DateControls timeZone={timeZone} preset={custom ? null : preset} onPreset={(next) => { setCustom(null); setPreset(next) }} onCustom={setCustom} shifts={boot.data.shifts} /> : null}

      <section className={experience ? "mt-6" : ""}>
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <h2 className="text-[15px] font-semibold">{experience ? "Still waiting" : "Do these first"}</h2>
          {can("tickets.view") ? <Link className="text-[13px] font-medium underline decoration-line underline-offset-2" href="/tickets">Worklist</Link> : null}
        </div>
        {tickets.loading || devices.loading || alarms.loading || checkins.loading ? <p className="text-sm text-muted">Loading the queue…</p> : null}
        {tickets.error ? <ErrorNote message={tickets.error} /> : null}
        {visible.length ? (
          <ol className="divide-y divide-line rounded-xl border border-line bg-white shadow-sm">
            {visible.map((item) => (
              <li key={item.id}>
                <Link href={item.href} className="flex items-start justify-between gap-4 px-3 py-3 hover:bg-hover">
                  <span>
                    <span className="flex items-center gap-2 text-[13px] font-medium">
                      <Badge tone={item.tone === "danger" ? "danger" : "warning"}>{item.meta}</Badge>
                      {item.title}
                    </span>
                    <span className="mt-1 block text-[13px] text-muted">{item.detail}</span>
                  </span>
                  {item.age ? <span className="shrink-0 text-[13px] tabular-nums text-muted">{minutes(item.age)}</span> : null}
                </Link>
              </li>
            ))}
          </ol>
        ) : <Empty title="Nothing is waiting on a person" body="Unassigned tickets, overdue work, unreachable tablets, missing check-ins, and critical alarms show up here." />}
        {actions.length > visible.length ? <p className="mt-2 text-[12px] text-muted">{actions.length - visible.length} more are on the worklist.</p> : null}
      </section>

      {experience ? null : <Figures data={dash.data} error={dash.error} loading={dash.loading} dataLabel={dataLabel} />}
      {experience || !dash.data ? null : <DateControls timeZone={timeZone} preset={custom ? null : preset} onPreset={(next) => { setCustom(null); setPreset(next) }} onCustom={setCustom} shifts={boot.data.shifts} />}

      {showTrends && dash.data ? <Trends data={dash.data} /> : null}
    </div>
  )
}

function Figures({ data, error, loading, dataLabel, experience = false }: { data: Dashboard | null; error: string | null; loading: boolean; dataLabel: string; experience?: boolean }) {
  if (loading && !data) return <div className="mt-4"><Loading label="Loading figures…" /></div>
  if (error) return <div className="mt-4"><ErrorNote message={error} /></div>
  if (!data) return null
  const rating = data.kpis.averageRating == null ? "—" : data.kpis.averageRating.toFixed(2)
  return (
    <div className={experience ? "" : "mt-6"}>
      <div className={`grid gap-3 ${experience ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2 lg:grid-cols-4"}`}>
        {experience ? <Figure href="/feedback" label="Average rating" value={rating} note={data.definitions.positive} tone="yellow" /> : null}
        {experience ? <Figure href="/feedback" label="Feedback" value={String(data.kpis.feedback)} note="Not a visitor count." tone="lime" /> : null}
        <Figure href="/tickets" label="Open" value={String(data.kpis.openComplaints)} note="Still with a person or waiting for one." tone="coral" />
        <Figure href="/sla" label="Overdue" value={String(data.kpis.overdue)} note={data.kpis.overdueIsLiveThreshold ? "Past the active provisional threshold." : "No active threshold. Zero is not proof that every ticket is on time."} tone="yellow" warn={data.kpis.overdue > 0} />
        {experience ? null : <Figure href="/devices" label="Not reachable" value={String(data.kpis.devicesOffline)} note="Offline, sync error, or inactive." tone="lilac" warn={data.kpis.devicesOffline > 0} />}
        <Figure href="/shifts" label="Coverage" value={`${data.kpis.coveredLocations}/${data.kpis.coverageLocations}`} note="Planned for today. Not proof of cleaning." tone="mint" />
      </div>
      <p className="mt-2 text-[12px] leading-5 text-muted">{dataLabel ? `${dataLabel}. ` : ""}{data.rangeNote} {data.definitions.visitors}</p>
    </div>
  )
}

function Figure({ href, label, value, note, tone, warn = false }: { href: string; label: string; value: string; note: string; tone: "yellow" | "coral" | "lilac" | "mint" | "lime"; warn?: boolean }) {
  const wash = warn ? "border-danger/20 bg-danger-soft" : { yellow: "border-[#f2c21a]/40 bg-accent-soft", coral: "border-coral/40 bg-coral-soft", lilac: "border-lilac/50 bg-lilac-soft", mint: "border-mint/60 bg-mint-soft", lime: "border-lime/70 bg-lime-soft" }[tone]
  return (
    <Link href={href} className={`rounded-xl border px-3 py-3 shadow-sm hover:brightness-[0.98] ${wash}`}>
      <p className="text-[12px] font-medium text-ink/70">{label}</p>
      <p className={`mt-1 text-[28px] font-semibold leading-none tabular-nums ${warn ? "text-danger" : "text-ink"}`}>{value}</p>
      <p className="mt-2 text-[12px] leading-4 text-muted">{note}</p>
    </Link>
  )
}

function DateControls({ timeZone, preset, onPreset, onCustom, shifts }: { timeZone: string; preset: "shift" | "today" | "14" | null; onPreset: (preset: "shift" | "today" | "14") => void; onCustom: (range: { from: string; to: string }) => void; shifts: Boot["shifts"] }) {
  const shift = shiftWindow(timeZone, shifts)
  return (
    <div className="mt-3 flex flex-wrap items-end gap-2">
      <div className="flex flex-wrap gap-1 rounded-lg bg-surface-2 p-1" role="group" aria-label="Date range">
        <Preset on={preset === "shift"} onClick={() => onPreset("shift")}>{`This shift${shift.name ? ` · ${shift.name}` : ""}`}</Preset>
        <Preset on={preset === "today"} onClick={() => onPreset("today")}>Today</Preset>
        <Preset on={preset === "14"} onClick={() => onPreset("14")}>14 days</Preset>
      </div>
      <form className="flex items-end gap-2" onSubmit={(event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        const from = String(form.get("from") || "")
        const to = String(form.get("to") || "")
        if (from && to) onCustom({ from, to })
      }}>
        <label className="field"><span>From</span><input className="control" type="date" name="from" required /></label>
        <label className="field"><span>To</span><input className="control" type="date" name="to" required /></label>
        <button type="submit" className="h-8 rounded-md px-3 text-[13px] font-medium hover:bg-hover">Apply</button>
      </form>
    </div>
  )
}

function Preset({ on, onClick, children }: { on: boolean; onClick: () => void; children: string }) {
  return <button type="button" className={`h-8 rounded-md px-3 text-[13px] ${on ? "bg-accent font-medium text-ink" : "text-muted hover:bg-white"}`} aria-pressed={on} onClick={onClick}>{children}</button>
}

function Trends({ data }: { data: Dashboard }) {
  return (
    <div className="mt-6 grid gap-4 lg:grid-cols-2">
      <section className="rounded-xl border border-line bg-white p-4">
        <h2 className="text-[15px] font-semibold">Feedback over time</h2>
        <p className="mb-2 text-[12px] text-muted">Submissions by server receipt day. Not a visitor count.</p>
        {data.trend.length ? <ResponsiveContainer width="100%" height={188}><AreaChart data={data.trend} margin={{ left: 0, right: 8, top: 8 }}><CartesianGrid stroke={GRID} vertical={false} /><XAxis dataKey="day" tick={{ fontSize: 11, fill: MUTED }} tickLine={false} axisLine={false} /><YAxis allowDecimals={false} tick={{ fontSize: 11, fill: MUTED }} width={28} tickLine={false} axisLine={false} /><Tooltip contentStyle={tooltipStyle} /><Area dataKey="count" name="Submissions" stroke="#E0A800" strokeWidth={2} fill="#FFD02F" fillOpacity={0.45} /></AreaChart></ResponsiveContainer> : <Empty title="No feedback in this range" body="Submissions appear after tablets sync." />}
      </section>
      <section className="rounded-xl border border-line bg-white p-4">
        <h2 className="text-[15px] font-semibold">Rating mix</h2>
        <p className="mb-2 text-[12px] text-muted">{data.reasons.length ? `Top reason: ${data.reasons[0].label} (${data.reasons[0].count}).` : "Distribution of submitted scores."}</p>
        {data.ratings.some((item) => item.count) ? <ResponsiveContainer width="100%" height={188}><BarChart data={data.ratings} margin={{ left: 0, right: 8, top: 8 }}><CartesianGrid stroke={GRID} vertical={false} /><XAxis dataKey="rating" tick={{ fontSize: 11, fill: MUTED }} tickLine={false} axisLine={false} /><YAxis allowDecimals={false} tick={{ fontSize: 11, fill: MUTED }} width={28} tickLine={false} axisLine={false} /><Tooltip contentStyle={tooltipStyle} /><Bar dataKey="count" name="Submissions" radius={[6, 6, 0, 0]}>{data.ratings.map((item) => <Cell key={item.rating} fill={RATING_FILL[item.rating] ?? "#FFD02F"} />)}</Bar></BarChart></ResponsiveContainer> : <Empty title="No ratings" body="No submissions match the current filters." />}
      </section>
      <section className="rounded-xl border border-line bg-white p-4">
        <h2 className="text-[15px] font-semibold">By status</h2>
        <Bars items={[...data.byStatus].sort((a, b) => rank(a.status) - rank(b.status)).map((item) => ({ label: labelOf(item.status), count: item.count, color: STATUS_BAR[labelOf(item.status)] }))} empty="No complaints in this range." />
      </section>
      <section className="rounded-xl border border-line bg-white p-4">
        <h2 className="text-[15px] font-semibold">By location</h2>
        <Bars items={data.byLocation.slice(0, 6).map((item) => ({ label: item.label, count: item.count, color: "#C9B8FF" }))} empty="No locations in this range." />
      </section>
    </div>
  )
}

function Bars({ items, empty }: { items: Array<{ label: string; count: number; color?: string }>; empty: string }) {
  const max = Math.max(...items.map((item) => item.count), 1)
  if (!items.length) return <p className="mt-2 text-sm text-muted">{empty}</p>
  return (
    <ul className="mt-3 space-y-2.5">
      {items.map((item) => (
        <li key={item.label}>
          <div className="mb-1 flex items-center justify-between gap-3 text-[12px]"><span className="truncate">{item.label}</span><span className="tabular-nums font-medium">{item.count}</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-white"><div className="h-full rounded-full" style={{ width: `${(item.count / max) * 100}%`, background: item.color ?? "#FFD02F" }} /></div>
        </li>
      ))}
    </ul>
  )
}

function buildActions(tickets: Ticket[], devices: Device[], alarms: Alarm[], missing: Missing[]) {
  const actions: Action[] = []
  for (const ticket of tickets) {
    const overdue = ticket.sla.primary === "OVERDUE"
    const unassigned = !ticket.assignedStaffName && !ticket.fallbackUserName
    if (!overdue && !unassigned) continue
    actions.push({
      id: ticket.id,
      href: `/tickets/${ticket.id}`,
      title: `${ticket.reference} · ${ticket.locationName}`,
      detail: `${labelOf(ticket.category)} restroom · ${ticket.assignedStaffName || ticket.fallbackUserName || "Unassigned"}`,
      meta: overdue ? "Overdue" : "Unassigned",
      tone: overdue ? "danger" : "warning",
      rank: overdue ? 1 : 2,
      age: ticket.sla.ageMinutes,
    })
  }
  for (const device of devices) {
    if (device.status !== "OFFLINE" && device.status !== "ERROR") continue
    actions.push({
      id: device.id,
      href: "/devices",
      title: device.name,
      detail: device.locationName,
      meta: labelOf(device.status),
      tone: "warning",
      rank: 3,
      age: 0,
    })
  }
  for (const alarm of alarms) {
    if (alarm.clearedAt || alarm.severity !== "CRITICAL") continue
    const age = Math.max(0, (Date.now() - new Date(alarm.raisedAt).getTime()) / 60000)
    actions.push({
      id: alarm.id,
      href: "/alarms",
      title: alarm.message,
      detail: [alarm.buildingName, alarm.assetName].filter(Boolean).join(" · "),
      meta: "Critical",
      tone: "danger",
      rank: 0,
      age,
    })
  }
  missing.forEach((item, index) => {
    actions.push({
      id: `missing-${index}-${item.staffName}`,
      href: "/check-in",
      title: item.staffName,
      detail: `${item.locationName} · ${item.shiftName}`,
      meta: "Not checked in",
      tone: "warning",
      rank: 4,
      age: 0,
    })
  })
  return actions.sort((a, b) => a.rank - b.rank || b.age - a.age)
}

function minutes(value: number) {
  const rounded = Math.round(value)
  if (rounded >= 1440) return `${Math.round(rounded / 1440)}d`
  if (rounded >= 120) return `${Math.round(rounded / 60)}h`
  return `${rounded}m`
}

function rank(status: string) {
  return ({ NEW: 0, ASSIGNED: 1, IN_PROGRESS: 2, RESOLVED: 3, CLOSED: 4 } as Record<string, number>)[status] ?? 5
}

function zonedDate(timeZone: string, offsetDays = 0) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date())
  if (!offsetDays) return parts
  const [year, month, day] = parts.split("-").map(Number)
  return new Date(Date.UTC(year, month - 1, day + offsetDays)).toISOString().slice(0, 10)
}

function shiftWindow(timeZone: string, shifts: Boot["shifts"]) {
  const formatted = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date())
  const hour = Number(formatted.find((part) => part.type === "hour")?.value ?? 0)
  const minute = Number(formatted.find((part) => part.type === "minute")?.value ?? 0)
  const now = (hour === 24 ? 0 : hour) * 60 + minute
  const shift = shifts.find((item) => item.startMinute <= item.endMinute ? now >= item.startMinute && now < item.endMinute : now >= item.startMinute || now < item.endMinute)
  const today = zonedDate(timeZone)
  if (!shift) return { from: today, to: today, name: "" }
  const from = shift.endMinute <= shift.startMinute && now < shift.endMinute ? zonedDate(timeZone, -1) : today
  return { from, to: today, name: shift.name }
}
