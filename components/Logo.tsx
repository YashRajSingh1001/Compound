export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 88 88" aria-hidden>
      <rect width="88" height="88" rx="24" fill="#1B1B1A" />
      <circle cx="44" cy="44" r="30" fill="none" stroke="#E8B84A" strokeWidth="7" />
      <circle cx="44" cy="44" r="19" fill="none" stroke="#F6F3EC" strokeWidth="7" />
      <circle cx="44" cy="44" r="8" fill="#E8B84A" />
    </svg>
  );
}
