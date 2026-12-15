import type { ReactNode } from 'react';
import { Logo } from '@/components/Logo';
import { cn } from '@/lib/utils';

interface AuthSplitLayoutProps {
  // purple = Login (06-Login), yellow = Signup (07-Signup).
  tone: 'purple' | 'yellow';
  tagline: string;
  headline: string;
  footer: string;
  children: ReactNode;
}

// A colourful panel on the left and the form on the right. The panel is decoration only,
// so it is hidden from screen readers and left out on small screens.
export function AuthSplitLayout({
  tone,
  tagline,
  headline,
  footer,
  children,
}: AuthSplitLayoutProps) {
  const isPurple = tone === 'purple';

  return (
    <div className="flex min-h-svh bg-white">
      <aside
        aria-hidden="true"
        className={cn(
          'relative hidden flex-1 flex-col justify-between gap-10 overflow-hidden p-12 lg:flex',
          isPurple ? 'bg-brand text-white' : 'bg-yellow text-ink',
        )}
      >
        {isPurple ? (
          <>
            <span className="absolute -top-[60px] -right-[60px] size-[260px] rounded-full bg-yellow" />
            <span className="absolute bottom-[120px] -left-10 size-[180px] rotate-[16deg] rounded-[52px] bg-coral-light" />
            <span className="absolute right-[120px] bottom-[70px] size-[70px] rounded-full bg-mint-light" />
          </>
        ) : (
          <>
            <span className="absolute -right-[70px] -bottom-[70px] size-[300px] rounded-full bg-coral-light" />
            <span className="absolute top-40 right-[90px] size-[60px] rounded-full bg-mint-light" />
          </>
        )}

        <span className="relative">
          <Logo inverted={isPurple} />
        </span>
        <div className="relative flex max-w-[460px] flex-col gap-[18px]">
          <span
            className={cn(
              '-rotate-3 self-start font-hand text-[40px] font-bold',
              isPurple ? 'text-[#FFE58A]' : 'text-brand',
            )}
          >
            {tagline}
          </span>
          <span className="font-heading text-[44px] leading-[1.1] font-semibold">{headline}</span>
        </div>
        <div className="relative flex flex-col gap-24">
          {/* In the normal flow (not absolute), so on a short window the panel grows
              instead of the square sliding up over the headline. */}
          {!isPurple && <span className="ml-3 size-[120px] -rotate-12 rounded-[36px] bg-brand" />}
          <span className={cn('text-sm', isPurple ? 'text-[#EAE5FF]' : 'font-bold')}>{footer}</span>
        </div>
      </aside>

      <main className="flex flex-1 items-center justify-center px-8 py-12">{children}</main>
    </div>
  );
}
