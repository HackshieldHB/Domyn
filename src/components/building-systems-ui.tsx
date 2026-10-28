"use client"

import { api, useResource } from "@/lib/client"
import { Badge, Button, Empty, ErrorNote, Loading, Masthead, useToast } from "@/components/ui"
import { labelOf } from "@/lib/labels"

type Boot = {
  user: { permissions: string[] }
  buildings: Array<{ id: string; name: string }>
  locations: Array<{ id: string; name: string }>
}

const SYSTEMS = ["HVAC", "ELECTRICAL", "LIGHTING", "PLUMBING", "VERTICAL_TRANSPORT", "FIRE_INVENTORY", "ACCESS", "VIDEO", "OTHER"] as const

function Notice({ text }: { text: string }) {
  return <p className="mb-4 text-[13px] text-muted">{text}</p>
}

function useBoot() {
  return useResource<Boot>("/api/v1/bootstrap")
}

export function PlantPage() {
  const boot = useBoot()
  const data = useResource<{ notice: string; items: Array<{ id: string; code: string; name: string; system: string; condition: string; buildingName: string; locationName: string | null; areaNote: string | null }> }>("/api/v1/plant")
  const toast = useToast()
  const can = boot.data?.user.permissions.includes("plant.manage")
  return (
    <div>
      <Masthead kicker="Building systems" title="Plant and equipment" subtitle="Register of building equipment. Condition is what the team last recorded." />
      {data.data ? <Notice text={data.data.notice} /> : null}
      {data.loading ? <Loading /> : null}
      {data.error ? <ErrorNote message={data.error} /> : null}
      {can ? (
        <form className="mb-4 flex flex-wrap items-end gap-2 rounded-xl border border-line bg-white px-3 py-3" onSubmit={async (event) => {
          event.preventDefault()
          const form = new FormData(event.currentTarget)
          const locationId = String(form.get("locationId") || "")
          try {
            await api("/api/v1/plant", { method: "POST", body: JSON.stringify({ buildingId: form.get("buildingId"), locationId: locationId || null, code: form.get("code"), name: form.get("name"), system: form.get("system"), condition: form.get("condition"), areaNote: form.get("areaNote") || null }) })
            toast("Equipment saved.")
            event.currentTarget.reset()
            data.reload()
          } catch (reason) { toast(reason instanceof Error ? reason.message : "Could not save equipment.") }
        }}>
          <label className="field"><span>Building</span><select className="control" name="buildingId" required>{boot.data?.buildings.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="field"><span>Location</span><select className="control" name="locationId"><option value="">Plant room or whole floor</option>{boot.data?.locations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="field"><span>Code</span><input className="control w-28" name="code" required /></label>
          <label className="field"><span>Name</span><input className="control" name="name" required /></label>
          <label className="field"><span>System</span><select className="control" name="system">{SYSTEMS.map((item) => <option key={item} value={item}>{labelOf(item)}</option>)}</select></label>
          <label className="field"><span>Condition</span><select className="control" name="condition"><option value="IN_SERVICE">In service</option><option value="OUT_OF_SERVICE">Out of service</option><option value="FAULT">Fault</option></select></label>
          <label className="field"><span>Where</span><input className="control" name="areaNote" placeholder="Plant room, roof" /></label>
          <Button type="submit">Add equipment</Button>
        </form>
      ) : null}
      {data.data && !data.data.items.length ? <Empty title="No equipment yet" body="Add an air handler, panel, pump, or lift when the team has confirmed it. Nothing is invented here." /> : null}
      {data.data?.items.length ? (
        <div className="table-wrap"><table className="data"><thead><tr><th>Code</th><th>Name</th><th>System</th><th>Condition</th><th>Building</th><th>Place</th></tr></thead><tbody>
          {data.data.items.map((item) => <tr key={item.id}><td className="font-medium">{item.code}</td><td>{item.name}</td><td>{labelOf(item.system)}</td><td><Badge tone={item.condition === "FAULT" ? "danger" : item.condition === "OUT_OF_SERVICE" ? "warning" : "success"}>{labelOf(item.condition)}</Badge></td><td>{item.buildingName}</td><td>{item.locationName || item.areaNote || "—"}</td></tr>)}
        </tbody></table></div>
      ) : null}
    </div>
  )
}

export function AlarmsPage() {
  const boot = useBoot()
  const plant = useResource<{ items: Array<{ id: string; code: string; name: string; buildingId: string }> }>("/api/v1/plant")
  const data = useResource<{ notice: string; items: Array<{ id: string; buildingName: string; assetName: string | null; severity: string; message: string; source: string; raisedAt: string; acknowledgedAt: string | null; clearedAt: string | null }> }>("/api/v1/alarms")
  const toast = useToast()
  const can = boot.data?.user.permissions.includes("alarms.manage")
  async function act(id: string, action: "ack" | "clear") {
    try {
      await api(`/api/v1/alarms/${id}/${action}`, { method: "POST", body: "{}" })
      data.reload()
    } catch (reason) { toast(reason instanceof Error ? reason.message : "Could not update the alarm.") }
  }
  return (
    <div>
      <Masthead kicker="Building systems" title="Alarms" subtitle="An alarm stays open until someone acknowledges it and later clears it." />
      {data.data ? <Notice text={data.data.notice} /> : null}
      {data.loading ? <Loading /> : null}
      {data.error ? <ErrorNote message={data.error} /> : null}
      {can ? (
        <form className="mb-4 flex flex-wrap items-end gap-2 rounded-xl border border-line bg-white px-3 py-3" onSubmit={async (event) => {
          event.preventDefault()
          const form = new FormData(event.currentTarget)
          const assetId = String(form.get("assetId") || "")
          try {
            await api("/api/v1/alarms", { method: "POST", body: JSON.stringify({ buildingId: form.get("buildingId"), assetId: assetId || null, severity: form.get("severity"), message: form.get("message") }) })
            toast("Alarm recorded. It was entered by hand.")
            event.currentTarget.reset()
            data.reload()
          } catch (reason) { toast(reason instanceof Error ? reason.message : "Could not record the alarm.") }
        }}>
          <label className="field"><span>Building</span><select className="control" name="buildingId" required>{boot.data?.buildings.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="field"><span>Equipment</span><select className="control" name="assetId"><option value="">None</option>{plant.data?.items.map((item) => <option key={item.id} value={item.id}>{item.code} {item.name}</option>)}</select></label>
          <label className="field"><span>Severity</span><select className="control" name="severity"><option value="INFO">Info</option><option value="WARNING">Warning</option><option value="CRITICAL">Critical</option></select></label>
          <label className="field"><span>What happened</span><input className="control w-72" name="message" required /></label>
          <Button type="submit">Record alarm</Button>
        </form>
      ) : null}
      {data.data && !data.data.items.length ? <Empty title="No alarms" body="Alarms appear when someone records one. The system does not invent them." /> : null}
      {data.data?.items.length ? (
        <div className="table-wrap"><table className="data"><thead><tr><th>When</th><th>Building</th><th>Equipment</th><th>Severity</th><th>Message</th><th>Source</th><th></th></tr></thead><tbody>
          {data.data.items.map((item) => <tr key={item.id}><td>{new Date(item.raisedAt).toLocaleString("en-GB", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "short" })}</td><td>{item.buildingName}</td><td>{item.assetName || "—"}</td><td><Badge tone={item.severity === "CRITICAL" ? "danger" : item.severity === "WARNING" ? "warning" : "info"}>{labelOf(item.severity)}</Badge></td><td>{item.message}</td><td>{labelOf(item.source)}</td><td>{item.clearedAt ? <span className="text-muted">Cleared</span> : can ? <span className="flex gap-2">{item.acknowledgedAt ? null : <button type="button" className="font-medium underline" onClick={() => void act(item.id, "ack")}>Acknowledge</button>}<button type="button" className="font-medium underline" onClick={() => void act(item.id, "clear")}>Clear</button></span> : null}</td></tr>)}
        </tbody></table></div>
      ) : null}
    </div>
  )
}

export function MaintenancePage() {
  const boot = useBoot()
  const plant = useResource<{ items: Array<{ id: string; code: string; name: string }> }>("/api/v1/plant")
  const data = useResource<{ notice: string; plans: Array<{ id: string; title: string; everyDays: number; nextDue: string; asset: string; buildingName: string }>; tasks: Array<{ id: string; title: string; state: string; dueOn: string; asset: string }> }>("/api/v1/maintenance")
  const toast = useToast()
  const can = boot.data?.user.permissions.includes("maintenance.manage")
  return (
    <div>
      <Masthead kicker="Building systems" title="Maintenance" subtitle="Planned service and one-off tasks. Completing a planned task moves the next due date forward." />
      {data.data ? <Notice text={data.data.notice} /> : null}
      {data.loading ? <Loading /> : null}
      {data.error ? <ErrorNote message={data.error} /> : null}
      {can ? (
        <div className="mb-4 grid gap-3 lg:grid-cols-2">
          <form className="flex flex-wrap items-end gap-2 rounded-xl border border-line bg-white px-3 py-3" onSubmit={async (event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            try {
              await api("/api/v1/maintenance/plans", { method: "POST", body: JSON.stringify({ assetId: form.get("assetId"), title: form.get("title"), everyDays: Number(form.get("everyDays")), nextDue: form.get("nextDue") }) })
              toast("Plan saved.")
              data.reload()
            } catch (reason) { toast(reason instanceof Error ? reason.message : "Could not save the plan.") }
          }}>
            <label className="field"><span>Equipment</span><select className="control" name="assetId" required>{plant.data?.items.map((item) => <option key={item.id} value={item.id}>{item.code}</option>)}</select></label>
            <label className="field"><span>Plan</span><input className="control" name="title" required /></label>
            <label className="field"><span>Every days</span><input className="control w-24" name="everyDays" type="number" min={1} defaultValue={30} required /></label>
            <label className="field"><span>Next due</span><input className="control" name="nextDue" type="date" required /></label>
            <Button type="submit">Add plan</Button>
          </form>
          <form className="flex flex-wrap items-end gap-2 rounded-xl border border-line bg-white px-3 py-3" onSubmit={async (event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            try {
              await api("/api/v1/maintenance/tasks", { method: "POST", body: JSON.stringify({ assetId: form.get("assetId"), title: form.get("title"), dueOn: form.get("dueOn") }) })
              toast("Task saved.")
              data.reload()
            } catch (reason) { toast(reason instanceof Error ? reason.message : "Could not save the task.") }
          }}>
            <label className="field"><span>Equipment</span><select className="control" name="assetId" required>{plant.data?.items.map((item) => <option key={item.id} value={item.id}>{item.code}</option>)}</select></label>
            <label className="field"><span>Task</span><input className="control" name="title" required /></label>
            <label className="field"><span>Due</span><input className="control" name="dueOn" type="date" required /></label>
            <Button type="submit" variant="secondary">Add task</Button>
          </form>
        </div>
      ) : null}
      <h2 className="mb-2 text-sm font-semibold">Plans</h2>
      {data.data && !data.data.plans.length ? <p className="mb-4 text-sm text-muted">No service plan yet.</p> : null}
      {data.data?.plans.length ? <div className="table-wrap mb-4"><table className="data"><thead><tr><th>Plan</th><th>Equipment</th><th>Building</th><th>Every</th><th>Next due</th></tr></thead><tbody>{data.data.plans.map((item) => <tr key={item.id}><td>{item.title}</td><td>{item.asset}</td><td>{item.buildingName}</td><td>{item.everyDays} days</td><td>{item.nextDue}</td></tr>)}</tbody></table></div> : null}
      <h2 className="mb-2 text-sm font-semibold">Tasks</h2>
      {data.data?.tasks.length ? <div className="table-wrap"><table className="data"><thead><tr><th>Task</th><th>Equipment</th><th>Due</th><th>State</th><th></th></tr></thead><tbody>{data.data.tasks.map((item) => <tr key={item.id}><td>{item.title}</td><td>{item.asset}</td><td>{item.dueOn}</td><td><Badge tone={item.state === "DONE" ? "success" : "warning"}>{labelOf(item.state)}</Badge></td><td>{can && item.state === "DUE" ? <button type="button" className="font-medium underline" onClick={async () => { await api(`/api/v1/maintenance/${item.id}/complete`, { method: "POST", body: "{}" }); data.reload() }}>Complete</button> : null}</td></tr>)}</tbody></table></div> : <p className="text-sm text-muted">No tasks yet.</p>}
    </div>
  )
}

export function MetersPage() {
  const boot = useBoot()
  const data = useResource<{ notice: string; items: Array<{ id: string; code: string; name: string; kind: string; unit: string; buildingName: string; latest: { value: number; readAt: string } | null }> }>("/api/v1/meters")
  const toast = useToast()
  const can = boot.data?.user.permissions.includes("meters.manage")
  return (
    <div>
      <Masthead kicker="Building systems" title="Meters" subtitle="Energy and water readings typed in by the team. There is no automatic meter feed." />
      {data.data ? <Notice text={data.data.notice} /> : null}
      {data.loading ? <Loading /> : null}
      {data.error ? <ErrorNote message={data.error} /> : null}
      {can ? (
        <div className="mb-4 grid gap-3 lg:grid-cols-2">
          <form className="flex flex-wrap items-end gap-2 rounded-xl border border-line bg-white px-3 py-3" onSubmit={async (event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            try {
              await api("/api/v1/meters", { method: "POST", body: JSON.stringify({ buildingId: form.get("buildingId"), code: form.get("code"), name: form.get("name"), kind: form.get("kind"), unit: form.get("unit") }) })
              toast("Meter saved.")
              data.reload()
            } catch (reason) { toast(reason instanceof Error ? reason.message : "Could not save the meter.") }
          }}>
            <label className="field"><span>Building</span><select className="control" name="buildingId" required>{boot.data?.buildings.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            <label className="field"><span>Code</span><input className="control w-28" name="code" required /></label>
            <label className="field"><span>Name</span><input className="control" name="name" required /></label>
            <label className="field"><span>Kind</span><select className="control" name="kind"><option value="ENERGY">Energy</option><option value="WATER">Water</option></select></label>
            <label className="field"><span>Unit</span><input className="control w-24" name="unit" placeholder="kWh" required /></label>
            <Button type="submit">Add meter</Button>
          </form>
          <form className="flex flex-wrap items-end gap-2 rounded-xl border border-line bg-white px-3 py-3" onSubmit={async (event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            try {
              await api("/api/v1/meters/readings", { method: "POST", body: JSON.stringify({ meterId: form.get("meterId"), value: Number(form.get("value")), readAt: new Date(String(form.get("readAt"))).toISOString() }) })
              toast("Reading saved.")
              data.reload()
            } catch (reason) { toast(reason instanceof Error ? reason.message : "Could not save the reading.") }
          }}>
            <label className="field"><span>Meter</span><select className="control" name="meterId" required>{data.data?.items.map((item) => <option key={item.id} value={item.id}>{item.code}</option>)}</select></label>
            <label className="field"><span>Value</span><input className="control w-28" name="value" type="number" min={0} step="0.001" required /></label>
            <label className="field"><span>Read at</span><input className="control" name="readAt" type="datetime-local" required /></label>
            <Button type="submit" variant="secondary">Add reading</Button>
          </form>
        </div>
      ) : null}
      {data.data && !data.data.items.length ? <Empty title="No meters" body="Add a meter, then enter each reading from the dial or the bill." /> : null}
      {data.data?.items.length ? <div className="table-wrap"><table className="data"><thead><tr><th>Code</th><th>Name</th><th>Kind</th><th>Building</th><th>Latest</th></tr></thead><tbody>{data.data.items.map((item) => <tr key={item.id}><td className="font-medium">{item.code}</td><td>{item.name}</td><td>{labelOf(item.kind)}</td><td>{item.buildingName}</td><td>{item.latest ? `${item.latest.value} ${item.unit}` : "No reading"}</td></tr>)}</tbody></table></div> : null}
    </div>
  )
}

export function InspectionsPage() {
  const boot = useBoot()
  const data = useResource<{ notice: string; items: Array<{ id: string; locationName: string; buildingName: string; result: string; notes: string; inspectedAt: string; inspector: string | null }> }>("/api/v1/inspections")
  const toast = useToast()
  const can = boot.data?.user.permissions.includes("inspections.manage")
  return (
    <div>
      <Masthead kicker="Building systems" title="Inspections" subtitle="What a person checked on site. Separate from toilet satisfaction and from check-in." />
      {data.data ? <Notice text={data.data.notice} /> : null}
      {data.loading ? <Loading /> : null}
      {data.error ? <ErrorNote message={data.error} /> : null}
      {can ? (
        <form className="mb-4 flex flex-wrap items-end gap-2 rounded-xl border border-line bg-white px-3 py-3" onSubmit={async (event) => {
          event.preventDefault()
          const form = new FormData(event.currentTarget)
          try {
            await api("/api/v1/inspections", { method: "POST", body: JSON.stringify({ locationId: form.get("locationId"), result: form.get("result"), notes: form.get("notes"), inspectedAt: new Date(String(form.get("inspectedAt"))).toISOString() }) })
            toast("Inspection saved.")
            data.reload()
          } catch (reason) { toast(reason instanceof Error ? reason.message : "Could not save the inspection.") }
        }}>
          <label className="field"><span>Location</span><select className="control" name="locationId" required>{boot.data?.locations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="field"><span>Result</span><select className="control" name="result"><option value="PASS">Pass</option><option value="ATTENTION">Needs attention</option><option value="FAIL">Fail</option></select></label>
          <label className="field"><span>When</span><input className="control" name="inspectedAt" type="datetime-local" required /></label>
          <label className="field"><span>Notes</span><input className="control w-72" name="notes" required /></label>
          <Button type="submit">Record inspection</Button>
        </form>
      ) : null}
      {data.data && !data.data.items.length ? <Empty title="No inspections" body="Record a round after someone has walked the location." /> : null}
      {data.data?.items.length ? <div className="table-wrap"><table className="data"><thead><tr><th>When</th><th>Location</th><th>Result</th><th>Notes</th><th>By</th></tr></thead><tbody>{data.data.items.map((item) => <tr key={item.id}><td>{new Date(item.inspectedAt).toLocaleString("en-GB", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "short" })}</td><td>{item.buildingName} · {item.locationName}</td><td><Badge tone={item.result === "FAIL" ? "danger" : item.result === "ATTENTION" ? "warning" : "success"}>{labelOf(item.result)}</Badge></td><td>{item.notes}</td><td>{item.inspector || "—"}</td></tr>)}</tbody></table></div> : null}
    </div>
  )
}
