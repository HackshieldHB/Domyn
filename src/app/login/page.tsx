"use client"

import { Eye, EyeOff } from "lucide-react"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { api } from "@/lib/client"
import { Mark } from "@/components/mark"
import { Button, ErrorNote } from "@/components/ui"

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-accent-subtle text-ink lg:flex lg:flex-col lg:justify-between lg:p-12">
        <svg className="pointer-events-none absolute bottom-16 left-8 h-56 w-[78%]" viewBox="0 0 520 220" aria-hidden>
          <rect x="24" y="70" width="70" height="150" rx="4" fill="#FFD02F" />
          <rect x="108" y="28" width="86" height="192" rx="4" fill="#C9B8FF" />
          <rect x="208" y="96" width="120" height="124" rx="4" fill="#D8F56A" />
          <rect x="342" y="48" width="64" height="172" rx="4" fill="#FF927D" />
          <rect x="418" y="112" width="78" height="108" rx="4" fill="#BDEFD8" />
        </svg>
        <div className="relative flex items-center gap-2">
          <Mark />
          <p className="text-xs font-semibold tracking-[0.22em]">DOMYN</p>
        </div>
        <div className="relative max-w-sm">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight">One building. One operational view.</h1>
          <p className="mt-4 text-sm text-ink/80">Complaints, satisfaction, and coverage for the floors you operate.</p>
        </div>
        <p className="relative text-xs tracking-wide text-ink/70">Building operations</p>
      </section>
      <section className="flex items-center justify-center bg-canvas px-4 py-10">
        <form
          className="w-full max-w-md"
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
          <div className="flex items-center gap-2 lg:hidden"><Mark className="h-6 w-6" /><p className="text-xs font-semibold tracking-[0.16em]">DOMYN</p></div>
          <h2 className="mt-2 text-2xl font-semibold">Sign in</h2>
          <p className="mt-1 text-sm text-muted">Use your work email. Public survey tablets do not use this page.</p>
          <label className="field mt-6"><span>Work email</span><input className="control" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          <label className="field mt-3">
            <span>Password</span>
            <div className="relative">
              <input className="control w-full pr-10" type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
              <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 text-muted" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>
          {error ? <div className="mt-3"><ErrorNote message={error} /></div> : null}
          <div className="mt-5"><Button type="submit" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</Button></div>
          <a className="mt-4 inline-block text-sm font-medium underline decoration-line underline-offset-2" href="/forgot">Forgot password</a>
        </form>
      </section>
    </main>
  )
}
