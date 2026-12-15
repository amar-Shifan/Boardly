import { Loader2Icon } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { showErrorToast } from '@/lib/toast';
import { useUnblockUser } from '../hooks';
import type { AdminUser } from '../types';

interface UnblockUserDialogProps {
  // The user to unblock, or null when the dialog is closed.
  user: AdminUser | null;
  onClose: () => void;
}

// A confirm step, so a mis-click in the menu can't unblock someone.
export function UnblockUserDialog({ user, onClose }: UnblockUserDialogProps) {
  const unblockMutation = useUnblockUser();

  function confirm() {
    if (!user) return;
    unblockMutation.mutate(user.id, {
      onSuccess: () => {
        toast.success(`${user.name} is unblocked`);
        onClose();
      },
      onError: showErrorToast,
    });
  }

  return (
    <AlertDialog open={user !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent className="rounded-[24px]">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-heading text-2xl font-semibold">
            Unblock {user?.name}?
          </AlertDialogTitle>
          <AlertDialogDescription className="text-[15px] text-ink-soft">
            They&apos;ll be able to log in again.
            {user?.blockReason && <> They were blocked for: &ldquo;{user.blockReason}&rdquo;.</>}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={unblockMutation.isPending}>Cancel</AlertDialogCancel>
          {/* A plain Button, not AlertDialogAction: that one closes the dialog at once,
              and we want it open (with a spinner) until the server has answered. */}
          <Button onClick={confirm} disabled={unblockMutation.isPending}>
            {unblockMutation.isPending && (
              <Loader2Icon className="animate-spin" aria-hidden="true" />
            )}
            Yes, unblock
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
