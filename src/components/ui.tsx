"use client"

import { X } from "lucide-react"
import { createContext, useContext, useEffect, useId, useState, type ReactNode } from "react"

export function Button({
  children,
  variant = "primary",
  type = "button",
  disabled,
  onClick,
}: {
  children: ReactNode
  variant?: "primary" | "secondary" | "danger" | "ghost"
  type?: "button" | "submit"
  disabled?: boolean
  onClick?: () => void
}) {
  const styles = {
    primary: "bg-accent text-ink hover:bg-accent-hover",
    secondary: "border border-line-strong bg-white hover:bg-hover",
    danger: "bg-danger text-white hover:bg-[#7d2323]",
    ghost: "text-muted hover:bg-hover",
  }
  return (
    <button type={type} disabled={disabled} onClick={onClick} className={`inline-flex h-8 items-center justify-center gap-2 rounded-md px-3 text-[13px] font-medium disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]}`}>
      {children}
    </button>
  )
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "info" | "success" | "warning" | "danger" }) {
  const styles = {
    neutral: "bg-surface-2 text-ink",
    info: "bg-info-soft text-info",
    success: "bg-success-soft text-success",
    warning: "bg-warning-soft text-warning",
    danger: "bg-danger-soft text-danger",
  }
  const dot = {
    neutral: "bg-[#8b93a0]",
    info: "bg-info",
    success: "bg-success",
    warning: "bg-warning",
    danger: "bg-danger",
  }
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${styles[tone]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot[tone]}`} aria-hidden />
      {children}
    </span>
  )
}

export function statusTone(status: string) {
  if (status === "CLOSED" || status === "ONLINE" || status === "SYNCED" || status === "SENT" || status === "WITHIN") return "success" as const
  if (status === "RESOLVED" || status === "SYNC_PENDING" || status === "APPROACHING" || status === "WAITING_ACK") return "info" as const
  if (status === "IN_PROGRESS" || status === "OFFLINE" || status === "DELAYED_SYNC" || status === "DELAYED_NOTIFICATION" || status === "SANDBOX") return "warning" as const
  if (status === "NEW" || status === "OVERDUE" || status === "ERROR" || status === "FAILED" || status === "UNASSIGNED") return "danger" as const
  return "neutral" as const
}

export function Dialog({ open, title, children, onClose }: { open: boolean; title: string; children: ReactNode; onClose: () => void }) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#252525]/40 p-4" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="panel mt-16 w-full max-w-xl shadow-sm" onMouseDown={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="text-base font-semibold">{title}</h2>
          <button type="button" className="rounded-md p-1 text-muted hover:bg-black/5" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  )
}

const ToastContext = createContext<(message: string) => void>(() => undefined)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null)
  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(null), 3600)
    return () => window.clearTimeout(timer)
  }, [message])
  return (
    <ToastContext.Provider value={setMessage}>
      {children}
      {message ? <div role="status" className="fixed bottom-4 right-4 z-50 max-w-sm rounded-lg bg-ink px-3 py-2 text-sm text-white shadow-sm">{message}</div> : null}
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}

export function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface-2 px-4 py-12 text-center">
      <p className="font-medium">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted">{body}</p>
    </div>
  )
}

export function Loading({ label = "Loading records…" }: { label?: string }) {
  return (
    <div className="panel px-4 py-6" role="status">
      <div className="h-3 w-40 rounded bg-accent-soft" />
      <div className="mt-3 h-3 w-64 rounded bg-surface-2" />
      <p className="mt-3 text-sm text-muted">{label}</p>
    </div>
  )
}

export function ErrorNote({ message }: { message: string }) {
  return <div role="alert" className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-sm text-danger">{message}</div>
}

export function Masthead({ kicker, title, subtitle, actions }: { kicker?: string; title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {kicker ? <p className="kicker">{kicker}</p> : null}
        <h1 className="text-[26px] font-semibold tracking-tight text-ink">{title}</h1>
        {subtitle ? <p className="mt-1 max-w-2xl text-[13px] leading-5 text-muted">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}

export function PageTitle({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
      <div className="min-w-0">
        <h1 className="text-[26px] font-semibold tracking-tight text-ink">{title}</h1>
        {subtitle ? <p className="mt-0.5 max-w-3xl text-[13px] text-muted">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}

export function Panel({ title, children, action }: { title?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="panel p-4">
      {title ? <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-sm font-semibold">{title}</h2>{action}</div> : null}
      {children}
    </section>
  )
}

export function NamePicker({
  label,
  name,
  value,
  onChange,
  options,
  placeholder = "Search by name",
  required,
}: {
  label: string
  name?: string
  value: string
  onChange: (value: string) => void
  options: Array<{ value: string; label: string; hint?: string }>
  placeholder?: string
  required?: boolean
}) {
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const selected = options.find((item) => item.value === value)
  const needle = query.trim().toLowerCase()
  const shown = options
    .filter((item) => !needle || `${item.label} ${item.hint ?? ""}`.toLowerCase().includes(needle))
    .slice(0, 8)
  return (
    <div className="field relative">
      <span>{label}</span>
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <input
        className="control min-w-48"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-label={label}
        placeholder={placeholder}
        required={Boolean(required && !value)}
        value={open ? query : selected?.label ?? ""}
        onFocus={() => {
          setQuery("")
          setOpen(true)
        }}
        onChange={(event) => {
          setQuery(event.target.value)
          setOpen(true)
        }}
        onBlur={() => setOpen(false)}
      />
      {open ? (
        <ul id={listId} role="listbox" className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-line bg-white py-1">
          {shown.map((item) => (
            <li key={item.value}>
              <button
                type="button"
                role="option"
                aria-selected={item.value === value}
                className="w-full px-2 py-1.5 text-left text-[13px] hover:bg-hover"
                onMouseDown={(event) => {
                  event.preventDefault()
                  onChange(item.value)
                  setQuery("")
                  setOpen(false)
                }}
              >
                {item.label}
                {item.hint ? <span className="ml-2 text-muted">{item.hint}</span> : null}
              </button>
            </li>
          ))}
          {shown.length ? null : <li className="px-2 py-1.5 text-[13px] text-muted">No match</li>}
        </ul>
      ) : null}
    </div>
  )
}
