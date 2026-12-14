/** Shared plan ids / labels for admin UI and pricing. */

export const USER_PLANS = ["free", "pro", "team", "business"] as const;
export type UserPlanId = (typeof USER_PLANS)[number];

export const PLAN_LABELS: Record<UserPlanId, string> = {
  free: "Free",
  pro: "Pro",
  team: "Team",
  business: "Business",
};

export function isUserPlan(value: unknown): value is UserPlanId {
  return (USER_PLANS as readonly string[]).includes(value as string);
}
