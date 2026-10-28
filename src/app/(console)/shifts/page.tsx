"use client"

import { useMemo, useState } from "react"
import { api, useResource } from "@/lib/client"
import { Button, ErrorNote, Loading, Masthead, NamePicker, useToast } from "@/components/ui"
import { labelOf } from "@/lib/labels"

type Boot = {
  user: { permissions: string[] }
  staff: Array<{ id: string; name: string; employeeCode: string }>
  locations: Array<{ id: string; name: string; code: string }>
}

type Schedule = {
  from: string
  to: string
  assignments: Array<{ id: string; date: string; staffName: string; locationName: string; shiftName: string }>
  gaps: Array<{ date: string; locationName: string; shiftName: string }>
  gapCount: number
  absences: Array<{ id: string; staffName: string; type: string; startAt: string; endAt: string }>
  replacements: Array<{ id: string; originalStaffName: string; replacementStaffName: string; locationName: string; reason: string; effectiveFrom: string; effectiveTo: string }>
  shifts: Array<{ id: string; name: string }>
}

function isoDate(offset: number) {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  return date.toISOString().slice(0, 10)
}

export default function ShiftsPage() {
  const [from, setFrom] = useState(isoDate(-1))
  const [to, setTo] = useState(isoDate(6))
  const [tab, setTab] = useState<"schedule" | "absence">("schedule")
  const { data, error, loading, reload } = useResource<Schedule>(`/api/v1/schedule?from=${from}&to=${to}`)
  const boot = useResource<Boot>("/api/v1/bootstrap")
  const toast = useToast()
  const canManage = Boolean(boot.data?.user.permissions.includes("shifts.manage"))
  const people = (boot.data?.staff ?? []).map((person) => ({ value: person.id, label: person.name, hint: person.employeeCode }))
  const places = (boot.data?.locations ?? []).map((place) => ({ value: place.id, label: place.name, hint: place.code }))
  const shiftOptions = (data?.shifts ?? []).map((shift) => ({ value: shift.id, label: shift.name }))
  const days = useMemo(() => [...new Set(data?.assignments.map((item) => item.date) ?? [])], [data])
  return (
    <div>
      <Masthead kicker="Coverage" title="Shifts" subtitle="A replacement does not erase the planned row." actions={<div className="flex gap-2 rounded-[10px] border border-line bg-surface px-3 py-2"><label className="field"><span>From</span><input className="control" type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label><label className="field"><span>To</span><input className="control" type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label></div>} />
      <div className="mb-3 inline-flex gap-1 rounded-lg bg-surface-2 p-1">
        <button type="button" className={`h-8 rounded-md px-3 text-[13px] ${tab === "schedule" ? "bg-accent font-medium" : "text-muted"}`} onClick={() => setTab("schedule")}>Schedule</button>
        <button type="button" className={`h-8 rounded-md px-3 text-[13px] ${tab === "absence" ? "bg-accent font-medium" : "text-muted"}`} onClick={() => setTab("absence")}>Absence and replacement</button>
      </div>
      {loading ? <Loading /> : null}
      {error ? <ErrorNote message={error} /> : null}
      {data && tab === "schedule" ? (
        <div className="space-y-4">
          {canManage ? <PlanForm people={people} places={places} shifts={shiftOptions} onSaved={() => { toast("Assignment saved. Other assignments for this person were left unchanged."); reload() }} onError={(message) => toast(message)} /> : null}
          {canManage ? <form className="border-b border-line py-3" onSubmit={async (event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            try {
              const result = await api<{ successCount: number; errorCount: number; errors: Array<{ row: number; message: string }> }>("/api/v1/assignments/import", { method: "POST", body: form })
              toast(`Imported ${result.successCount}. ${result.errorCount} row errors.`)
              reload()
            } catch (reason) { toast(reason instanceof Error ? reason.message : "Import failed.") }
          }}>
            <p className="text-sm font-medium">Excel or CSV import</p>
            <p className="text-xs text-muted">Columns: employeeCode, locationCode, shiftCode, workDate, notes.</p>
            <input className="mt-2 text-sm" type="file" name="file" accept=".xlsx,.csv" required />
            <div className="mt-2"><Button type="submit" variant="secondary">Import</Button></div>
          </form> : null}
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_260px]">
            <div className="table-wrap"><table className="data"><thead><tr><th>Date</th><th>Shift</th><th>Location</th><th>Staff</th></tr></thead><tbody>
              {data.assignments.map((item) => <tr key={item.id}><td>{item.date}</td><td>{item.shiftName}</td><td>{item.locationName}</td><td>{item.staffName}</td></tr>)}
            </tbody></table></div>
            <aside>
              <h2 className="text-sm font-semibold">Gaps</h2>
              <p className="mb-2 text-[12px] text-muted">{data.gapCount} in this range. {days.length} days have a planned assignment.</p>
              <ul className="divide-y divide-line rounded-[10px] border border-line bg-surface px-3 text-[13px]">{data.gaps.slice(0, 12).map((gap) => <li key={`${gap.date}-${gap.locationName}-${gap.shiftName}`} className="py-2">{gap.date}<span className="block text-[11px] text-muted">{gap.locationName} · {gap.shiftName}</span></li>)}</ul>
            </aside>
          </div>
        </div>
      ) : null}
      {data && tab === "absence" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {canManage ? <AbsenceForm people={people} onSaved={() => { toast("Absence recorded."); reload() }} onError={(message) => toast(message)} /> : null}
          {canManage ? <ReplacementForm people={people} places={places} onSaved={() => { toast("Replacement saved. The planned schedule was not overwritten."); reload() }} onError={(message) => toast(message)} /> : null}
          <div className="lg:col-span-2">
            <h2 className="mb-2 text-sm font-semibold">Current replacements</h2>
            {data.replacements.map((item) => <p key={item.id} className="text-sm">{item.replacementStaffName} covers {item.originalStaffName} at {item.locationName}. {item.reason}</p>)}
            <h2 className="mb-2 mt-4 text-sm font-semibold">Absences</h2>
            {data.absences.map((item) => <p key={item.id} className="text-sm">{item.staffName} · {labelOf(item.type)} · {new Date(item.startAt).toLocaleString()} to {new Date(item.endAt).toLocaleString()}</p>)}
          </div>
        </div>
      ) : null}
    </div>
  )
}

type Option = { value: string; label: string; hint?: string }

function PlanForm({ people, places, shifts, onSaved, onError }: { people: Option[]; places: Option[]; shifts: Option[]; onSaved: () => void; onError: (message: string) => void }) {
  const [staffId, setStaffId] = useState("")
  const [locationId, setLocationId] = useState("")
  const [shiftId, setShiftId] = useState("")
  const [workDate, setWorkDate] = useState("")
  return (
    <form className="grid gap-2 rounded-xl border border-line bg-white px-3 py-3 md:grid-cols-5" onSubmit={async (event) => {
      event.preventDefault()
      try {
        await api("/api/v1/assignments", { method: "POST", body: JSON.stringify({ staffId, locationId, shiftId, workDate }) })
        setStaffId(""); setLocationId(""); setShiftId(""); setWorkDate("")
        onSaved()
      } catch (reason) { onError(reason instanceof Error ? reason.message : "Could not save the assignment.") }
    }}>
      <NamePicker label="Person" value={staffId} onChange={setStaffId} options={people} required />
      <NamePicker label="Place" value={locationId} onChange={setLocationId} options={places} required />
      <NamePicker label="Shift" value={shiftId} onChange={setShiftId} options={shifts} required />
      <label className="field"><span>Date</span><input className="control" type="date" value={workDate} onChange={(event) => setWorkDate(event.target.value)} required /></label>
      <Button type="submit">Add planned shift</Button>
    </form>
  )
}

function AbsenceForm({ people, onSaved, onError }: { people: Option[]; onSaved: () => void; onError: (message: string) => void }) {
  const [staffId, setStaffId] = useState("")
  const [type, setType] = useState("SICK")
  const [startAt, setStartAt] = useState("")
  const [endAt, setEndAt] = useState("")
  const [notes, setNotes] = useState("")
  return (
    <form className="space-y-2 rounded-xl border border-line bg-white p-3" onSubmit={async (event) => {
      event.preventDefault()
      try {
        await api("/api/v1/absences", { method: "POST", body: JSON.stringify({ staffId, type, startAt, endAt, notes: notes || null }) })
        setStaffId(""); setNotes("")
        onSaved()
      } catch (reason) { onError(reason instanceof Error ? reason.message : "Could not record the absence.") }
    }}>
      <h2 className="text-sm font-semibold">Record absence</h2>
      <NamePicker label="Person" value={staffId} onChange={setStaffId} options={people} required />
      <label className="field"><span>Type</span><select className="control" value={type} onChange={(event) => setType(event.target.value)}>{["SICK", "PERMISSION", "ABSENCE", "OTHER"].map((item) => <option key={item} value={item}>{labelOf(item)}</option>)}</select></label>
      <label className="field"><span>From</span><input className="control" type="datetime-local" value={startAt} onChange={(event) => setStartAt(event.target.value)} required /></label>
      <label className="field"><span>To</span><input className="control" type="datetime-local" value={endAt} onChange={(event) => setEndAt(event.target.value)} required /></label>
      <label className="field"><span>Notes</span><input className="control" value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
      <Button type="submit">Save absence</Button>
    </form>
  )
}

function ReplacementForm({ people, places, onSaved, onError }: { people: Option[]; places: Option[]; onSaved: () => void; onError: (message: string) => void }) {
  const [originalStaffId, setOriginalStaffId] = useState("")
  const [replacementStaffId, setReplacementStaffId] = useState("")
  const [locationId, setLocationId] = useState("")
  const [reason, setReason] = useState("")
  const [effectiveFrom, setEffectiveFrom] = useState("")
  const [effectiveTo, setEffectiveTo] = useState("")
  return (
    <form className="space-y-2 rounded-xl border border-line bg-white p-3" onSubmit={async (event) => {
      event.preventDefault()
      try {
        await api("/api/v1/replacements", { method: "POST", body: JSON.stringify({ originalStaffId, replacementStaffId, locationId, reason, effectiveFrom, effectiveTo }) })
        setOriginalStaffId(""); setReplacementStaffId(""); setLocationId(""); setReason("")
        onSaved()
      } catch (reasonCaught) { onError(reasonCaught instanceof Error ? reasonCaught.message : "Could not save the replacement.") }
    }}>
      <h2 className="text-sm font-semibold">Appoint replacement</h2>
      <NamePicker label="Person who is away" value={originalStaffId} onChange={setOriginalStaffId} options={people} required />
      <NamePicker label="Person covering" value={replacementStaffId} onChange={setReplacementStaffId} options={people} required />
      <NamePicker label="Place" value={locationId} onChange={setLocationId} options={places} required />
      <label className="field"><span>Why</span><input className="control" value={reason} onChange={(event) => setReason(event.target.value)} required /></label>
      <label className="field"><span>From</span><input className="control" type="datetime-local" value={effectiveFrom} onChange={(event) => setEffectiveFrom(event.target.value)} required /></label>
      <label className="field"><span>To</span><input className="control" type="datetime-local" value={effectiveTo} onChange={(event) => setEffectiveTo(event.target.value)} required /></label>
      <Button type="submit">Save replacement</Button>
    </form>
  )
}
