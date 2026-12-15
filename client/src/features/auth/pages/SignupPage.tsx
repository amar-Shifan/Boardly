import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Loader2Icon } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { AuthSplitLayout } from '@/components/layout/AuthSplitLayout';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { register as registerAccount } from '@/features/auth/api';
import { PasswordChecklist } from '@/features/auth/components/PasswordChecklist';
import { PasswordInput } from '@/features/auth/components/PasswordInput';
import { authInputClass, authLabelClass, authLinkClass } from '@/features/auth/components/styles';
import { signupSchema, type SignupValues } from '@/features/auth/schemas';
import { getErrorCode, getErrorMessage } from '@/lib/errors';
import { handleFormError } from '@/lib/form-errors';

const ROLE_OPTIONS = [
  { value: 'tutor', label: 'A tutor' },
  { value: 'student', label: 'A student' },
] as const;

// Matches docs/design/07-Signup.html.
export function SignupPage() {
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
      role: 'tutor' as const,
      acceptTerms: false,
    },
  });
  // Re-renders on every keystroke in the password field, which drives the live checklist.
  const password = useWatch({ control, name: 'password' });

  const signupMutation = useMutation({
    mutationFn: registerAccount,
    onSuccess: ({ user }) => {
      navigate(`/verify-email?email=${encodeURIComponent(user.email)}`);
    },
    onError: (err) => {
      if (getErrorCode(err) === 'CONFLICT') {
        setError('email', { type: 'server', message: getErrorMessage(err) }, { shouldFocus: true });
        return;
      }
      handleFormError(err, setError, ['name', 'email', 'password', 'role', 'acceptTerms']);
    },
  });

  function onSubmit(values: SignupValues) {
    // confirmPassword is only for the user; the server doesn't take it.
    const { confirmPassword: _confirmPassword, ...account } = values;
    signupMutation.mutate({
      ...account,
      acceptTerms: true, // the schema only lets us get here when the box is ticked
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
  }

  return (
    <AuthSplitLayout
      tone="yellow"
      tagline="let's get started"
      headline="Set up your first classroom in two minutes."
      footer="Free plan, no card needed."
    >
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="flex w-full max-w-[440px] flex-col gap-[18px]"
      >
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[34px] font-semibold">Create your account</h1>
          <p className="text-[15px] text-muted-foreground">
            Already have one?{' '}
            <Link to="/login" className={authLinkClass}>
              Log in
            </Link>
          </p>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-extrabold">I am joining as</legend>
          <div className="flex gap-3">
            {ROLE_OPTIONS.map((option) => (
              <label
                key={option.value}
                className="flex flex-1 cursor-pointer items-center gap-2.5 rounded-[14px] border-[1.5px] border-border p-3.5 text-[15px] font-extrabold has-checked:border-2 has-checked:border-brand has-checked:bg-[#F4F1FF] has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
              >
                <input
                  type="radio"
                  value={option.value}
                  className="size-[18px] accent-brand outline-none"
                  {...register('role')}
                />
                {option.label}
              </label>
            ))}
          </div>
          <FieldError errors={[errors.role]} />
        </fieldset>

        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor="su-name" className={authLabelClass}>
            Full name
          </FieldLabel>
          <Input
            id="su-name"
            autoComplete="name"
            className={authInputClass}
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? 'su-name-error' : undefined}
            {...register('name')}
          />
          <FieldError id="su-name-error" errors={[errors.name]} />
        </Field>

        <Field data-invalid={!!errors.email}>
          <FieldLabel htmlFor="su-email" className={authLabelClass}>
            Email
          </FieldLabel>
          <Input
            id="su-email"
            type="email"
            autoComplete="email"
            className={authInputClass}
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? 'su-email-error' : undefined}
            {...register('email')}
          />
          <FieldError id="su-email-error" errors={[errors.email]} />
        </Field>

        <Field data-invalid={!!errors.password}>
          <FieldLabel htmlFor="su-password" className={authLabelClass}>
            Password
          </FieldLabel>
          <PasswordInput
            id="su-password"
            autoComplete="new-password"
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? 'su-password-error su-rules' : 'su-rules'}
            {...register('password')}
          />
          <PasswordChecklist id="su-rules" password={password} variant="list" />
          <FieldError id="su-password-error" errors={[errors.password]} />
        </Field>

        <Field data-invalid={!!errors.confirmPassword}>
          <FieldLabel htmlFor="su-confirm" className={authLabelClass}>
            Confirm password
          </FieldLabel>
          <PasswordInput
            id="su-confirm"
            autoComplete="new-password"
            placeholder="Type it again"
            aria-invalid={!!errors.confirmPassword}
            aria-describedby={errors.confirmPassword ? 'su-confirm-error' : undefined}
            {...register('confirmPassword')}
          />
          <FieldError id="su-confirm-error" errors={[errors.confirmPassword]} />
        </Field>

        <div className="flex flex-col gap-2">
          <label className="flex cursor-pointer items-start gap-2.5 text-sm leading-[1.4]">
            <input
              type="checkbox"
              className="mt-px size-[18px] flex-none accent-brand"
              aria-invalid={!!errors.acceptTerms}
              aria-describedby={errors.acceptTerms ? 'su-terms-error' : undefined}
              {...register('acceptTerms')}
            />
            <span>
              I agree to the{' '}
              <a href="#terms" className={authLinkClass}>
                Terms of service
              </a>{' '}
              and{' '}
              <a href="#privacy" className={authLinkClass}>
                Privacy policy
              </a>
            </span>
          </label>
          <FieldError id="su-terms-error" errors={[errors.acceptTerms]} />
        </div>

        <Button type="submit" size="xl" disabled={signupMutation.isPending}>
          {signupMutation.isPending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
          Create account
        </Button>
      </form>
    </AuthSplitLayout>
  );
}
