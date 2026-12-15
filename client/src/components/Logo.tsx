import { cn } from '@/lib/utils';

interface LogoProps {
  // White square with a purple stroke, for use on a purple background.
  inverted?: boolean;
  // Purple square but white name, for the dark admin sidebar.
  onDark?: boolean;
}

// The Boardly mark (a square with a pen stroke) and name, as in the designs.
export function Logo({ inverted = false, onDark = false }: LogoProps) {
  return (
    <span className="flex items-center gap-2.5">
      <span
        className={cn(
          'flex size-[38px] items-center justify-center rounded-lg',
          inverted ? 'bg-white' : 'bg-brand',
        )}
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke={inverted ? '#5B3DF5' : '#FFFFFF'}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 16c2-6 4-8 6-4s4 2 5-1 3-4 5-2" />
        </svg>
      </span>
      <span
        className={cn(
          'font-heading text-2xl font-bold',
          inverted || onDark ? 'text-white' : 'text-ink',
        )}
      >
        Boardly
      </span>
    </span>
  );
}
