type LogoMarkProps = {
  size?: number;
  className?: string;
};

/**
 * ZenFolio Sovereign Ledger mark: standalone folded folio with burnished-gold
 * top/right facets and a rising price path. Uses dedicated ledger brand tokens
 * so user chart/action accent customization stays decoupled from brand heritage.
 */
export default function LogoMark({ size = 28, className }: LogoMarkProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <path d="M5 23.5V9.5L16 15.1L27 9.5V23.5L16 29.1L5 23.5Z" fill="hsl(var(--ledger-mark-ink))" />
      <path d="M5 9.5L16 15.1L27 9.5L16 3.9L5 9.5Z" fill="hsl(var(--ledger-gold))" />
      <path d="M16 15.1V29.1L27 23.5V9.5L16 15.1Z" fill="hsl(var(--ledger-gold-strong))" />
      <path
        d="M8.8 20.1L12.6 16.9L16 18.6L22.8 12.2"
        stroke="hsl(var(--card))"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22.8" cy="12.2" r="1.5" fill="hsl(var(--card))" />
    </svg>
  );
}
