import { PlaceholderPage } from '@/components/PlaceholderPage';
import { useAuthStore } from '@/stores/auth.store';

export function LoginPage() {
  const blockedReason = useAuthStore((state) => state.blockedReason);

  return (
    <PlaceholderPage title="Log in">
      {blockedReason && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm font-semibold text-destructive"
        >
          {blockedReason}
        </div>
      )}
    </PlaceholderPage>
  );
}
