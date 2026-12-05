import type { SVGProps } from 'react'

const S = (props: SVGProps<SVGSVGElement> & { size?: number }) => {
  const { size = 16, ...rest } = props
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...rest}
    />
  )
}

export const ChevronDown = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <S {...p}>
    <path d="m6 9 6 6 6-6" />
  </S>
)
export const ChevronUp = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <S {...p}>
    <path d="m18 15-6-6-6 6" />
  </S>
)
export const ChevronRight = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <S {...p}>
    <path d="m9 18 6-6-6-6" />
  </S>
)
export const Search = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <S {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </S>
)
export const Close = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <S {...p}>
    <path d="M18 6 6 18M6 6l12 12" />
  </S>
)
export const Star = ({ filled, ...p }: SVGProps<SVGSVGElement> & { size?: number; filled?: boolean }) => (
  <svg width={p.size ?? 16} height={p.size ?? 16} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.6} {...p}>
    <path d="m12 3.6 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 17l-5.2 2.7 1-5.8L3.5 9.8l5.9-.9z" strokeLinejoin="round" />
  </svg>
)
export const Sliders = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <S {...p}>
    <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3" />
    <path d="M1 14h6M9 8h6M17 16h6" />
  </S>
)
export const Share = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <S {...p}>
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
  </S>
)
export const Check = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <S {...p}>
    <path d="M20 6 9 17l-5-5" />
  </S>
)
export const Info = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <S {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 16v-4M12 8h.01" />
  </S>
)
export const Wallet = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <S {...p}>
    <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H18a2 2 0 0 1 2 2v1" />
    <path d="M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7H5.5A2.5 2.5 0 0 1 3 7.5Z" />
    <path d="M17 12.5h.01" />
  </S>
)
export const Candles = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <S {...p}>
    <path d="M7 3v4M7 17v4M17 3v6M17 15v6" />
    <rect x="4" y="7" width="6" height="10" rx="1" />
    <rect x="14" y="9" width="6" height="6" rx="1" />
  </S>
)
export const Grid = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <S {...p}>
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" />
  </S>
)
export const User = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <S {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
  </S>
)
export const Trash = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <S {...p}>
    <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
  </S>
)
export const Plus = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <S {...p}>
    <path d="M12 5v14M5 12h14" />
  </S>
)
export const Minus = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <S {...p}>
    <path d="M5 12h14" />
  </S>
)
export const Swap = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <S {...p}>
    <path d="M7 4v13M7 17l-3-3M7 17l3-3M17 20V7M17 7l-3 3M17 7l3 3" />
  </S>
)
export const External = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <S {...p}>
    <path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" />
  </S>
)
export const Download = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <S {...p}>
    <path d="M12 3v12M12 15l-4-4M12 15l4-4M4 19h16" />
  </S>
)
