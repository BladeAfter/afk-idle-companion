export const WITHDRAWAL_OPEN_STATUSES = ["pending", "processing", "reviewing", "approved", "awaiting_payment"] as const;
export const WITHDRAWAL_STATUSES = [...WITHDRAWAL_OPEN_STATUSES, "paid", "confirmed", "rejected", "failed", "cancelled"] as const;

export function withdrawalDisplayStatus(status: string) {
  if (status === "confirmed") return "paid";
  if (status === "failed") return "rejected";
  return WITHDRAWAL_STATUSES.includes(status as (typeof WITHDRAWAL_STATUSES)[number]) ? status : "pending";
}

export function tonTransferLink(address: string, netNano: bigint | number | string, reference: string) {
  return `ton://transfer/${address}?amount=${BigInt(netNano)}&text=${encodeURIComponent(reference)}`;
}
