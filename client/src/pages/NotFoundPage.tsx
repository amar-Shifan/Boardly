import { Link } from 'react-router';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { homePathFor } from '@/lib/home-path';
import { useAuthStore } from '@/stores/auth.store';

// Matches docs/design/23-NotFound.html.
export function NotFoundPage() {
  const user = useAuthStore((state) => state.user);
  const homePath = user ? homePathFor(user.role) : '/login';

  return (
    <main className="relative flex min-h-svh flex-col items-center justify-center gap-[22px] overflow-hidden bg-white bg-[radial-gradient(#E4DFF5_1.4px,transparent_1.4px)] bg-size-[26px_26px] px-6 py-12 text-center">
      <Link
        to={homePath}
        aria-label="Boardly home"
        className="absolute top-7 left-8 rounded-lg focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <Logo />
      </Link>

      {/* Decoration only: the h1 below says the same thing to screen readers. */}
      <p
        aria-hidden="true"
        className="-rotate-4 font-hand text-[200px] leading-none font-bold text-brand"
      >
        4<span className="text-coral">0</span>4
      </p>
      <span
        aria-hidden="true"
        className="absolute top-[18%] left-[58%] w-[170px] rotate-6 rounded-md bg-[#FFE58A] p-3.5 font-hand text-2xl leading-[1.1] font-bold shadow-[0_8px_18px_rgba(31,26,61,0.12)]"
      >
        someone erased this page
      </span>

      <h1 className="text-4xl font-semibold">This page isn&apos;t on the board</h1>
      <p className="max-w-[440px] text-[17px] leading-normal text-ink-soft">
        The link may be old, or the session was deleted by its host.
      </p>
      <Button
        asChild
        className="h-[52px] rounded-[14px] px-6 text-base font-extrabold hover:bg-brand-dark"
      >
        <Link to={homePath}>Go to home</Link>
      </Button>
    </main>
  );
}
