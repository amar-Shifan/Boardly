import { BanIcon, MoreHorizontalIcon, UnlockIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { AdminUser } from '../types';

interface UserRowActionsProps {
  user: AdminUser;
  onBlock: (user: AdminUser) => void;
  onUnblock: (user: AdminUser) => void;
}

// The "…" menu at the end of a row. The dialogs live on the page, so this only reports the choice.
export function UserRowActions({ user, onBlock, onUnblock }: UserRowActionsProps) {
  // The server refuses to block admins, so there is nothing to offer on their rows.
  if (user.role === 'admin') return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Actions for ${user.name}`}>
          <MoreHorizontalIcon aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {user.status === 'blocked' ? (
          <DropdownMenuItem onSelect={() => onUnblock(user)}>
            <UnlockIcon aria-hidden="true" />
            Unblock
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem variant="destructive" onSelect={() => onBlock(user)}>
            <BanIcon aria-hidden="true" />
            Block
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
