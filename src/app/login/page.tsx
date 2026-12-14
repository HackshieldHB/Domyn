"use client"

import { Eye, EyeOff } from "lucide-react"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { api } from "@/lib/client"
import { Mark } from "@/components/mark"
import { ErrorNote } from "@/components/ui"

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-canvas px-4 py-8 sm:px-6">
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden
        style={{
          background:
            "radial-gradient(820px 420px at 8% 0%, #fff5cc 0%, transparent 58%), radial-gradient(640px 380px at 100% 100%, #f0eaff 0%, transparent 52%)",
        }}
      />
      <div className="relative grid w-full min-w-0 max-w-[920px] overflow-hidden rounded-[28px] border border-line bg-white shadow-[0_24px_70px_rgba(36,36,36,0.08)] lg:grid-cols-[minmax(0,0.86fr)_minmax(0,1.14fr)]">
        <section className="relative min-w-0 overflow-hidden bg-ink px-7 py-7 text-white sm:px-9 sm:py-9 lg:flex lg:min-h-[560px] lg:flex-col lg:justify-between">
          <svg className="pointer-events-none absolute right-0 bottom-0 hidden h-40 w-44 lg:block" viewBox="0 0 240 180" aria-hidden>
            <g fill="none" stroke="#FFD02F" strokeWidth="1.4" opacity="0.55">
              <path d="M18 158 V52 H86 V158" />
              <path d="M86 158 V28 H148 V158" />
              <path d="M148 158 V78 H214 V158" />
              <path d="M18 158 H214" />
              <path d="M86 92 H148" />
              <path d="M18 112 H86" />
            </g>
          </svg>
          <div className="relative">
            <div className="flex items-center gap-2.5">
              <Mark />
              <p className="text-[12px] font-semibold tracking-[0.22em]">DOMYN</p>
            </div>
            <h1 className="mt-6 max-w-[16rem] text-[1.7rem] font-semibold leading-[1.15] tracking-tight sm:mt-8 sm:text-4xl lg:mt-14">
              One building. One operational view.
            </h1>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/70">
              Complaints, satisfaction, and coverage for the floors you operate.
            </p>
          </div>
          <p className="relative z-10 mt-8 text-[11px] font-medium tracking-[0.16em] text-white/45 uppercase lg:mt-0">Building operations</p>
        </section>

        <section className="flex min-w-0 items-center px-7 py-8 sm:px-10 sm:py-10 lg:px-12">
            <form
            className="w-full min-w-0 text-[15px]"
            onSubmit={async (event) => {
              event.preventDefault()
              setPending(true)
              setError(null)
              try {
                const session = await api<{ roleKey?: string }>("/api/auth", { method: "POST", body: JSON.stringify({ email, password }) })
                router.push(session.roleKey === "STAFF" ? "/tickets?mine=1" : "/overview")
                router.refresh()
              } catch (reason) {
                setError(reason instanceof Error ? reason.message : "Sign-in failed. Check the connection and try again.")
              } finally {
                setPending(false)
              }
            }}
          >
            <p className="text-[11px] font-semibold tracking-[0.16em] text-muted uppercase">Staff access</p>
            <h2 className="mt-2 text-[1.75rem] font-semibold tracking-tight">Sign in</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">Use your work email. Public survey tablets do not use this page.</p>

            <label className="mt-8 block">
              <span className="text-[12px] font-semibold text-ink">Work email</span>
              <input
                className="mt-1.5 h-12 w-full rounded-xl border border-line-strong bg-white px-3.5 outline-none focus:border-[#c9a30d]"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>

            <label className="mt-4 block">
                <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <span className="text-[12px] font-semibold text-ink">Password</span>
                <a className="text-[12px] font-medium text-muted underline-offset-2 hover:text-ink hover:underline" href="/forgot">Forgot password</a>
              </span>
              <div className="relative mt-1.5">
                <input
                  className="h-12 w-full rounded-xl border border-line-strong bg-white px-3.5 pr-12 outline-none focus:border-[#c9a30d]"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button
                  type="button"
                  className="absolute top-1/2 right-2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-hover hover:text-ink"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>

            {error ? <div className="mt-4"><ErrorNote message={error} /></div> : null}

            <button
              type="submit"
              disabled={pending}
              className="mt-6 flex h-12 w-full items-center justify-center rounded-xl bg-accent text-[15px] font-semibold text-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pending ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </section>
      </div>
    </main>
  )
}
