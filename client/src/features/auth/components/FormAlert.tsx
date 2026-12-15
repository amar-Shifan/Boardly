import { CheckIcon, CircleAlertIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface FormAlertProps {
  tone?: 'error' | 'success';
  children: ReactNode;
}

// The rounded message box from the designs: red for errors, mint for "done".
export function FormAlert({ tone = 'error', children }: FormAlertProps) {
  const isError = tone === 'error';
  const Icon = isError ? CircleAlertIcon : CheckIcon;

  return (
    <div
      // alert = read out immediately; status = read out politely.
      role={isError ? 'alert' : 'status'}
      className={cn(
        'flex gap-2.5 rounded-lg px-3.5 py-3 text-left text-sm leading-snug font-bold',
        isError ? 'bg-[#FFEDEB] text-[#A11D1A]' : 'bg-[#DDF7F1] text-[#0B5A4D]',
      )}
    >
      <Icon className="mt-px size-[18px] flex-none" aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}
