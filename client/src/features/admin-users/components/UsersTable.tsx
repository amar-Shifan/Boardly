import { ArrowDownIcon, ArrowUpIcon, ArrowUpDownIcon, SearchXIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDate, formatDateTime } from '@/lib/format-date';
import { cn } from '@/lib/utils';
import type { AdminUser, UserSort } from '../types';
import { PlanBadge, RoleBadge, StatusBadge, UserAvatar } from './UserBadges';
import { UserRowActions } from './UserRowActions';

const SKELETON_ROWS = 8;
const COLUMN_COUNT = 7;

interface UsersTableProps {
  users: AdminUser[] | undefined;
  // True only before the very first answer arrives (then we show skeleton rows).
  isLoading: boolean;
  // True while newer data loads behind the rows already shown.
  isRefreshing: boolean;
  sort: UserSort;
  onSortChange: (sort: UserSort) => void;
  timeZone: string;
  onView: (user: AdminUser) => void;
  onBlock: (user: AdminUser) => void;
  onUnblock: (user: AdminUser) => void;
  onClearFilters: () => void;
}

const headClass =
  'h-auto px-3 py-3.5 text-xs font-extrabold tracking-[0.04em] text-muted-foreground';

export function UsersTable({
  users,
  isLoading,
  isRefreshing,
  sort,
  onSortChange,
  timeZone,
  onView,
  onBlock,
  onUnblock,
  onClearFilters,
}: UsersTableProps) {
  return (
    <Table className="min-w-[860px] text-sm" aria-busy={isLoading || isRefreshing}>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className={headClass}>USER</TableHead>
          <TableHead className={headClass}>ROLE</TableHead>
          <TableHead className={headClass}>PLAN</TableHead>
          <SortableHead label="JOINED" field="createdAt" sort={sort} onSortChange={onSortChange} />
          <SortableHead
            label="LAST ACTIVE"
            field="lastLoginAt"
            sort={sort}
            onSortChange={onSortChange}
          />
          <TableHead className={headClass}>STATUS</TableHead>
          <TableHead className={headClass}>
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>

      <TableBody className={cn('transition-opacity', isRefreshing && 'opacity-60')}>
        {isLoading &&
          Array.from({ length: SKELETON_ROWS }, (_, index) => (
            <TableRow key={index} data-testid="skeleton-row" className="border-[#F0EDF9]">
              <TableCell className="px-3 py-3">
                <span className="flex items-center gap-2.5">
                  <Skeleton className="size-[34px] rounded-full" />
                  <span className="flex flex-col gap-1.5">
                    <Skeleton className="h-3.5 w-28" />
                    <Skeleton className="h-3 w-40" />
                  </span>
                </span>
              </TableCell>
              {Array.from({ length: COLUMN_COUNT - 1 }, (_, cell) => (
                <TableCell key={cell} className="px-3 py-3">
                  <Skeleton className="h-4 w-16" />
                </TableCell>
              ))}
            </TableRow>
          ))}

        {!isLoading && users?.length === 0 && (
          <TableRow className="hover:bg-transparent">
            <TableCell colSpan={COLUMN_COUNT} className="py-14">
              <div className="flex flex-col items-center gap-3 text-center">
                <span className="flex size-14 items-center justify-center rounded-[18px] bg-accent text-brand-dark">
                  <SearchXIcon className="size-7" aria-hidden="true" />
                </span>
                <p className="font-heading text-xl font-semibold">No users match these filters</p>
                <p className="text-muted-foreground">Try another search, or clear the filters.</p>
                <Button variant="outline" onClick={onClearFilters}>
                  Clear filters
                </Button>
              </div>
            </TableCell>
          </TableRow>
        )}

        {!isLoading &&
          users?.map((user) => (
            <TableRow key={user.id} className="border-[#F0EDF9]">
              <TableCell className="px-3 py-3">
                <span className="flex items-center gap-2.5">
                  <UserAvatar user={user} />
                  <span className="flex min-w-0 flex-col">
                    <span className="font-extrabold">{user.name}</span>
                    <span className="text-xs text-muted-foreground">{user.email}</span>
                  </span>
                </span>
              </TableCell>
              <TableCell className="px-3 py-3">
                <RoleBadge role={user.role} />
              </TableCell>
              <TableCell className="px-3 py-3">
                <PlanBadge planCode={user.planCode} />
              </TableCell>
              <TableCell className="px-3 py-3">{formatDate(user.createdAt, timeZone)}</TableCell>
              <TableCell className="px-3 py-3">
                {user.lastLoginAt ? (
                  formatDateTime(user.lastLoginAt, timeZone)
                ) : (
                  <span className="text-muted-foreground">Never</span>
                )}
              </TableCell>
              <TableCell className="px-3 py-3">
                <StatusBadge user={user} />
              </TableCell>
              <TableCell className="px-3 py-3 text-right">
                <UserRowActions
                  user={user}
                  onView={onView}
                  onBlock={onBlock}
                  onUnblock={onUnblock}
                />
              </TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

interface SortableHeadProps {
  label: string;
  field: 'createdAt' | 'lastLoginAt';
  sort: UserSort;
  onSortChange: (sort: UserSort) => void;
}

// A column header that sorts the list. First click: newest first; next click flips it.
function SortableHead({ label, field, sort, onSortChange }: SortableHeadProps) {
  const isDescending = sort === `-${field}`;
  const isAscending = sort === field;
  const isActive = isDescending || isAscending;
  const Icon = isDescending ? ArrowDownIcon : isAscending ? ArrowUpIcon : ArrowUpDownIcon;

  return (
    <TableHead
      className={headClass}
      // Tells screen readers which column the table is sorted by, and which way.
      aria-sort={isDescending ? 'descending' : isAscending ? 'ascending' : 'none'}
    >
      <button
        type="button"
        onClick={() => onSortChange(isDescending ? field : `-${field}`)}
        className={cn(
          'flex items-center gap-1 rounded-sm font-extrabold tracking-[0.04em] outline-none hover:text-brand-dark focus-visible:ring-3 focus-visible:ring-ring/50',
          isActive && 'text-brand-dark',
        )}
      >
        {label}
        <Icon className="size-3.5" strokeWidth={2.6} aria-hidden="true" />
      </button>
    </TableHead>
  );
}
