import { useMutation } from '@tanstack/react-query';
import { REGEXP_ONLY_DIGITS } from 'input-otp';
import { Loader2Icon, MailIcon } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { AuthCardLayout } from '@/components/layout/AuthCardLayout';
import { Button } from '@/components/ui/button';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { resendOtp, verifyEmail } from '@/features/auth/api';
import { authLinkClass } from '@/features/auth/components/styles';
import { getApiError, getErrorCode, getErrorMessage } from '@/lib/errors';
import { homePathFor } from '@/lib/home-path';
import { showErrorToast } from '@/lib/toast';
import { useAuthStore } from '@/stores/auth.store';

const CODE_LENGTH = 6;
// The server allows one new code per minute.
const RESEND_COOLDOWN_SECONDS = 60;

function formatCountdown(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

// Matches docs/design/08-Otp.html.
export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const email = searchParams.get('email') ?? '';
  const navigate = useNavigate();
  const setSession = useAuthStore((state) => state.setSession);

  const [code, setCode] = useState('');
  // Shown under the boxes, e.g. "Wrong code. 4 attempts left" (the server counts the attempts).
  const [codeError, setCodeError] = useState<string | null>(null);
  // Signup or login has just sent a code, so the countdown starts straight away.
  const [secondsLeft, setSecondsLeft] = useState(RESEND_COOLDOWN_SECONDS);

  // Tick once a second until 0. Each tick schedules the next one.
  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const verifyMutation = useMutation({
    mutationFn: verifyEmail,
    onSuccess: ({ accessToken, user }) => {
      setSession(accessToken, user);
      navigate(homePathFor(user.role), { replace: true });
    },
    onError: (err) => {
      const errorCode = getErrorCode(err);
      if (errorCode === 'OTP_INVALID' || errorCode === 'RATE_LIMITED') {
        setCodeError(getErrorMessage(err));
        setCode(''); // ready for the next try
        return;
      }
      showErrorToast(err);
    },
  });

  const resendMutation = useMutation({
    mutationFn: resendOtp,
    onSuccess: () => {
      toast.success('A new code is on its way');
      setCodeError(null);
      setCode('');
      setSecondsLeft(RESEND_COOLDOWN_SECONDS);
    },
    onError: (err) => {
      // Too soon: the server says how long to wait, so restart the countdown from that.
      if (getErrorCode(err) === 'RATE_LIMITED') {
        setSecondsLeft(getApiError(err)?.retryAfter ?? RESEND_COOLDOWN_SECONDS);
      }
      showErrorToast(err);
    },
  });

  // Without an email there is nothing to verify (e.g. the URL was typed by hand).
  if (!email) return <Navigate to="/signup" replace />;

  function submitCode(value: string) {
    setCodeError(null);
    verifyMutation.mutate({ email, code: value });
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (code.length === CODE_LENGTH) submitCode(code);
  }

  return (
    <AuthCardLayout
      className="max-w-[480px] items-center text-center"
      decorations={
        <>
          <span className="absolute -top-20 -left-20 size-[280px] rounded-full bg-yellow" />
          <span className="absolute -right-[60px] -bottom-[60px] size-[240px] rotate-[18deg] rounded-[64px] bg-coral-light" />
          <span className="absolute top-[14%] right-[18%] size-14 rounded-full bg-mint-light" />
        </>
      }
    >
      <span className="flex size-[72px] items-center justify-center rounded-[22px] bg-accent text-brand-dark">
        <MailIcon className="size-[34px]" aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-2">
        <h1 className="text-[30px] font-semibold">Check your email</h1>
        <p className="text-[15px] leading-normal text-ink-soft">
          We sent a 6-digit code to <b className="break-all text-ink">{email}</b>
        </p>
      </div>

      <form onSubmit={onSubmit} className="flex w-full flex-col items-center gap-5">
        <div className="flex flex-col items-center gap-2">
          {/* Handles typing, pasting the whole code, and one-time-code autofill. */}
          <InputOTP
            maxLength={CODE_LENGTH}
            pattern={REGEXP_ONLY_DIGITS}
            value={code}
            onChange={setCode}
            onComplete={submitCode}
            disabled={verifyMutation.isPending}
            autoFocus
            aria-label="Verification code"
            aria-invalid={!!codeError}
            aria-describedby={codeError ? 'otp-error' : undefined}
          >
            <InputOTPGroup className="gap-2 sm:gap-2.5">
              {Array.from({ length: CODE_LENGTH }, (_, index) => (
                <InputOTPSlot
                  key={index}
                  index={index}
                  className="h-[62px] w-11 rounded-[14px] border-2 font-heading text-[26px] font-semibold first:rounded-[14px] first:border-l-2 last:rounded-[14px] data-[active=true]:border-brand data-[active=true]:bg-[#F4F1FF] sm:w-[52px]"
                />
              ))}
            </InputOTPGroup>
          </InputOTP>
          {codeError && (
            <p id="otp-error" role="alert" className="text-[13px] font-bold text-destructive">
              {codeError}
            </p>
          )}
        </div>

        <Button
          type="submit"
          size="xl"
          className="w-full"
          disabled={code.length !== CODE_LENGTH || verifyMutation.isPending}
        >
          {verifyMutation.isPending && <Loader2Icon className="animate-spin" aria-hidden="true" />}
          Verify and continue
        </Button>
      </form>

      <p className="text-sm text-muted-foreground">
        Didn&apos;t get it?{' '}
        {secondsLeft > 0 ? (
          <span className="font-extrabold text-ink-soft">
            Resend in {formatCountdown(secondsLeft)}
          </span>
        ) : (
          <button
            type="button"
            onClick={() => resendMutation.mutate({ email })}
            disabled={resendMutation.isPending}
            className={`${authLinkClass} disabled:opacity-50`}
          >
            {resendMutation.isPending ? 'Sending…' : 'Resend code'}
          </button>
        )}
      </p>
      <Link to="/signup" className={`${authLinkClass} text-sm`}>
        Change email address
      </Link>
    </AuthCardLayout>
  );
}
