export const AMBASSADOR_GOLD = 2000;
export const AMBASSADOR_HASHTAG = "#IdleMultiverse";
export function hasAmbassadorHashtag(first: string, last = ""): boolean {
  return `${first} ${last}`.toLowerCase().includes(AMBASSADOR_HASHTAG.toLowerCase());
}
export function ambassadorClaimId(date: Date): string {
  return `daily:${date.toISOString().slice(0, 10)}:daily-ambassador`;
}