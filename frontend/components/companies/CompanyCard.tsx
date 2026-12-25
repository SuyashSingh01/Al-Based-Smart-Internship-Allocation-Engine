import Link from 'next/link';
import { BadgeCheck, Building2, MapPin } from 'lucide-react';
import type { Company } from '@/lib/types';

export function CompanyLogo({ company, size = 'md' }: { company: Company; size?: 'md' | 'lg' }) {
  const box = size === 'lg' ? 'h-14 w-14' : 'h-10 w-10';
  if (company.logoUrl) {
    // Logos are arbitrary external URLs, so next/image's domain allow-list doesn't fit.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={company.logoUrl} alt="" className={`${box} rounded-lg border border-slate-200 object-contain`} />;
  }
  return (
    <span className={`${box} flex items-center justify-center rounded-lg bg-brand-50 text-brand-600`}>
      <Building2 className="h-5 w-5" />
    </span>
  );
}

export function CompanyName({ company }: { company: Company }) {
  return (
    <span className="inline-flex items-center gap-1">
      {company.name}
      {company.isVerified && <BadgeCheck className="h-4 w-4 text-brand-600" aria-label="Verified" />}
    </span>
  );
}

export function CompanyCard({ company }: { company: Company }) {
  return (
    <Link
      href={`/companies/${company.id}`}
      className="flex h-full gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
    >
      <CompanyLogo company={company} />
      <div className="min-w-0">
        <p className="font-semibold text-slate-900">
          <CompanyName company={company} />
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-slate-500">
          {company.sector && <span>{company.sector}</span>}
          {company.headquartersLocation && (
            <span className="flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {company.headquartersLocation}
            </span>
          )}
        </p>
        {company.description && <p className="mt-2 line-clamp-2 text-sm text-slate-600">{company.description}</p>}
      </div>
    </Link>
  );
}
