/** Знак ArchPlanner: арка помещения над досками пола. */
export const LogoMark = ({ size = 34 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <rect width="40" height="40" rx="11" fill="#05080b" />
    <path
      d="M9 29V19a11 11 0 0 1 22 0v10"
      fill="none"
      stroke="#00b4f0"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    <path d="M12 29h16M16 29l-2.5 5M24 29l2.5 5" stroke="#fff" strokeWidth="2" />
  </svg>
);

export const Logo = () => (
  <span className="flex items-center gap-2.5">
    <LogoMark />
    <span className="brand-text font-display text-[17px] leading-none font-extrabold tracking-tight text-white">
      ArchPlanner
      <span className="mt-1 block text-[10px] font-semibold tracking-[0.22em] text-cyan uppercase">
        Sales
      </span>
    </span>
  </span>
);
