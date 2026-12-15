import { Loader2Icon } from 'lucide-react';
import { Logo } from '@/components/Logo';

// Shown while the app checks the refresh cookie on start-up.
export function FullPageLoader() {
  return (
    <div role="status" className="flex min-h-svh flex-col items-center justify-center gap-6">
      <Logo />
      <Loader2Icon className="size-8 animate-spin text-brand" aria-hidden="true" />
      <span className="sr-only">Loading Boardly…</span>
    </div>
  );
}
