import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Loader2Icon } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { AuthCardLayout } from '@/components/layout/AuthCardLayout';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { resetPassword } from '@/features/auth/api';
import { FormAlert } from '@/features/auth/components/FormAlert';
import { PasswordChecklist } from '@/features/auth/components/PasswordChecklist';
import { PasswordInput } from '@/features/auth/components/PasswordInput';
import { authLabelClass, authLinkClass } from '@/features/auth/components/styles';
import { resetPasswordSchema } from '@/features/auth/schemas';
import { getErrorCode, getErrorMessage } from '@/lib/errors';
import { handleFormError } from '@/lib/form-errors';

const decorations = (
  <>
    <span className="absolute -top-[70px] -left-[70px] size-[280px] rounded-full bg-mint-light" />
    <span className="absolute right-[8%] -bottom-[60px] size-[200px] rotate-12 rounded-[56px] bg-brand" />
  </>
);

// Matches docs/design/22-ResetPassword.html. The token arrives in the emailed link.
export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const navigate = useNavigate();
  // Set when the server says the link is used, expired or unknown.
  const [invalidLinkMessage, setInvalidLinkMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });
  const password = useWatch({ control, name: 'password' });

  const resetMutation = useMutation({
    mutationFn: resetPassword,
    onSuccess: ({ message }) => {
      toast.success(message);
      navigate('/login', { replace: true });
    },
    onError: (err) => {
      if (getErrorCode(err) === 'OTP_INVALID') {
        setInvalidLinkMessage(getErrorMessage(err));
        return;
      }
      handleFormError(err, setError, ['password']);
    },
  });

  if (!token || invalidLinkMessage) {
    return (
      <AuthCardLayout decorations={decorations}>
        <h1 className="text-[30px] font-semibold">Set a new password</h1>
        <FormAlert>{invalidLinkMessage ?? 'This reset link is invalid or has expired'}</FormAlert>
        <Button asChild size="xl">
          <Link to="/forgot-password">Request a new link</Link>
        </Button>
        <Link to="/login" className={`${authLinkClass} self-center text-sm`}>
          Back to log in
        </Link>
      </AuthCardLayout>
    );
  }

  return (
    <AuthCardLayout decorations={decorations} className="gap-[18px]">
      <h1 className="text-[30px] font-semibold">Set a new password</h1>

      <form
        onSubmit={handleSubmit((values) =>
          resetMutation.mutate({ token, password: values.password }),
        )}
        noValidate
        className="flex flex-col gap-[18px]"
      >
        <Field data-invalid={!!errors.password}>
          <FieldLabel htmlFor="rp-password" className={authLabelClass}>
            New password
          </FieldLabel>
          <PasswordInput
            id="rp-password"
            autoComplete="new-password"
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? 'rp-password-error rp-rules' : 'rp-rules'}
            {...register('password')}
          />
          <PasswordChecklist id="rp-rules" password={password} variant="summary" />
          <FieldError id="rp-password-error" errors={[errors.password]} />
        </Field>

        <Field data-invalid={!!errors.confirmPassword}>
          <FieldLabel htmlFor="rp-confirm" className={authLabelClass}>
            Confirm new password
          </FieldLabel>
          <PasswordInput
            id="rp-confirm"
            autoComplete="new-password"
            aria-invalid={!!errors.confirmPassword}
            aria-describedby={errors.confirmPassword ? 'rp-confirm-error' : undefined}
            {...register('confirmPassword')}
          />
          <FieldError id="rp-confirm-error" errors={[errors.confirmPassword]} />
        </Field>

        <Button type="submit" size="xl" disabled={resetMutation.isPending}>
          {resetMutation.isPending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
          Save new password
        </Button>
      </form>

      <p className="text-center text-[13px] text-muted-foreground">
        You&apos;ll be logged out on other devices.
      </p>
    </AuthCardLayout>
  );
}
