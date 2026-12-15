import { BanIcon, CheckCircle2Icon, CircleAlertIcon, UnlockIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDateTime } from '@/lib/format-date';
import { useAdminUser } from '../hooks';
import type { AdminUser, AdminUserDetail } from '../types';
import { PlanBadge, RoleBadge, StatusBadge, UserAvatar } from './UserBadges';

interface UserDetailsSheetProps {
  // The user to show, or null when the sheet is closed.
  userId: string | null;
  timeZone: string; // the admin's own time zone, for the dates
  onClose: () => void;
  // The page owns the Block / Unblock dialogs; the sheet only asks for them.
  onBlock: (user: AdminUser) => void;
  onUnblock: (user: AdminUser) => void;
}

// Opened by "View" in a row's menu. Loads GET /admin/users/:id, which has more than the list row.
export function UserDetailsSheet({
  userId,
  timeZone,
  onClose,
  onBlock,
  onUnblock,
}: UserDetailsSheetProps) {
  return (
    <Sheet open={userId !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="gap-0 overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-[420px]">
        <SheetHeader className="border-b border-[#F0EDF9] px-6 py-5">
          <SheetTitle className="font-heading text-xl font-semibold">User details</SheetTitle>
          <SheetDescription className="sr-only">
            Account details, status and actions for this user
          </SheetDescription>
        </SheetHeader>
        {userId && (
          <UserDetails
            userId={userId}
            timeZone={timeZone}
            onBlock={onBlock}
            onUnblock={onUnblock}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function UserDetails({
  userId,
  timeZone,
  onBlock,
  onUnblock,
}: Omit<UserDetailsSheetProps, 'userId' | 'onClose'> & { userId: string }) {
  const userQuery = useAdminUser(userId);

  if (userQuery.isPending) return <DetailsSkeleton />;

  if (userQuery.isError) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 px-6 py-14 text-center">
        <p className="font-heading text-lg font-semibold">Couldn&apos;t load this user</p>
        <p className="text-muted-foreground">Check your connection and try again.</p>
        <Button variant="outline" onClick={() => userQuery.refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  const user = userQuery.data;
  return (
    <>
      <div className="flex flex-col gap-6 px-6 py-6" aria-busy={userQuery.isFetching}>
        <section className="flex items-center gap-4">
          <UserAvatar user={user} className="size-16 text-lg" />
          <div className="flex min-w-0 flex-col gap-1.5">
            <p className="font-heading text-xl font-semibold break-words">{user.name}</p>
            <p className="text-sm break-all text-muted-foreground">{user.email}</p>
            <span className="flex gap-1.5">
              <RoleBadge role={user.role} />
              <StatusBadge user={user} />
            </span>
          </div>
        </section>

        {user.status === 'blocked' && <BlockedBox user={user} timeZone={timeZone} />}

        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3.5 text-sm">
          <Row label="Plan">
            <PlanBadge planCode={user.planCode} />
          </Row>
          <Row label="Time zone">{user.timezone}</Row>
          <Row label="Email verified">
            {user.isEmailVerified ? (
              <span className="inline-flex items-center gap-1.5 text-[#0F7A68]">
                <CheckCircle2Icon className="size-4" aria-hidden="true" /> Yes
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[#7A5B00]">
                <CircleAlertIcon className="size-4" aria-hidden="true" /> Not yet
              </span>
            )}
          </Row>
          <Row label="Joined">{formatDateTime(user.createdAt, timeZone)}</Row>
          <Row label="Last active">
            {user.lastLoginAt ? (
              formatDateTime(user.lastLoginAt, timeZone)
            ) : (
              <span className="text-muted-foreground">Never</span>
            )}
          </Row>
        </dl>
      </div>

      {/* Same rule as the row menu: the server refuses to block admins, so offer nothing. */}
      {user.role !== 'admin' && (
        <SheetFooter className="mt-auto border-t border-[#F0EDF9] px-6 py-5">
          {user.status === 'blocked' ? (
            <Button variant="outline" onClick={() => onUnblock(user)}>
              <UnlockIcon aria-hidden="true" />
              Unblock user
            </Button>
          ) : (
            <Button variant="destructive" onClick={() => onBlock(user)}>
              <BanIcon aria-hidden="true" />
              Block user
            </Button>
          )}
        </SheetFooter>
      )}
    </>
  );
}

function BlockedBox({ user, timeZone }: { user: AdminUserDetail; timeZone: string }) {
  return (
    <section
      aria-label="Block details"
      className="flex flex-col gap-2 rounded-2xl bg-[#FFEDEB] px-4 py-3.5 text-sm text-[#7A1512]"
    >
      <p className="font-extrabold">Blocked</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
        <dt className="font-bold">Reason</dt>
        <dd className="break-words">{user.blockReason ?? 'No reason given'}</dd>
        <dt className="font-bold">On</dt>
        <dd>{user.blockedAt ? formatDateTime(user.blockedAt, timeZone) : 'Unknown'}</dd>
        <dt className="font-bold">By</dt>
        {/* null for blocks with no admin on record, such as the seeded demo users */}
        <dd>{user.blockedByName ?? 'Not recorded'}</dd>
      </dl>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="font-bold text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </>
  );
}

function DetailsSkeleton() {
  return (
    <div data-testid="details-skeleton" className="flex flex-col gap-6 px-6 py-6">
      <div className="flex items-center gap-4">
        <Skeleton className="size-16 rounded-full" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-52" />
          <Skeleton className="h-5 w-28" />
        </div>
      </div>
      {Array.from({ length: 5 }, (_, index) => (
        <Skeleton key={index} className="h-4 w-full" />
      ))}
    </div>
  );
}
