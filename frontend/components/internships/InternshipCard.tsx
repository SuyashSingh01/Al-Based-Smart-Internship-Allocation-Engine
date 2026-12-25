import Link from 'next/link';
import { Building2, Clock, IndianRupee, MapPin, Users } from 'lucide-react';
import { formatStipend, seatsLeft } from '@/lib/format';
import type { Internship } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { TagList } from '@/components/ui/layout';

/** Short facts shown on cards and detail headers. */
export function InternshipMeta({ internship }: { internship: Internship }) {
  const left = seatsLeft(internship);
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
      <li className="flex items-center gap-1.5">
        <MapPin className="h-4 w-4 text-slate-400" />
        {internship.location}
      </li>
      <li className="flex items-center gap-1.5">
        <Clock className="h-4 w-4 text-slate-400" />
        {internship.durationMonths} {internship.durationMonths === 1 ? 'month' : 'months'}
      </li>
      <li className="flex items-center gap-1.5">
        <IndianRupee className="h-4 w-4 text-slate-400" />
        {formatStipend(internship.stipend)}
      </li>
      <li className="flex items-center gap-1.5">
        <Users className="h-4 w-4 text-slate-400" />
        {left} of {internship.capacity} seats left
      </li>
    </ul>
  );
}

export function InternshipAvailability({ internship }: { internship: Internship }) {
  if (!internship.isActive) return <Badge tone="gray">Closed</Badge>;
  if (seatsLeft(internship) === 0) return <Badge tone="red">Full</Badge>;
  return <Badge tone="green">Open</Badge>;
}

interface InternshipCardProps {
  internship: Internship;
  footer?: React.ReactNode;
}

export function InternshipCard({ internship, footer }: InternshipCardProps) {
  return (
    <article className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/internships/${internship.id}`} className="text-base font-semibold text-slate-900 hover:text-brand-700">
            {internship.title}
          </Link>
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-500">
            <Building2 className="h-4 w-4" />
            {internship.companyName}
            <span aria-hidden>·</span>
            {internship.sector}
          </p>
        </div>
        <InternshipAvailability internship={internship} />
      </div>
      <div className="mt-3">
        <InternshipMeta internship={internship} />
      </div>
      <p className="mt-3 line-clamp-2 text-sm text-slate-600">{internship.description}</p>
      <div className="mt-3">
        <TagList items={internship.requiredSkills} tone="brand" />
      </div>
      {footer && <div className="mt-auto pt-4">{footer}</div>}
    </article>
  );
}
