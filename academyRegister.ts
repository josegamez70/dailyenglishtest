export type AcademyRegisterCode =
  | 'ok'
  | 'already_academy'
  | 'student_linked'
  | 'not_allowed'
  | 'auth_required';

/** Who may become an academy from the academy sign-in. Existing owners and students are left unchanged. */
export function academyRegisterDecision(input: {
  userId: string | null;
  plan: string | null;
  billingProvider: string | null;
  ownsAcademy: boolean;
  studentMembership: boolean;
}): AcademyRegisterCode {
  if (!input.userId) return 'auth_required';
  if (input.ownsAcademy || input.plan === 'academy') return 'already_academy';
  if (input.studentMembership) return 'student_linked';
  if (input.plan === 'tester' || input.plan === 'pro') return 'not_allowed';
  if (input.billingProvider === 'stripe' || input.billingProvider === 'manual' || input.billingProvider === 'pilot') {
    return 'not_allowed';
  }
  if (input.plan != null && input.plan !== 'free') return 'not_allowed';
  return 'ok';
}

/** Smallest seat count the profile already allows. Billing is not involved. */
export const SELF_ACADEMY_SEATS = 20;
