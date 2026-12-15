import { api, type ApiSuccess } from '@/lib/api';
import {
  PAGE_SIZE,
  type AdminUser,
  type AdminUserDetail,
  type ListUsersParams,
  type PageMeta,
} from './types';

// Every admin-users call. The hooks in hooks.ts wrap these in TanStack Query.

export async function listUsers(params: ListUsersParams) {
  const res = await api.get<ApiSuccess<AdminUser[]>>('/admin/users', {
    params: {
      page: params.page,
      limit: PAGE_SIZE,
      sort: params.sort,
      // undefined values are left out of the query string by axios
      search: params.search || undefined,
      role: params.role ?? undefined,
      status: params.status ?? undefined,
    },
  });
  // A paginated response keeps `meta` next to `data`.
  return { items: res.data.data, meta: res.data.meta as PageMeta };
}

export async function getUser(id: string) {
  const res = await api.get<ApiSuccess<{ user: AdminUserDetail }>>(`/admin/users/${id}`);
  return res.data.data.user;
}

export async function blockUser(input: { id: string; reason: string }) {
  const res = await api.patch<ApiSuccess<{ user: AdminUser }>>(`/admin/users/${input.id}/block`, {
    reason: input.reason,
  });
  return res.data.data.user;
}

export async function unblockUser(id: string) {
  const res = await api.patch<ApiSuccess<{ user: AdminUser }>>(`/admin/users/${id}/unblock`);
  return res.data.data.user;
}
