export function Mark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="6" fill="#FFD02F" />
      <rect x="7" y="11" width="3.5" height="13" fill="#252525" />
      <rect x="14.25" y="7" width="3.5" height="17" fill="#252525" />
      <rect x="21.5" y="13" width="3.5" height="11" fill="#252525" />
    </svg>
  )
}
