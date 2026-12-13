export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 88 88" aria-hidden>
      <rect width="88" height="88" rx="24" fill="#1B1530" />
      <circle cx="44" cy="44" r="30" fill="none" stroke="#6A3DFF" strokeWidth="7" />
      <circle cx="44" cy="44" r="19" fill="none" stroke="#FF4F8B" strokeWidth="7" />
      <circle cx="44" cy="44" r="8" fill="#FFD23F" />
    </svg>
  );
}
