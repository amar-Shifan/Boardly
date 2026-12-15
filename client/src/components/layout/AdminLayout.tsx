import { useMutation } from '@tanstack/react-query';
import {
  CalendarDaysIcon,
  CreditCardIcon,
  LayersIcon,
  LayoutGridIcon,
  Loader2Icon,
  LogOutIcon,
  MessagesSquareIcon,
  UsersIcon,
  type LucideIcon,
} from 'lucide-react';
import { NavLink, Outlet } from 'react-router';
import { Logo } from '@/components/Logo';
import { logout } from '@/features/auth/api';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';

interface NavItem {
  label: string;
  icon: LucideIcon;
  // Only pages that exist get a path; the rest show as "Soon".
  to?: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Overview', icon: LayoutGridIcon },
  { label: 'Users', icon: UsersIcon, to: '/admin/users' },
  { label: 'Interviews', icon: MessagesSquareIcon },
  { label: 'Transactions', icon: CreditCardIcon },
  { label: 'Plans', icon: LayersIcon },
  { label: 'Meetings', icon: CalendarDaysIcon },
];

const itemClass =
  'flex items-center gap-3 rounded-lg px-3 py-[11px] text-[15px] font-bold outline-none focus-visible:ring-3 focus-visible:ring-white/50';

// Dark sidebar + page area, from docs/design/14-AdminUsers.html and 30-AdminUsersPage.html.
export function AdminLayout() {
  const user = useAuthStore((state) => state.user);
  // logout() clears the session; ProtectedRoute then redirects to /login.
  const logoutMutation = useMutation({ mutationFn: logout });

  return (
    <div className="flex min-h-svh flex-col bg-canvas md:flex-row">
      {/* The dark column runs the full page height; the nav inside stays in view while scrolling. */}
      <div className="bg-ink md:w-[248px] md:flex-none">
        <nav
          aria-label="Admin"
          className="flex flex-col gap-6 px-4 py-6 text-white md:sticky md:top-0 md:h-svh"
        >
          <span className="flex items-center gap-2.5 px-2">
            <Logo onDark />
            <span className="rounded-full bg-yellow px-2 py-[3px] text-[11px] font-extrabold text-ink">
              ADMIN
            </span>
          </span>

          <ul className="flex flex-col gap-1">
            {NAV_ITEMS.map(({ label, icon: Icon, to }) => (
              <li key={label}>
                {to ? (
                  <NavLink
                    to={to}
                    // NavLink adds aria-current="page" itself when the URL matches.
                    className={({ isActive }) =>
                      cn(
                        itemClass,
                        isActive
                          ? 'bg-[#3B2F8F] font-extrabold text-white'
                          : 'text-[#D9D3F0] hover:bg-white/10',
                      )
                    }
                  >
                    <Icon className="size-5" aria-hidden="true" />
                    {label}
                  </NavLink>
                ) : (
                  <span aria-disabled="true" className={cn(itemClass, 'text-[#D9D3F0]/50')}>
                    <Icon className="size-5" aria-hidden="true" />
                    {label}
                    <span className="ml-auto rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-extrabold">
                      Soon
                    </span>
                  </span>
                )}
              </li>
            ))}
          </ul>

          <div className="mt-auto flex items-center gap-3 border-t border-white/10 px-2 pt-4">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-extrabold">{user?.name}</span>
              <span className="block truncate text-xs text-[#D9D3F0]">{user?.email}</span>
            </span>
            <button
              type="button"
              onClick={() => logoutMutation.mutate()}
              disabled={logoutMutation.isPending}
              aria-label="Log out"
              className="flex size-9 items-center justify-center rounded-lg text-[#D9D3F0] outline-none hover:bg-white/10 hover:text-white focus-visible:ring-3 focus-visible:ring-white/50 disabled:opacity-50"
            >
              {logoutMutation.isPending ? (
                <Loader2Icon className="size-5 animate-spin" aria-hidden="true" />
              ) : (
                <LogOutIcon className="size-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </nav>
      </div>

      <main className="flex min-w-0 flex-1 flex-col gap-[22px] px-6 pt-8 pb-12 md:px-10">
        <Outlet />
      </main>
    </div>
  );
}
