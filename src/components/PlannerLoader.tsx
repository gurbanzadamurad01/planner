export default function PlannerLoader({ size = 72, label = 'Loading…' }: { size?: number; label?: string }) {
  return (
    <div className="flex flex-col items-center gap-4">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 56 56"
        width={size}
        height={size}
        fill="none"
        role="img"
        aria-label="Loading"
      >
        <defs>
          <clipPath id="box-clip">
            <rect x="6" y="6" width="44" height="44" rx="10" />
          </clipPath>
        </defs>
        <style>{`
          .bar { animation-duration: 2.4s; animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1); animation-iteration-count: infinite; }
          .from-left { animation-name: loopLeft; }
          .from-right { animation-name: loopRight; }
          .b1 { animation-delay: 0s; } .b2 { animation-delay: 0.12s; }
          .b3 { animation-delay: 0.24s; } .b4 { animation-delay: 0.36s; }
          @keyframes loopLeft {
            0%, 10% { transform: translateX(-28px); opacity: 0; }
            28%, 62% { transform: translateX(0); opacity: 1; }
            82%, 100% { transform: translateX(-28px); opacity: 0; }
          }
          @keyframes loopRight {
            0%, 10% { transform: translateX(28px); opacity: 0; }
            28%, 62% { transform: translateX(0); opacity: 1; }
            82%, 100% { transform: translateX(28px); opacity: 0; }
          }
        `}</style>
        <rect x="4" y="4" width="48" height="48" rx="12" fill="#161d2e" stroke="#4F8CFF" strokeWidth="2.5" />
        <g clipPath="url(#box-clip)">
          <rect className="bar from-left b1" x="15" y="14" width="12" height="5" rx="2.5" fill="#4F8CFF" />
          <rect className="bar from-right b2" x="20" y="21.5" width="20" height="5" rx="2.5" fill="#4F8CFF" />
          <rect className="bar from-left b3" x="14" y="29" width="18" height="5" rx="2.5" fill="#4F8CFF" />
          <rect className="bar from-right b4" x="24" y="36.5" width="14" height="5" rx="2.5" fill="#4F8CFF" />
        </g>
      </svg>
      {label && <span className="text-sm text-muted">{label}</span>}
    </div>
  )
}
