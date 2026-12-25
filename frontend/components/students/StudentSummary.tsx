import { FileText, Mail, Phone } from 'lucide-react';
import { labelize } from '@/lib/format';
import type { Student } from '@/lib/types';
import { DetailList, TagList } from '@/components/ui/layout';

/** A student's profile at a glance, for recruiters and admins. */
export function StudentSummary({ student }: { student: Student }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
        <a href={`mailto:${student.email}`} className="flex items-center gap-1.5 hover:text-brand-700">
          <Mail className="h-4 w-4 text-slate-400" />
          {student.email}
        </a>
        {student.phone && (
          <span className="flex items-center gap-1.5">
            <Phone className="h-4 w-4 text-slate-400" />
            {student.phone}
          </span>
        )}
        {student.resumeUrl && (
          <a href={student.resumeUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-brand-700 hover:underline">
            <FileText className="h-4 w-4" />
            Résumé
          </a>
        )}
      </div>
      <DetailList
        items={[
          ['Qualification', `${labelize(student.qualification)} · ${student.fieldOfStudy}`],
          ['CGPA', student.cgpa.toFixed(2)],
          ['Past internships', student.pastInternships],
          ['Preferred locations', student.locationPreference.join(', ') || '—'],
          ['Sector interests', student.sectorInterests.join(', ') || '—'],
          ['Languages', student.languages?.join(', ') || '—'],
        ]}
      />
      <div>
        <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">Skills</p>
        <TagList items={student.skills} tone="brand" />
      </div>
      {!!student.certifications?.length && (
        <div>
          <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">Certifications</p>
          <TagList items={student.certifications} />
        </div>
      )}
    </div>
  );
}
