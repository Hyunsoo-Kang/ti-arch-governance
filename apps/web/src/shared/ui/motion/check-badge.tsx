export function CheckBadge({ label }: { label: string }) {
  return (
    <span
      role="img"
      aria-label={label}
      className="m-check-pop grid size-7 place-items-center rounded-full bg-[var(--st-accepted)] text-white shadow-sm"
    >
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="size-4"
        fill="none"
        stroke="currentColor"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </span>
  )
}
