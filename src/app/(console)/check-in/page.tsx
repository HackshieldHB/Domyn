"use client"

import { useState } from "react"
import { api, useResource } from "@/lib/client"
import { Badge, Button, ErrorNote, Loading, Masthead, NamePicker, useToast } from "@/components/ui"
import { labelOf } from "@/lib/labels"

type CheckIns = {
  meaning: string
  items: Array<{ id: string; staffName: string; employeeCode: string; locationName: string; method: string; checkedInAt: string; matchesAssignment: boolean }>
  missing: Array<{ staffName: string; locationName: string; shiftName: string; date: string }>
}

type Boot = {
  user: { roleKey: string; staffId: string | null; permissions: string[] }
  staff: Array<{ id: string; name: string; employeeCode: string }>
  locations: Array<{ id: string; name: string; code: string }>
}

export default function CheckInPage() {
  const boot = useResource<Boot>("/api/v1/bootstrap")
  const { data, error, loading, reload } = useResource<CheckIns>("/api/v1/checkins")
  const toast = useToast()
  const [form, setForm] = useState({ staffId: "", locationId: "", method: "TABLET", notes: "" })
  const me = boot.data?.user
  const isStaff = me?.roleKey === "STAFF"
  const canCreate = Boolean(me?.permissions.includes("checkin.create"))
  return (
    <div>
      <Masthead kicker="Presence only" title="Check in" subtitle={data?.meaning || "This records presence. It does not show that cleaning was completed."} />
      {canCreate ? (
        <form className="mb-5 flex flex-wrap items-end gap-2 rounded-xl border border-line bg-white px-3 py-3" onSubmit={async (event) => {
          event.preventDefault()
          try {
            const result = await api<{ matchesAssignment: boolean }>("/api/v1/checkins", { method: "POST", body: JSON.stringify({ locationId: form.locationId, method: form.method, notes: form.notes || null, staffId: isStaff ? null : form.staffId }) })
            toast(result.matchesAssignment ? "Checked in. The place matches the plan for today." : "Checked in. The place is not the planned one.")
            setForm({ staffId: "", locationId: "", method: form.method, notes: "" })
            reload()
          } catch (reason) { toast(reason instanceof Error ? reason.message : "Check-in failed.") }
        }}>
          {isStaff ? null : <NamePicker label="Person" value={form.staffId} onChange={(staffId) => setForm({ ...form, staffId })} options={(boot.data?.staff ?? []).map((person) => ({ value: person.id, label: person.name, hint: person.employeeCode }))} required />}
          <NamePicker label="Place" value={form.locationId} onChange={(locationId) => setForm({ ...form, locationId })} options={(boot.data?.locations ?? []).map((place) => ({ value: place.id, label: place.name, hint: place.code }))} required />
          <label className="field"><span>How</span><select className="control" value={form.method} onChange={(event) => setForm({ ...form, method: event.target.value })}>{["TABLET", "MOBILE", "MANUAL"].map((method) => <option key={method} value={method}>{labelOf(method)}</option>)}</select></label>
          <label className="field"><span>Notes</span><input className="control min-w-40" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></label>
          <Button type="submit" disabled={isStaff ? !me?.staffId : false}>{isStaff && !me?.staffId ? "No staff record" : "Check in"}</Button>
        </form>
      ) : null}
      {isStaff && me && !me.staffId ? <div className="mb-4"><ErrorNote message="This login is not linked to a staff record, so it cannot check in." /></div> : null}
      {loading ? <Loading /> : null}
      {error ? <ErrorNote message={error} /> : null}
      {data ? (
        <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
          <div className="table-wrap"><table className="data"><thead><tr><th>Person</th><th>Place</th><th>How</th><th>Time</th><th>Plan</th></tr></thead><tbody>
            {data.items.map((item) => <tr key={item.id}><td>{item.staffName}<div className="text-xs text-muted">{item.employeeCode}</div></td><td>{item.locationName}</td><td>{labelOf(item.method)}</td><td>{new Date(item.checkedInAt).toLocaleString()}</td><td><Badge tone={item.matchesAssignment ? "success" : "warning"}>{item.matchesAssignment ? "Expected place" : "Different place"}</Badge></td></tr>)}
          </tbody></table></div>
          <section className="rounded-xl border border-line bg-white p-3">
            <h2 className="text-[15px] font-semibold">Not checked in</h2>
            <p className="mb-2 text-[12px] text-muted">Planned for today, with no check-in yet.</p>
            <ul className="divide-y divide-line text-[13px]">{data.missing.length ? data.missing.map((item) => <li key={`${item.staffName}-${item.locationName}`} className="py-2">{item.staffName}<span className="block text-[11px] text-muted">{item.locationName} · {item.shiftName}</span></li>) : <li className="py-2 text-muted">Everyone on the plan for today has checked in.</li>}</ul>
          </section>
        </div>
      ) : null}
    </div>
  )
}
