interface DrawingProps {
  className?: string;
}

/** The locker's combination dial. */
export function Dial({ className }: DrawingProps) {
  return (
    <svg aria-hidden viewBox="0 0 80 80" className={className}>
      <circle cx="40" cy="40" r="38" fill="#07332f" />
      <circle cx="40" cy="40" r="32" fill="#f4b73b" />
      {Array.from({ length: 24 }, (_, index) => (
        <line
          key={index}
          x1="40"
          y1="10"
          x2="40"
          y2={index % 6 === 0 ? 18 : 14}
          stroke="#0c2f2b"
          strokeWidth="2"
          transform={`rotate(${index * 15} 40 40)`}
        />
      ))}
      <circle cx="40" cy="40" r="15" fill="#0b5049" />
      <path
        d="M40 33a5 5 0 0 1 2.6 9.3L44 49h-8l1.4-6.7A5 5 0 0 1 40 33z"
        fill="#f4b73b"
      />
    </svg>
  );
}

/** A cloth-bound diary with an elastic band and a ribbon. */
export function BookIcon({ className }: DrawingProps) {
  return (
    <svg aria-hidden viewBox="0 0 110 144" className={className}>
      <path d="M62 120v24l7-7 7 7v-24z" fill="#f4b73b" />
      <rect x="8" y="8" width="96" height="124" rx="4" fill="#fff" />
      <rect x="4" y="2" width="94" height="130" rx="5" fill="#a8123f" />
      <rect x="4" y="2" width="13" height="130" rx="5" fill="#7d0b2d" />
      <rect x="30" y="26" width="46" height="30" rx="2" fill="#fde4e9" />
      <path d="M37 37h32M37 46h20" stroke="#a8123f" strokeWidth="2.5" />
      <rect x="84" y="2" width="5" height="130" fill="#4f071d" />
    </svg>
  );
}

export function FoldedClothes({ className }: DrawingProps) {
  return (
    <svg aria-hidden viewBox="0 0 180 104" className={className}>
      <rect x="6" y="74" width="168" height="30" rx="12" fill="#f4b73b" />
      <path d="M20 89h140" stroke="#c98a12" strokeWidth="3" />
      <rect x="12" y="48" width="156" height="28" rx="12" fill="#e9738f" />
      <path d="M26 62h128" stroke="#b23e5c" strokeWidth="3" />
      <rect x="8" y="24" width="160" height="26" rx="11" fill="#fff" />
      <path d="M22 37h132" stroke="#b9dcd8" strokeWidth="3" />
      <rect x="18" y="2" width="146" height="24" rx="10" fill="#5aa7d6" />
      <path d="M32 14h118" stroke="#2f75a0" strokeWidth="3" />
    </svg>
  );
}
