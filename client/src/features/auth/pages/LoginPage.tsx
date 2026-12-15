import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Loader2Icon } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { AuthSplitLayout } from '@/components/layout/AuthSplitLayout';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { login, resendOtp } from '@/features/auth/api';
import { FormAlert } from '@/features/auth/components/FormAlert';
import { PasswordInput } from '@/features/auth/components/PasswordInput';
import { authInputClass, authLabelClass, authLinkClass } from '@/features/auth/components/styles';
import { loginSchema, type LoginValues } from '@/features/auth/schemas';
import { getErrorCode, getErrorMessage } from '@/lib/errors';
import { handleFormError } from '@/lib/form-errors';
import { homePathFor } from '@/lib/home-path';
import { useAuthStore } from '@/stores/auth.store';

// Matches docs/design/06-Login.html.
export function LoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((state) => state.setSession);
  // Set by the API interceptor when the server answers ACCOUNT_BLOCKED.
  const blockedReason = useAuthStore((state) => state.blockedReason);
  const clearBlockedReason = useAuthStore((state) => state.clearBlockedReason);
  const [wrongCredentials, setWrongCredentials] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', rememberMe: false },
  });

  const loginMutation = useMutation({
    mutationFn: login,
    onSuccess: ({ accessToken, user }) => {
      setSession(accessToken, user);
      navigate(homePathFor(user.role), { replace: true });
    },
    onError: async (err, values) => {
      switch (getErrorCode(err)) {
        case 'UNAUTHORIZED':
          setWrongCredentials(getErrorMessage(err));
          return;
        case 'ACCOUNT_BLOCKED':
          return; // the interceptor stored the reason; the alert below shows it
        case 'EMAIL_NOT_VERIFIED':
          // Send a fresh code. A cooldown error just means a recent code is still valid.
          await resendOtp({ email: values.email }).catch(() => undefined);
          navigate(`/verify-email?email=${encodeURIComponent(values.email)}`);
          return;
        default:
          handleFormError(err, setError, ['email', 'password']);
      }
    },
  });

  function onSubmit(values: LoginValues) {
    setWrongCredentials(null);
    clearBlockedReason();
    loginMutation.mutate(values);
  }

  const alertMessage = wrongCredentials ?? blockedReason;

  return (
    <AuthSplitLayout
      tone="purple"
      tagline="welcome back!"
      headline="Your classes, notes and boards are right where you left them."
      footer="Teach live. Keep every class."
    >
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="flex w-full max-w-[420px] flex-col gap-5"
      >
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[34px] font-semibold">Log in</h1>
          <p className="text-[15px] text-muted-foreground">
            New to Boardly?{' '}
            <Link to="/signup" className={authLinkClass}>
              Create an account
            </Link>
          </p>
        </div>

        {alertMessage && <FormAlert>{alertMessage}</FormAlert>}

        <Field data-invalid={!!errors.email}>
          <FieldLabel htmlFor="login-email" className={authLabelClass}>
            Email
          </FieldLabel>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            className={authInputClass}
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? 'login-email-error' : undefined}
            {...register('email')}
          />
          <FieldError id="login-email-error" errors={[errors.email]} />
        </Field>

        <Field data-invalid={!!errors.password}>
          <div className="flex items-center justify-between">
            <FieldLabel htmlFor="login-password" className={authLabelClass}>
              Password
            </FieldLabel>
            <Link to="/forgot-password" className={`${authLinkClass} text-[13px]`}>
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? 'login-password-error' : undefined}
            {...register('password')}
          />
          <FieldError id="login-password-error" errors={[errors.password]} />
        </Field>

        <label className="flex w-fit cursor-pointer items-center gap-2.5 text-sm font-bold">
          <input type="checkbox" className="size-[18px] accent-brand" {...register('rememberMe')} />
          Keep me logged in
        </label>

        <Button type="submit" size="xl" disabled={loginMutation.isPending}>
          {loginMutation.isPending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
          Log in
        </Button>

        <p className="text-center text-xs text-muted-foreground">
          By continuing you agree to our{' '}
          <a href="#terms" className={authLinkClass}>
            Terms
          </a>{' '}
          and{' '}
          <a href="#privacy" className={authLinkClass}>
            Privacy policy
          </a>
          .
        </p>
      </form>
    </AuthSplitLayout>
  );
}
