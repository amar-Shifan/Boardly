// The Boardly mark (purple square with a pen stroke) and name, as in the designs.
export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex size-[38px] items-center justify-center rounded-lg bg-brand">
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 16c2-6 4-8 6-4s4 2 5-1 3-4 5-2" />
        </svg>
      </span>
      <span className="font-heading text-2xl font-bold text-ink">Boardly</span>
    </span>
  );
}
