import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import type { AdminUser } from '../types';

const pillClass = 'inline-flex rounded-full px-2.5 py-[5px] text-xs font-extrabold';

const ROLE_STYLES: Record<AdminUser['role'], { label: string; className: string }> = {
  tutor: { label: 'Tutor', className: 'bg-[#EEEAFE] text-brand-dark' },
  student: { label: 'Student', className: 'bg-[#E3F4FF] text-[#1D5F8A]' },
  admin: { label: 'Admin', className: 'bg-[#FFF3C4] text-[#7A5B00]' },
};

export function RoleBadge({ role }: { role: AdminUser['role'] }) {
  const style = ROLE_STYLES[role];
  return <span className={cn(pillClass, style.className)}>{style.label}</span>;
}

export function StatusBadge({ user }: { user: AdminUser }) {
  if (user.status === 'blocked') {
    return (
      <span
        className={cn(pillClass, 'bg-[#FFEDEB] text-[#A11D1A]')}
        title={user.blockReason ? `Reason: ${user.blockReason}` : undefined}
      >
        Blocked
      </span>
    );
  }
  return <span className={cn(pillClass, 'bg-[#DDF7F1] text-[#0F7A68]')}>Active</span>;
}

export function PlanBadge({ planCode }: { planCode: AdminUser['planCode'] }) {
  if (planCode === 'pro') {
    return <span className={cn(pillClass, 'bg-[#EEEAFE] text-brand-dark')}>Pro</span>;
  }
  return <span className="text-ink-soft">Free</span>;
}

// The playful avatar colours from the design. The same user always gets the same colour.
const AVATAR_COLOURS = ['#FFB8D9', '#FF8A6B', '#8FD0FF', '#FFD449', '#3DD6B5', '#C9B8FF'];

function colourFor(id: string): string {
  let sum = 0;
  for (const char of id) sum += char.charCodeAt(0);
  return AVATAR_COLOURS[sum % AVATAR_COLOURS.length];
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? '') : '';
  return (first + last).toUpperCase();
}

export function UserAvatar({ user, className }: { user: AdminUser; className?: string }) {
  return (
    <Avatar className={cn('size-[34px]', className)}>
      {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt="" />}
      <AvatarFallback
        className="text-xs font-extrabold text-ink"
        style={{ backgroundColor: colourFor(user.id) }}
      >
        {initialsOf(user.name)}
      </AvatarFallback>
    </Avatar>
  );
}
