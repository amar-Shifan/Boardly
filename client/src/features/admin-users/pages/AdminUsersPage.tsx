import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/stores/auth.store';
import { BlockUserDialog } from '../components/BlockUserDialog';
import { UnblockUserDialog } from '../components/UnblockUserDialog';
import { UserDetailsSheet } from '../components/UserDetailsSheet';
import { UsersFilters } from '../components/UsersFilters';
import { UsersPagination } from '../components/UsersPagination';
import { UsersTable } from '../components/UsersTable';
import { useAdminUsers, useUserListParams } from '../hooks';
import type { AdminUser } from '../types';

// Matches docs/design/30-AdminUsersPage.html. Shown inside AdminLayout (the sidebar).
export function AdminUsersPage() {
  const { params, setParams } = useUserListParams();
  const usersQuery = useAdminUsers(params);
  // Dates are shown in the admin's own time zone, not the browser's.
  const timeZone = useAuthStore((state) => state.user?.timezone ?? 'UTC');

  // Only the id: the sheet loads the full, fresh details itself.
  const [viewUserId, setViewUserId] = useState<string | null>(null);
  const [blockTarget, setBlockTarget] = useState<AdminUser | null>(null);
  const [unblockTarget, setUnblockTarget] = useState<AdminUser | null>(null);

  const meta = usersQuery.data?.meta;

  // A page past the end (an old link, or the last row of the last page got filtered out):
  // jump to the last real page instead of showing an empty table.
  const lastPage = meta?.totalPages ?? 0;
  useEffect(() => {
    if (lastPage > 0 && params.page > lastPage) setParams({ page: lastPage }, { replace: true });
    // setParams is a new function every render; the numbers are what matter here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastPage, params.page]);

  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="text-[32px] font-semibold">Users</h1>
        <p className="text-[15px] text-muted-foreground">
          {meta ? `${meta.total.toLocaleString()} ${meta.total === 1 ? 'person' : 'people'}` : ' '}
        </p>
      </header>

      <UsersFilters params={params} setParams={setParams} />

      <section
        aria-label="Users table"
        className="flex flex-col gap-3 rounded-[24px] border border-[#E7E3F5] bg-white px-4 pt-2 pb-4"
      >
        {usersQuery.isError ? (
          <div role="alert" className="flex flex-col items-center gap-3 py-14 text-center">
            <p className="font-heading text-xl font-semibold">Couldn&apos;t load users</p>
            <p className="text-muted-foreground">Check your connection and try again.</p>
            <Button variant="outline" onClick={() => usersQuery.refetch()}>
              Retry
            </Button>
          </div>
        ) : (
          <>
            <UsersTable
              users={usersQuery.data?.items}
              isLoading={usersQuery.isPending}
              isRefreshing={usersQuery.isPlaceholderData}
              sort={params.sort}
              onSortChange={(sort) => setParams({ sort })}
              timeZone={timeZone}
              onView={(user) => setViewUserId(user.id)}
              onBlock={setBlockTarget}
              onUnblock={setUnblockTarget}
              onClearFilters={() => setParams({ search: '', role: null, status: null })}
            />
            {meta && meta.total > 0 && (
              <UsersPagination meta={meta} onPageChange={(page) => setParams({ page })} />
            )}
          </>
        )}
      </section>

      <UserDetailsSheet
        userId={viewUserId}
        timeZone={timeZone}
        onClose={() => setViewUserId(null)}
        onBlock={setBlockTarget}
        onUnblock={setUnblockTarget}
      />
      {/* After the sheet, so a dialog opened from the sheet shows on top of it */}
      <BlockUserDialog user={blockTarget} onClose={() => setBlockTarget(null)} />
      <UnblockUserDialog user={unblockTarget} onClose={() => setUnblockTarget(null)} />
    </>
  );
}
