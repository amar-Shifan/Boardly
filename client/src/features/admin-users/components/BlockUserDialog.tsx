import { zodResolver } from '@hookform/resolvers/zod';
import { BanIcon, Loader2Icon } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { handleFormError } from '@/lib/form-errors';
import { cn } from '@/lib/utils';
import { useBlockUser } from '../hooks';
import { BLOCK_REASON_PRESETS, blockReasonSchema } from '../schemas';
import type { AdminUser } from '../types';

interface BlockUserDialogProps {
  // The user to block, or null when the dialog is closed.
  user: AdminUser | null;
  onClose: () => void;
}

// Matches docs/design/31-DialogBlockUser.html (with a free-text reason, as the spec asks).
export function BlockUserDialog({ user, onClose }: BlockUserDialogProps) {
  return (
    <Dialog open={user !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="gap-3.5 rounded-[24px] p-7 sm:max-w-[460px]">
        {/* key: a fresh, empty form for every user, never the previous user's reason */}
        {user && <BlockUserForm key={user.id} user={user} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function BlockUserForm({ user, onDone }: { user: AdminUser; onDone: () => void }) {
  const firstName = user.name.split(' ')[0];
  const blockMutation = useBlockUser();

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm({ resolver: zodResolver(blockReasonSchema), defaultValues: { reason: '' } });

  function onSubmit({ reason }: { reason: string }) {
    blockMutation.mutate(
      { id: user.id, reason },
      {
        onSuccess: () => {
          toast.success(`${user.name} is blocked`);
          onDone();
        },
        onError: (err) => handleFormError(err, setError, ['reason']),
      },
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-3.5">
      <span className="flex size-[52px] items-center justify-center rounded-2xl bg-[#FFEDEB] text-[#B4231F]">
        <BanIcon className="size-[26px]" aria-hidden="true" />
      </span>
      <DialogTitle className="font-heading text-2xl font-semibold">Block {user.name}?</DialogTitle>
      <DialogDescription className="text-[15px] leading-normal text-ink-soft">
        {firstName} will be logged out and can&apos;t start or join sessions. Their classrooms stay
        saved. You can unblock them anytime.
      </DialogDescription>

      <Field data-invalid={!!errors.reason}>
        <FieldLabel htmlFor="block-reason" className="text-sm font-extrabold">
          Reason
        </FieldLabel>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Common reasons">
          {BLOCK_REASON_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setValue('reason', preset, { shouldValidate: true })}
              className="rounded-full border-[1.5px] border-border px-3 py-1 text-[13px] font-bold outline-none hover:border-brand hover:text-brand-dark focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {preset}
            </button>
          ))}
        </div>
        <textarea
          id="block-reason"
          rows={3}
          maxLength={200}
          placeholder="Why is this account being blocked? The user will see this."
          aria-invalid={!!errors.reason}
          aria-describedby={errors.reason ? 'block-reason-error' : undefined}
          className={cn(
            'w-full resize-none rounded-lg border-[1.5px] border-input bg-transparent px-3 py-2.5 text-sm outline-none placeholder:text-muted-foreground',
            'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
            'aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20',
          )}
          {...register('reason')}
        />
        <FieldError id="block-reason-error" errors={[errors.reason]} />
      </Field>

      <div className="mt-1.5 flex gap-2.5">
        <Button
          type="button"
          variant="outline"
          className="h-12 flex-1 rounded-[14px] border-[1.5px] text-[15px] font-extrabold"
          onClick={onDone}
          disabled={blockMutation.isPending}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          className="h-12 flex-1 rounded-[14px] bg-destructive text-[15px] font-extrabold text-white hover:bg-destructive/90"
          disabled={blockMutation.isPending}
        >
          {blockMutation.isPending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
          Yes, block
        </Button>
      </div>
    </form>
  );
}
