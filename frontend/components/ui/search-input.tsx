import { Search } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Input } from './form';

interface SearchInputProps {
  label: string;
  placeholder: string;
  value: string;
  onValueChange(value: string): void;
  className?: string;
}

export function SearchInput({ label, placeholder, value, onValueChange, className }: SearchInputProps) {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <Input aria-label={label} placeholder={placeholder} value={value} onChange={(e) => onValueChange(e.target.value)} className="pl-9" />
    </div>
  );
}
