import type { CardBrand } from '#/shared/lib/card'

/** The brand detected from the number, as a small mark with its name. */
export function CardBrandLogo({ brand }: { brand: CardBrand | null }) {
  if (brand === 'VISA') {
    return (
      <span
        role="img"
        aria-label="VISA"
        className="rounded bg-[#1a1f71] px-1.5 py-0.5 text-xs font-black tracking-wider text-white italic"
      >
        VISA
      </span>
    )
  }
  if (brand === 'MASTERCARD') {
    return (
      <svg
        role="img"
        aria-label="Mastercard"
        viewBox="0 0 38 24"
        className="h-6 w-auto"
      >
        <circle cx="14" cy="12" r="9" fill="#eb001b" />
        <circle cx="24" cy="12" r="9" fill="#f79e1b" />
        <path d="M19 4.8a9 9 0 0 1 0 14.4 9 9 0 0 1 0-14.4z" fill="#ff5f00" />
      </svg>
    )
  }
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-6 text-subtle"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
    >
      <rect x="2.5" y="5" width="19" height="14" rx="2" />
      <path d="M2.5 10h19M6 15h4" />
    </svg>
  )
}
