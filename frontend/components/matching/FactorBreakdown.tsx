import type { MatchExplanation, MatchScore } from '@/lib/types';
import { ScoreBar } from '@/components/ui/layout';

interface Factor {
  label: string;
  /** Weight in the fallback weighted sum (ML service defaults). */
  weight: string;
  score: keyof MatchScore;
  explanation: keyof MatchExplanation;
}

/** The ML service's 8 scoring factors, in weight order. */
const FACTORS: Factor[] = [
  { label: 'Skills', weight: '30%', score: 'skillScore', explanation: 'skills' },
  { label: 'Qualification', weight: '20%', score: 'qualificationScore', explanation: 'qualification' },
  { label: 'Location', weight: '12%', score: 'locationScore', explanation: 'location' },
  { label: 'Sector', weight: '12%', score: 'sectorScore', explanation: 'sector' },
  { label: 'Field of study', weight: '10%', score: 'fieldScore', explanation: 'field' },
  { label: 'Diversity', weight: '8%', score: 'diversityScore', explanation: 'diversity' },
  { label: 'Certifications', weight: '5%', score: 'certificationScore', explanation: 'certifications' },
  { label: 'Languages', weight: '3%', score: 'languageScore', explanation: 'languages' },
];

/** Why a student matched: each factor's score with the ML service's plain-text reason. */
export function FactorBreakdown({ match }: { match: MatchScore }) {
  return (
    <div className="space-y-2.5">
      {FACTORS.map((factor) => (
        <div key={factor.label} className="grid grid-cols-[7.5rem_1fr] items-center gap-x-3 gap-y-0.5 text-sm">
          <span className="text-slate-700">
            {factor.label} <span className="text-xs text-slate-400">{factor.weight}</span>
          </span>
          <ScoreBar value={match[factor.score] as number | null | undefined} />
          {match.explanation?.[factor.explanation] && (
            <span className="col-start-2 text-xs text-slate-500">{match.explanation[factor.explanation]}</span>
          )}
        </div>
      ))}
      {match.explanation?.ranker && (
        <p className="border-t border-slate-100 pt-2 text-xs text-slate-500">
          Overall score from the trained ranker: {match.explanation.ranker}
        </p>
      )}
    </div>
  );
}
