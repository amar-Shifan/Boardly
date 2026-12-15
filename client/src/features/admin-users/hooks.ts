import {
  keepPreviousData,
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { blockUser, getUser, listUsers, unblockUser } from './api';
import { DEFAULT_SORT, USER_ROLES, USER_SORTS, USER_STATUSES, type ListUsersParams } from './types';

const ADMIN_USERS_KEY = 'admin-users';

/** The table's data. The params are part of the key, so each filter/page combination is cached. */
export function useAdminUsers(params: ListUsersParams) {
  return useQuery({
    queryKey: [ADMIN_USERS_KEY, params],
    queryFn: () => listUsers(params),
    // While the next page loads, keep showing the current one instead of flashing a loader.
    placeholderData: keepPreviousData,
  });
}

/**
 * One user's details, for the side sheet. The key starts with ADMIN_USERS_KEY, so a block or
 * unblock refreshes the open sheet too. skipToken = "don't fetch" while no user is chosen.
 */
export function useAdminUser(id: string | null) {
  return useQuery({
    queryKey: [ADMIN_USERS_KEY, 'detail', id],
    queryFn: id ? () => getUser(id) : skipToken,
  });
}

/** After a block or unblock, every cached list and detail may be out of date: refetch them. */
function useInvalidateUsers() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: [ADMIN_USERS_KEY] });
}

export function useBlockUser() {
  const invalidate = useInvalidateUsers();
  return useMutation({ mutationFn: blockUser, onSuccess: invalidate });
}

export function useUnblockUser() {
  const invalidate = useInvalidateUsers();
  return useMutation({ mutationFn: unblockUser, onSuccess: invalidate });
}

// ---- Filters in the URL ----

function oneOf<T extends string>(value: string | null, allowed: readonly T[]): T | null {
  return allowed.find((item) => item === value) ?? null;
}

/**
 * Reads the filters from the URL (?page=&search=&role=&status=&sort=) and writes them back.
 * The URL is the only copy, so reload, share-a-link and back/forward all just work.
 * Anything missing or invalid falls back to a default instead of breaking the page.
 */
export function useUserListParams() {
  const [searchParams, setSearchParams] = useSearchParams();

  const pageNumber = Number(searchParams.get('page'));
  const params: ListUsersParams = {
    page: Number.isInteger(pageNumber) && pageNumber >= 1 ? pageNumber : 1,
    search: searchParams.get('search') ?? '',
    role: oneOf(searchParams.get('role'), USER_ROLES),
    status: oneOf(searchParams.get('status'), USER_STATUSES),
    sort: oneOf(searchParams.get('sort'), USER_SORTS) ?? DEFAULT_SORT,
  };

  function setParams(patch: Partial<ListUsersParams>, options: { replace?: boolean } = {}) {
    const next = { ...params, ...patch };
    // New filters, search or sort give a different list: start again from page 1.
    if (!('page' in patch)) next.page = 1;

    // Only non-default values go in the URL, so it stays short and readable.
    const query = new URLSearchParams();
    if (next.page > 1) query.set('page', String(next.page));
    if (next.search) query.set('search', next.search);
    if (next.role) query.set('role', next.role);
    if (next.status) query.set('status', next.status);
    if (next.sort !== DEFAULT_SORT) query.set('sort', next.sort);
    setSearchParams(query, { replace: options.replace });
  }

  return { params, setParams };
}
