import { CheckIcon, CircleIcon } from 'lucide-react';
import { PASSWORD_RULES } from '@/features/auth/schemas';
import { cn } from '@/lib/utils';

interface PasswordChecklistProps {
  password: string;
  // "list" shows every rule (signup); "summary" shows one line (reset), as in the designs.
  variant: 'list' | 'summary';
  // Lets the input point at this text with aria-describedby.
  id: string;
}

const BAR_COUNT = 4;

// Live feedback while typing, built from the same rules the schema checks.
export function PasswordChecklist({ password, variant, id }: PasswordChecklistProps) {
  const rules = PASSWORD_RULES.map((rule) => ({ label: rule.label, met: rule.test(password) }));
  const metCount = rules.filter((rule) => rule.met).length;
  const allMet = metCount === rules.length;
  // 5 rules shown on 4 bars: fill them in proportion.
  const filledBars = Math.round((metCount / rules.length) * BAR_COUNT);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-1.5" aria-hidden="true">
        {Array.from({ length: BAR_COUNT }, (_, index) => (
          <span
            key={index}
            className={cn(
              'h-1.5 flex-1 rounded-full',
              index < filledBars ? 'bg-mint' : 'bg-[#E7E3F5]',
            )}
          />
        ))}
      </div>

      {variant === 'list' ? (
        <ul id={id} className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[13px] font-bold">
          {rules.map((rule) => (
            <li
              key={rule.label}
              className={cn(
                'flex items-center gap-1.5',
                rule.met ? 'text-[#0F7A68]' : 'text-muted-foreground',
              )}
            >
              {rule.met ? (
                <CheckIcon className="size-4" strokeWidth={2.6} aria-hidden="true" />
              ) : (
                <CircleIcon className="size-4" strokeWidth={2.2} aria-hidden="true" />
              )}
              {rule.label}
              <span className="sr-only">{rule.met ? '(done)' : '(missing)'}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p
          id={id}
          className={cn(
            'text-[13px] font-extrabold',
            allMet ? 'text-[#0F7A68]' : 'text-muted-foreground',
          )}
        >
          {allMet
            ? `Strong password — all ${rules.length} rules met`
            : `${metCount} of ${rules.length} rules met: ${rules
                .filter((rule) => !rule.met)
                .map((rule) => rule.label.toLowerCase())
                .join(', ')} still needed`}
        </p>
      )}
    </div>
  );
}
