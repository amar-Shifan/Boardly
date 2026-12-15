import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Logo } from '@/components/Logo';
import { cn } from '@/lib/utils';

interface AuthCardLayoutProps {
  // Each design has its own coloured shapes; pages pass them in (they are aria-hidden).
  decorations: ReactNode;
  className?: string;
  children: ReactNode;
}

// Lavender page, logo top-left and one white card in the middle (OTP, forgot, reset designs).
export function AuthCardLayout({ decorations, className, children }: AuthCardLayoutProps) {
  return (
    <div className="relative flex min-h-svh items-center justify-center overflow-hidden bg-canvas px-6 pt-24 pb-12 sm:py-12">
      <div aria-hidden="true">{decorations}</div>

      <Link
        to="/login"
        aria-label="Boardly, go to log in"
        className="absolute top-7 left-8 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Logo />
      </Link>

      <main
        className={cn(
          'relative flex w-full max-w-[460px] flex-col gap-5 rounded-[28px] bg-white p-8 shadow-[0_24px_60px_rgba(31,26,61,0.12)] sm:p-10',
          className,
        )}
      >
        {children}
      </main>
    </div>
  );
}
