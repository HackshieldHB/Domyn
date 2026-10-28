"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { createContext, useContext, useState, type ReactNode } from "react"
import {
  Bell,
  Building2,
  CalendarDays,
  BellRing,
  ClipboardCheck,
  ClipboardList,
  Cog,
  FileBarChart,
  Gauge,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeft,
  Scale,
  ScrollText,
  Settings,
  Shield,
  Tablet,
  Ticket,
  Timer,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react"
import { api, useResource } from "@/lib/client"
import { Mark } from "@/components/mark"
import { ToastProvider } from "@/components/ui"
import type { SessionUser } from "@/lib/permissions"

const NAV: Array<{ group: string; items: Array<[string, string, string, LucideIcon]> }> = [
  { group: "Overview", items: [["/overview", "Today", "dashboard.view", LayoutDashboard]] },
  { group: "Building operations", items: [
    ["/feedback", "Feedback", "feedback.view", Building2],
    ["/tickets", "Tickets", "tickets.view", Ticket],
    ["/check-in", "Check-in", "checkin.view", ClipboardCheck],
    ["/locations", "Locations", "locations.view", Building2],
    ["/devices", "Devices", "devices.view", Tablet],
  ]},
  { group: "Building systems", items: [
    ["/plant", "Plant", "plant.view", Cog],
    ["/alarms", "Alarms", "alarms.view", BellRing],
    ["/maintenance", "Maintenance", "maintenance.view", Wrench],
    ["/meters", "Meters", "meters.view", Gauge],
    ["/inspections", "Inspections", "inspections.view", ClipboardList],
  ]},
  { group: "People and services", items: [
    ["/staff", "Staff", "staff.view", Users],
    ["/shifts", "Shifts", "shifts.view", CalendarDays],
  ]},
  { group: "Performance", items: [
    ["/sla", "SLA", "sla.view", Timer],
    ["/notifications", "Notifications", "notifications.view", Bell],
    ["/reports", "Reports", "reports.view", FileBarChart],
  ]},
  { group: "Administration", items: [
    ["/users", "Users and access", "users.manage", Shield],
    ["/audit", "Audit logs", "audit.view", ScrollText],
    ["/settings", "Settings", "settings.manage", Settings],
    ["/decisions", "Decision register", "decisions.view", Scale],
  ]},
]

const PRIMARY: Record<string, string[]> = {
  STAFF: ["/tickets", "/check-in"],
  MANAGEMENT: ["/overview", "/feedback", "/reports", "/shifts", "/sla"],
  SUPERVISOR: ["/overview", "/tickets", "/check-in", "/devices", "/alarms"],
  ADMIN: ["/overview", "/tickets", "/check-in", "/devices", "/alarms"],
}

const CRUMB: Record<string, string> = {
  "/overview": "Today",
  "/feedback": "Feedback",
  "/tickets": "Tickets",
  "/check-in": "Check-in",
  "/locations": "Locations",
  "/devices": "Devices",
  "/plant": "Plant",
  "/alarms": "Alarms",
  "/maintenance": "Maintenance",
  "/meters": "Meters",
  "/inspections": "Inspections",
  "/staff": "Staff",
  "/shifts": "Shifts",
  "/sla": "SLA",
  "/notifications": "Notifications",
  "/reports": "Reports",
  "/users": "Users and access",
  "/audit": "Audit logs",
  "/settings": "Settings",
  "/decisions": "Decision register",
}

const DataLabelContext = createContext("")

export function useDataLabel() {
  return useContext(DataLabelContext)
}

type NavItem = [string, string, string, LucideIcon]

export function Shell({ user, dataLabel, children }: { user: SessionUser; dataLabel: string; children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [morePref, setMorePref] = useState(false)
  const canNotify = user.permissions.includes("notifications.view")
  const notes = useResource<{ attention: number }>(canNotify ? "/api/v1/notifications?pageSize=1" : null)
  const attention = notes.data?.attention ?? 0
  const detailId = pathname.startsWith("/tickets/") ? pathname.slice("/tickets/".length).split("/")[0] : ""
  const detailTicket = useResource<{ reference: string }>(detailId ? `/api/v1/tickets/${detailId}` : null)
  const detail = detailTicket.data?.reference ?? null
  const primaryHrefs = new Set(PRIMARY[user.roleKey] ?? PRIMARY.ADMIN)
  const visible = NAV.map((group) => ({
    ...group,
    items: group.items.filter((item) => user.permissions.includes(item[2])),
  })).filter((group) => group.items.length)
  const primary = visible.flatMap((group) => group.items).filter((item) => primaryHrefs.has(item[0]))
  const moreGroups = visible
    .map((group) => ({ ...group, items: group.items.filter((item) => !primaryHrefs.has(item[0])) }))
    .filter((group) => group.items.length)
  const moreActive = moreGroups.some((group) => group.items.some(([href]) => pathname === href || pathname.startsWith(`${href}/`)))
  const moreOpen = morePref || moreActive
  const crumbs = breadcrumbs(pathname, detail)

  async function signOut() {
    await api("/api/auth?action=logout", { method: "POST" })
    router.push("/login")
    router.refresh()
  }

  return (
    <ToastProvider>
      <DataLabelContext.Provider value={dataLabel}>
          <div className="min-h-screen bg-canvas text-ink">
            {open ? <button type="button" className="fixed inset-0 z-20 bg-[#252525]/40 md:hidden" aria-label="Close navigation" onClick={() => setOpen(false)} /> : null}
            <div className="flex min-h-screen">
              <aside className={`${open ? "translate-x-0" : "-translate-x-full"} fixed inset-y-0 z-30 flex w-60 flex-col border-r border-line bg-accent-subtle transition-transform md:static md:translate-x-0 ${collapsed ? "md:w-14" : "md:w-60"}`}>
                <div className="flex h-14 items-center gap-2 border-b border-line px-3">
                  <Link href={homeHref(user.roleKey)} className="flex min-w-0 items-center gap-2" onClick={() => setOpen(false)}>
                    <Mark className="h-7 w-7 shrink-0" />
                    {collapsed ? null : <span className="truncate text-[13px] font-semibold tracking-[0.14em]">DOMYN</span>}
                  </Link>
                </div>
                <nav className="flex-1 space-y-4 overflow-y-auto p-2" aria-label="Primary">
                  <div>
                    {collapsed ? null : <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">Today</p>}
                    {primary.map((item) => (
                      <NavLink key={item[0]} item={item} roleKey={user.roleKey} pathname={pathname} collapsed={collapsed} onNavigate={() => setOpen(false)} />
                    ))}
                  </div>
                  {moreGroups.length ? (
                    <div>
                      {collapsed ? <div className="mx-2 mb-2 border-t border-line" /> : (
                        <button type="button" className="mb-1 flex w-full items-center justify-between px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted" aria-expanded={moreOpen} onClick={() => setMorePref((value) => !value)}>
                          More
                          <span aria-hidden>{moreOpen ? "–" : "+"}</span>
                        </button>
                      )}
                      {moreOpen || collapsed ? moreGroups.map((group) => (
                        <div key={group.group} className="mb-2">
                          {collapsed || group.items.length < 2 ? null : <p className="px-2 pb-1 text-[11px] text-faint">{group.group}</p>}
                          {group.items.map((item) => (
                            <NavLink key={item[0]} item={item} roleKey={user.roleKey} pathname={pathname} collapsed={collapsed} onNavigate={() => setOpen(false)} />
                          ))}
                        </div>
                      )) : null}
                    </div>
                  ) : null}
                </nav>
                <div className="border-t border-line p-2">
                  <button type="button" className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-[13px] hover:bg-hover" onClick={() => setAccountOpen((value) => !value)} aria-expanded={accountOpen}>
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-accent text-[10px] font-semibold text-ink">{initials(user.name)}</span>
                    {collapsed ? null : <span className="min-w-0"><span className="block truncate font-medium">{user.name}</span><span className="block truncate text-xs text-muted">{user.roleName}</span></span>}
                  </button>
                  {accountOpen ? (
                    <button type="button" className="mt-1 flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm text-muted hover:bg-hover" onClick={() => void signOut()}>
                      <LogOut size={16} aria-hidden />
                      {collapsed ? <span className="sr-only">Sign out</span> : "Sign out"}
                    </button>
                  ) : null}
                </div>
              </aside>
              <div className="flex min-w-0 flex-1 flex-col">
                <header className="flex h-12 items-center justify-between gap-3 border-b border-line bg-surface px-3 md:px-4" style={{ boxShadow: `inset 0 -3px 0 ${pageHue(pathname).bar}` }}>
                  <div className="flex min-w-0 items-center gap-2">
                    <button type="button" className="rounded-md p-2 md:hidden" onClick={() => setOpen(true)} aria-label="Open navigation"><Menu size={18} /></button>
                    <button type="button" className="hidden rounded-md p-2 text-muted hover:bg-hover md:inline-flex" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}><PanelLeft size={18} /></button>
                    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1 text-sm text-muted">
                      {crumbs.map((crumb, index) => (
                        <span key={crumb.href} className="flex min-w-0 items-center gap-1">
                          {index > 0 ? <span aria-hidden>/</span> : null}
                          {index === crumbs.length - 1 ? <span className="truncate font-medium text-ink">{crumb.label}</span> : <Link href={crumb.href} className="truncate hover:text-ink">{crumb.label}</Link>}
                        </span>
                      ))}
                    </nav>
                  </div>
                  <div className="flex items-center gap-2">
                    {canNotify ? (
                      <Link href="/notifications" className="relative rounded-md p-2 text-muted hover:bg-hover" aria-label={attention ? `${attention} notifications need attention` : "Notifications"}>
                        <Bell size={18} />
                        {attention ? <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white">{attention > 9 ? "9+" : attention}</span> : null}
                      </Link>
                    ) : null}
                  </div>
                </header>
                <main className={`flex-1 px-4 py-5 md:px-6 ${pageHue(pathname).wash}`}>{children}</main>
              </div>
            </div>
          </div>
      </DataLabelContext.Provider>
    </ToastProvider>
  )
}

function NavLink({ item, roleKey, pathname, collapsed, onNavigate }: { item: NavItem; roleKey: string; pathname: string; collapsed: boolean; onNavigate: () => void }) {
  const [href, label, , Icon] = item
  const destination = href === "/tickets" && roleKey === "STAFF" ? "/tickets?mine=1" : href
  const active = pathname === href || pathname.startsWith(`${href}/`)
  const hue = pageHue(href)
  return (
    <Link href={destination} title={label} onClick={onNavigate} className={`mb-0.5 flex items-center gap-2 rounded-md px-2 py-1.5 text-[13px] ${active ? `${hue.wash} font-medium text-ink` : "text-ink hover:bg-white/70"} ${collapsed ? "justify-center px-1" : ""}`} style={active && !collapsed ? { boxShadow: `inset 3px 0 0 ${hue.bar}` } : undefined}>
      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-md ${hue.chip} text-ink`}><Icon size={14} aria-hidden /></span>
      {collapsed ? <span className="sr-only">{label}</span> : label}
    </Link>
  )
}

function pageHue(pathname: string) {
  const match = Object.keys(HUES).find((href) => pathname === href || pathname.startsWith(`${href}/`))
  return HUES[match ?? "/overview"]
}

const HUES: Record<string, { wash: string; chip: string; bar: string }> = {
  "/overview": { wash: "bg-accent-soft", chip: "bg-accent", bar: "#FFD02F" },
  "/feedback": { wash: "bg-lime-soft", chip: "bg-lime", bar: "#D8F56A" },
  "/tickets": { wash: "bg-coral-soft", chip: "bg-coral", bar: "#FF927D" },
  "/check-in": { wash: "bg-mint-soft", chip: "bg-mint", bar: "#BDEFD8" },
  "/locations": { wash: "bg-peach-soft", chip: "bg-peach", bar: "#FFD8B8" },
  "/devices": { wash: "bg-lilac-soft", chip: "bg-lilac", bar: "#C9B8FF" },
  "/plant": { wash: "bg-mint-soft", chip: "bg-mint", bar: "#BDEFD8" },
  "/alarms": { wash: "bg-coral-soft", chip: "bg-coral", bar: "#FF927D" },
  "/maintenance": { wash: "bg-peach-soft", chip: "bg-peach", bar: "#FFD8B8" },
  "/meters": { wash: "bg-lilac-soft", chip: "bg-lilac", bar: "#C9B8FF" },
  "/inspections": { wash: "bg-lime-soft", chip: "bg-lime", bar: "#D8F56A" },
  "/staff": { wash: "bg-mint-soft", chip: "bg-mint", bar: "#BDEFD8" },
  "/shifts": { wash: "bg-peach-soft", chip: "bg-peach", bar: "#FFD8B8" },
  "/sla": { wash: "bg-accent-soft", chip: "bg-accent", bar: "#FFD02F" },
  "/notifications": { wash: "bg-lilac-soft", chip: "bg-lilac", bar: "#C9B8FF" },
  "/reports": { wash: "bg-lime-soft", chip: "bg-lime", bar: "#D8F56A" },
  "/users": { wash: "bg-lilac-soft", chip: "bg-lilac", bar: "#C9B8FF" },
  "/audit": { wash: "bg-peach-soft", chip: "bg-peach", bar: "#FFD8B8" },
  "/settings": { wash: "bg-accent-soft", chip: "bg-accent", bar: "#FFD02F" },
  "/decisions": { wash: "bg-coral-soft", chip: "bg-coral", bar: "#FF927D" },
}

function homeHref(roleKey: string) {
  if (roleKey === "STAFF") return "/tickets?mine=1"
  return "/overview"
}

function breadcrumbs(pathname: string, detail: string | null) {
  const root = Object.keys(CRUMB).find((href) => pathname === href || pathname.startsWith(`${href}/`))
  if (!root) return [{ href: "/overview", label: "DOMYN" }]
  if (pathname === root) return [{ href: root, label: CRUMB[root] }]
  return [{ href: root, label: CRUMB[root] }, { href: pathname, label: detail || CRUMB[root] }]
}

function initials(name: string) {
  return name.split(" ").filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "D"
}
