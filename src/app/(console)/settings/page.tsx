"use client"

import { api, useResource } from "@/lib/client"
import { Button, ErrorNote, Loading, Masthead, useToast } from "@/components/ui"

type Setting = { key: string; label: string; description: string; provisional: boolean; value: unknown }
type ReasonRow = { id: string; code: string; label: string; active: boolean; sortOrder: number; allowFreeText: boolean; freeTextRequired: boolean }

export default function SettingsPage() {
  const { data, error, loading, reload } = useResource<Setting[]>("/api/v1/settings")
  const toast = useToast()
  return (
    <div>
      <Masthead kicker="Configuration" title="Settings" subtitle="Provisional values stay marked until a decision approves them." />
      {loading ? <Loading /> : null}
      {error ? <ErrorNote message={error} /> : null}
      <div className="space-y-3">
        {data?.map((setting) => (
          <form key={setting.key} className="grid gap-3 rounded-[10px] border border-line bg-surface px-3 py-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end" onSubmit={async (event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            const raw = String(form.get("value"))
            try {
              await api(`/api/v1/settings/${encodeURIComponent(setting.key)}`, { method: "PUT", body: JSON.stringify({ value: typeof setting.value === "boolean" ? raw === "true" : typeof setting.value === "number" ? Number(raw) : raw }) })
              toast("Setting saved.")
              reload()
            } catch (reason) { toast(reason instanceof Error ? reason.message : "Could not save the setting.") }
          }}>
            <div>
              <div className="flex items-center gap-3"><h2 className="text-sm font-semibold">{setting.label}</h2>{setting.provisional ? <span className="text-xs text-warning">Pending validation</span> : null}</div>
              <p className="mt-1 text-xs text-muted">{setting.description}</p>
            </div>
            <div className="flex gap-2">
              {typeof setting.value === "boolean" ? <select className="control" name="value" defaultValue={String(setting.value)}><option value="true">Enabled</option><option value="false">Disabled</option></select> : <input className="control flex-1" name="value" defaultValue={String(setting.value ?? "")} />}
              <Button type="submit" variant="secondary">Save</Button>
            </div>
          </form>
        ))}
      </div>
      {data ? <ReasonEditor /> : null}
    </div>
  )
}

function ReasonEditor() {
  const { data, error, loading, reload } = useResource<ReasonRow[]>("/api/v1/reasons")
  const toast = useToast()
  return (
    <section className="mt-8">
      <h2 className="text-sm font-semibold">Survey reasons</h2>
      <p className="mt-1 text-xs text-muted">These sentences appear on the tablet when a visitor gives a low rating. Turning one off hides it from new surveys.</p>
      {loading ? <Loading /> : null}
      {error ? <ErrorNote message={error} /> : null}
      <div className="mt-3 space-y-3">
        {data?.map((reason) => (
          <form key={reason.id} className="grid gap-3 rounded-[10px] border border-line bg-surface px-3 py-3 md:grid-cols-[8rem_minmax(0,1fr)_auto] md:items-end" onSubmit={async (event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            try {
              await api("/api/v1/reasons", { method: "POST", body: JSON.stringify({ ...reason, label: String(form.get("label")), active: form.get("active") === "true" }) })
              toast("Reason saved.")
              reload()
            } catch (caught) { toast(caught instanceof Error ? caught.message : "Could not save the reason.") }
          }}>
            <p className="text-xs font-medium text-muted">{reason.code}</p>
            <label className="field"><span>Sentence</span><input className="control" name="label" defaultValue={reason.label} required /></label>
            <div className="flex gap-2">
              <select className="control" name="active" defaultValue={String(reason.active)}><option value="true">Shown</option><option value="false">Hidden</option></select>
              <Button type="submit" variant="secondary">Save</Button>
            </div>
          </form>
        ))}
      </div>
    </section>
  )
}
