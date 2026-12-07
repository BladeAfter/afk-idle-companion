import { z } from "zod";

export const walletSecuritySchema = z.object({
  status: z.enum(["none", "verified", "conflict"]),
  sessionMatches: z.boolean(),
  withdrawalLockedUntil: z.string().nullable(),
  linkedAt: z.string().nullable(),
  changedAt: z.string().nullable(),
});
export type WalletSecurity = z.infer<typeof walletSecuritySchema>;
export const NO_WALLET: WalletSecurity = { status: "none", sessionMatches: false, withdrawalLockedUntil: null, linkedAt: null, changedAt: null };

const authorizedSchema = z.object({ raw: z.string(), display: z.string(), withdrawalLockedUntil: z.string().nullable() });
export function parseAuthorizedWallet(value: unknown) {
  return authorizedSchema.parse(value);
}
