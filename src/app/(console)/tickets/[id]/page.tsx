"use client"

import { useState } from "react"
import { useParams } from "next/navigation"
import { api, useResource } from "@/lib/client"
import { Badge, Button, ErrorNote, Loading, NamePicker, statusTone, useToast } from "@/components/ui"
import { labelOf } from "@/lib/labels"

type Ticket = {
  id: string
  reference: string
  status: string
  priority: string
  rating: number
  category: string
  locationName: string
  buildingName: string
  floorName: string
  assignedStaffName: string | null
  fallbackUserName: string | null
  fallbackReason: string | null
  assignmentSource: string | null
  reasons: Array<{ label: string }>
  eventAt: string
  receivedAt: string
  acknowledgedAt: string | null
  firstProgressAt: string | null
  resolvedAt: string | null
  closedAt: string | null
  sla: { primary: string; responseMinutes: number | null; resolutionMinutes: number | null; ageMinutes: number; states: string[] }
  comments: Array<{ id: string; body: string; author: string; createdAt: string }>
  events: Array<{ id: string; type: string; message: string; createdAt: string }>
  submissions: Array<{ id: string; rating: number; category: string; eventAt: string; receivedAt: string; reasons: string[]; otherText: string | null; deviceCode: string }>
  group: { tickets: Array<{ id: string; reference: string; status: string }> } | null
}

type Boot = { user: { permissions: string[] }; staff: Array<{ id: string; name: string; employeeCode: string }> }

export default function TicketDetailPage() {
  const params = useParams<{ id: string }>()
  const toast = useToast()
  const boot = useResource<Boot>("/api/v1/bootstrap")
  const { data, error, loading, reload } = useResource<Ticket>(params.id ? `/api/v1/tickets/${params.id}` : null)
  const [note, setNote] = useState("")
  const [staffId, setStaffId] = useState("")
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  const can = (permission: string) => Boolean(boot.data?.user.permissions.includes(permission))

  async function run(path: string, body: unknown) {
    setBusy(true)
    try {
      await api(path, { method: "POST", body: JSON.stringify(body) })
      setNote("")
      setStaffId("")
      setReason("")
      toast("Ticket updated.")
      reload()
    } catch (caught) {
      toast(caught instanceof Error ? caught.message : "Update failed.")
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <Loading />
  if (error) return <ErrorNote message={error} />
  if (!data) return null
  const steps = ["NEW", "ASSIGNED", "IN_PROGRESS", "RESOLVED", "CLOSED"]
  const timeline = [
    ...data.events.map((event) => ({ id: event.id, at: event.createdAt, title: event.message, meta: labelOf(event.type) })),
    ...data.comments.map((comment) => ({ id: comment.id, at: comment.createdAt, title: comment.body, meta: comment.author })),
  ].sort((a, b) => a.at.localeCompare(b.at))
  const person = data.assignedStaffName || data.fallbackUserName || "Unassigned"
  const verb = nextVerb(data.status, can)
  return (
    <div className="max-w-3xl">
      <p className="kicker">{data.buildingName} · {data.floorName}</p>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-mono text-[22px] font-semibold tracking-tight">{data.reference}</h1>
            <Badge tone={statusTone(data.status)}>{labelOf(data.status)}</Badge>
            <Badge tone={data.priority === "HIGH" || data.priority === "URGENT" ? "danger" : "neutral"}>{labelOf(data.priority)}</Badge>
          </div>
          <p className="mt-3 text-lg font-medium">{data.locationName}</p>
          <p className="text-[13px] text-muted">{labelOf(data.category)} restroom · rating {data.rating}/5 · {person}</p>
          <p className="mt-1 text-[13px]">{data.reasons.map((item) => item.label).join(" · ") || "No reason recorded"}</p>
        </div>
        <div className="w-full max-w-xs">
          {verb ? (
            <>
              <Button disabled={busy} onClick={() => run(`/api/v1/tickets/${data.id}/${verb.path}`, verb.body(note))}>{verb.label}</Button>
              <label className="field mt-2"><span>Note</span><textarea className="control" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Optional" /></label>
            </>
          ) : <p className="text-[13px] text-muted">{data.status === "NEW" && can("tickets.assign") ? "Choose a person below." : data.status === "NEW" ? "A supervisor needs to give this to someone." : "No further step from this login."}</p>}
          {data.status === "IN_PROGRESS" && can("tickets.update") ? <div className="mt-2"><Button variant="secondary" disabled={busy} onClick={() => run(`/api/v1/tickets/${data.id}/comments`, { body: note || "Progress updated." })}>Add progress</Button></div> : null}
        </div>
      </div>
      <ol className="mt-4 flex flex-wrap gap-1 text-[12px]" aria-label="Steps">
        {steps.map((step, index) => (
          <li key={step} className="flex items-center gap-1">
            {index > 0 ? <span className="text-faint" aria-hidden>→</span> : null}
            <span className={step === data.status ? "font-semibold text-ink" : "text-muted"}>{labelOf(step)}</span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-[13px]">
        <Badge tone={statusTone(data.sla.primary)}>{labelOf(data.sla.primary)}</Badge>
        <span className="ml-2 text-muted"> · {Math.round(data.sla.ageMinutes)} min old. Response {data.sla.responseMinutes == null ? "—" : `${Math.round(data.sla.responseMinutes)} min`}. Resolution {data.sla.resolutionMinutes == null ? "—" : `${Math.round(data.sla.resolutionMinutes)} min`}. This clock is provisional.</span>
      </p>
      {data.fallbackReason ? <p className="mt-2 text-[13px] text-warning">{data.fallbackReason}</p> : null}
      {data.assignmentSource ? <p className="mt-1 text-[12px] text-muted">Assignment came from {labelOf(data.assignmentSource)}.</p> : null}
      {can("tickets.assign") && data.status !== "CLOSED" ? (
        <form className="mt-4 flex flex-wrap items-end gap-2 rounded-xl border border-line px-3 py-3" onSubmit={(event) => { event.preventDefault(); void run(`/api/v1/tickets/${data.id}/assign`, { staffId, reason }) }}>
          <NamePicker label="Give this to" value={staffId} onChange={setStaffId} options={(boot.data?.staff ?? []).map((person) => ({ value: person.id, label: person.name, hint: person.employeeCode }))} required />
          <label className="field min-w-48 flex-1"><span>Why</span><input className="control" value={reason} onChange={(event) => setReason(event.target.value)} required /></label>
          <Button type="submit" variant="secondary" disabled={busy || !staffId || !reason}>Reassign</Button>
        </form>
      ) : null}
      <h2 className="mb-2 mt-6 text-[15px] font-semibold">What was submitted</h2>
      {data.submissions.map((submission) => (
        <p key={submission.id} className="border-t border-line py-2 text-[13px]">Rating {submission.rating} · {submission.reasons.join(", ") || "No reason"} · {submission.deviceCode}{submission.otherText ? ` · ${submission.otherText}` : ""}</p>
      ))}
      {data.group ? <p className="text-xs text-muted">Grouped with {data.group.tickets.map((ticket) => ticket.reference).join(", ")}. Original submissions remain.</p> : null}
      <h2 className="mb-2 mt-6 text-[15px] font-semibold">Timeline</h2>
      <ol className="border-l border-line pl-4">
        {timeline.map((item) => (
          <li key={item.id} className="relative mb-3">
            <span className="absolute -left-[19px] top-1.5 h-1.5 w-1.5 rounded-full bg-ink" aria-hidden />
            <p className="text-[11px] text-muted">{new Date(item.at).toLocaleString()} · {item.meta}</p>
            <p className="text-[13px]">{item.title}</p>
          </li>
        ))}
      </ol>
      <dl className="mt-4 grid grid-cols-2 gap-2 text-[13px] md:grid-cols-3">
        <Stamp label="Event" value={data.eventAt} />
        <Stamp label="Received" value={data.receivedAt} />
        <Stamp label="Acknowledged" value={data.acknowledgedAt} />
        <Stamp label="First progress" value={data.firstProgressAt} />
        <Stamp label="Resolved" value={data.resolvedAt} />
        <Stamp label="Closed" value={data.closedAt} />
      </dl>
    </div>
  )
}

function nextVerb(status: string, can: (permission: string) => boolean) {
  if (status === "ASSIGNED" && can("tickets.update")) return { label: "Acknowledge", path: "transition", body: (note: string) => ({ to: "IN_PROGRESS", note }) }
  if (status === "IN_PROGRESS" && can("tickets.update")) return { label: "Resolve", path: "transition", body: (note: string) => ({ to: "RESOLVED", note }) }
  if (status === "RESOLVED" && can("tickets.close")) return { label: "Close", path: "transition", body: (note: string) => ({ to: "CLOSED", note }) }
  return null
}

function Stamp({ label, value }: { label: string; value: string | null }) {
  return <div><dt className="text-[11px] uppercase tracking-wide text-muted">{label}</dt><dd className="mt-0.5">{value ? new Date(value).toLocaleString() : "—"}</dd></div>
}
