import { registerEnumType } from '@nestjs/graphql';
import { DistrictType, SocialCategory } from '../../enums/student.enums';

/*
 * One place that defines the student groups used for fairness: which
 * attribute a policy reserves seats by, which groups can be reserved, and who
 * counts as under-represented. Scoring stats, allocation quotas and fairness
 * reports all import from here, so the definitions can't drift apart.
 */

/** The student attribute a reservation policy is defined on. Each one splits students into non-overlapping groups. */
export enum PolicyDimension {
  SOCIAL_CATEGORY = 'SOCIAL_CATEGORY',
  DISTRICT_TYPE = 'DISTRICT_TYPE',
}

registerEnumType(PolicyDimension, { name: 'PolicyDimension' });

/** Per dimension: the open (unreserved) group, and the groups seats can be reserved for. */
export const DIMENSION_GROUPS: Readonly<Record<PolicyDimension, { open: string; reservable: readonly string[] }>> = {
  [PolicyDimension.SOCIAL_CATEGORY]: {
    open: SocialCategory.GENERAL,
    reservable: [SocialCategory.SC, SocialCategory.ST, SocialCategory.OBC, SocialCategory.EWS],
  },
  [PolicyDimension.DISTRICT_TYPE]: {
    open: DistrictType.URBAN,
    reservable: [DistrictType.RURAL, DistrictType.ASPIRATIONAL],
  },
};

/** The fairness-relevant attributes of a student (or a snapshot of them). */
export interface GroupAttributes {
  socialCategory?: SocialCategory | null;
  districtType?: DistrictType | null;
}

/** The student's group on a dimension, or undefined if unknown. */
export function groupOf(student: GroupAttributes, dimension: PolicyDimension): string | undefined {
  const value = dimension === PolicyDimension.SOCIAL_CATEGORY ? student.socialCategory : student.districtType;
  return value ?? undefined;
}

export const UNDERREPRESENTED_CATEGORIES: readonly SocialCategory[] = [SocialCategory.SC, SocialCategory.ST, SocialCategory.OBC];
export const UNDERREPRESENTED_DISTRICTS: readonly DistrictType[] = [DistrictType.RURAL, DistrictType.ASPIRATIONAL];

/** SC/ST/OBC, or from a rural or aspirational district. */
export function isUnderrepresented(student: GroupAttributes): boolean {
  return (
    (!!student.socialCategory && UNDERREPRESENTED_CATEGORIES.includes(student.socialCategory)) ||
    (!!student.districtType && UNDERREPRESENTED_DISTRICTS.includes(student.districtType))
  );
}
