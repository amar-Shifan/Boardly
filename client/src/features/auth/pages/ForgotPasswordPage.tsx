import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { KeyRoundIcon, Loader2Icon } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { AuthCardLayout } from '@/components/layout/AuthCardLayout';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { forgotPassword } from '@/features/auth/api';
import { FormAlert } from '@/features/auth/components/FormAlert';
import { authInputClass, authLabelClass, authLinkClass } from '@/features/auth/components/styles';
import { forgotPasswordSchema } from '@/features/auth/schemas';
import { handleFormError } from '@/lib/form-errors';

// Matches docs/design/21-ForgotPassword.html.
export function ForgotPasswordPage() {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: '' } });

  const forgotMutation = useMutation({
    mutationFn: forgotPassword,
    onError: (err) => handleFormError(err, setError, ['email']),
  });

  return (
    <AuthCardLayout
      decorations={
        <>
          <span className="absolute -top-[70px] -right-[70px] size-[280px] rounded-full bg-coral-light" />
          <span className="absolute -bottom-[60px] left-[10%] size-[200px] -rotate-12 rounded-[56px] bg-yellow" />
        </>
      }
    >
      <span className="flex size-16 items-center justify-center rounded-[20px] bg-[#FFE9E3] text-[#B83A1F]">
        <KeyRoundIcon className="size-[30px]" aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-2">
        <h1 className="text-[30px] font-semibold">Forgot your password?</h1>
        <p className="text-[15px] leading-normal text-ink-soft">
          Enter your email and we&apos;ll send you a link to set a new one.
        </p>
      </div>

      <form
        onSubmit={handleSubmit((values) => forgotMutation.mutate(values))}
        noValidate
        className="flex flex-col gap-5"
      >
        <Field data-invalid={!!errors.email}>
          <FieldLabel htmlFor="forgot-email" className={authLabelClass}>
            Email
          </FieldLabel>
          <Input
            id="forgot-email"
            type="email"
            autoComplete="email"
            className={authInputClass}
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? 'forgot-email-error' : undefined}
            {...register('email')}
          />
          <FieldError id="forgot-email-error" errors={[errors.email]} />
        </Field>

        <Button type="submit" size="xl" disabled={forgotMutation.isPending}>
          {forgotMutation.isPending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
          Send reset link
        </Button>

        {/* The same words for every email, so this page can't reveal who has an account. */}
        {forgotMutation.isSuccess && (
          <FormAlert tone="success">
            If an account exists for this email, a reset link is on its way. It expires in 15
            minutes.
          </FormAlert>
        )}
      </form>

      <Link to="/login" className={`${authLinkClass} self-center text-sm`}>
        Back to log in
      </Link>
    </AuthCardLayout>
  );
}
