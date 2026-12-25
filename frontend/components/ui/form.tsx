import { forwardRef, useId } from 'react';
import { cn } from '@/lib/cn';
import { labelize } from '@/lib/format';

const CONTROL =
  'block w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 shadow-sm ' +
  'placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 ' +
  'disabled:bg-slate-100 disabled:text-slate-500';

interface FieldProps {
  label: string;
  hint?: string;
  required?: boolean;
  className?: string;
  /** Receives the id to put on the control so the label points at it. */
  children: (id: string) => React.ReactNode;
}

export function Field({ label, hint, required, className, children }: FieldProps) {
  const id = useId();
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={id} className="block text-sm font-medium text-slate-700">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      {children(id)}
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return <input ref={ref} className={cn(CONTROL, 'h-10', className)} {...props} />;
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, rows = 4, ...props }, ref) {
    return <textarea ref={ref} rows={rows} className={cn(CONTROL, 'py-2', className)} {...props} />;
  },
);

/** A styled native select, for options that aren't enum values (e.g. records by id). */
export const SelectBase = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  function SelectBase({ className, ...props }, ref) {
    return <select ref={ref} className={cn(CONTROL, 'h-10 pr-8', className)} {...props} />;
  },
);

interface SelectProps<T extends string> extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> {
  options: readonly T[];
  value: T | '';
  onValueChange(value: T | ''): void;
  /** Adds an empty first option with this label, e.g. "All roles". */
  emptyLabel?: string;
}

/** A select over enum-like values, shown with readable labels. */
export function Select<T extends string>({
  options,
  value,
  onValueChange,
  emptyLabel,
  className,
  ...props
}: SelectProps<T>) {
  return (
    <SelectBase value={value} onChange={(event) => onValueChange(event.target.value as T | '')} className={className} {...props}>
      {emptyLabel !== undefined && <option value="">{emptyLabel}</option>}
      {options.map((option) => (
        <option key={option} value={option}>
          {labelize(option)}
        </option>
      ))}
    </SelectBase>
  );
}

interface CheckboxProps {
  label: string;
  checked: boolean;
  onCheckedChange(checked: boolean): void;
  hint?: string;
}

export function Checkbox({ label, checked, onCheckedChange, hint }: CheckboxProps) {
  return (
    <label className="flex cursor-pointer items-start gap-2 text-sm text-slate-700">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onCheckedChange(event.target.checked)}
        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
      />
      <span>
        {label}
        {hint && <span className="block text-xs text-slate-500">{hint}</span>}
      </span>
    </label>
  );
}

/** Responsive two-column grid for form fields. */
export function FormGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('grid gap-4 sm:grid-cols-2', className)}>{children}</div>;
}
