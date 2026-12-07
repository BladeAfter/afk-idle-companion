import { afterEach, describe, expect, it, vi } from "vitest";
import { Address } from "@ton/core";
import { GAME_HOT_WALLET_ADDRESS } from "./ton";
import { verifyWithdrawalPayment } from "./wallet.server";

const destination = Address.parse(GAME_HOT_WALLET_ADDRESS).toString({ bounceable: true });
const source = GAME_HOT_WALLET_ADDRESS;
const hash = "dGVzdC1oYXNoLXdpdGgtZXhhY3Qtb24tY2hhaW4tcHJvb2Y";
const createdAt = "2026-12-07T00:00:00.000Z";
const baseTx = {
  transaction_id: { lt: "1", hash }, utime: Math.floor(Date.parse(createdAt) / 1000) + 10,
  description: { aborted: false, compute_ph: { success: true }, action: { success: true } },
  in_msg: { source, destination, value: "900000000", message: "IM-WD-TEST" }, out_msgs: [],
};
function respond(tx: unknown) {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ ok: true, result: [tx] }), { status: 200 })));
}
const input = { destination, netNano: 900_000_000n, createdAt, txHash: hash };
afterEach(() => vi.unstubAllGlobals());

describe("on-chain withdrawal payment verification", () => {
  it("accepts an exact successful native TON transfer after the request", async () => {
    respond(baseTx);
    await expect(verifyWithdrawalPayment(input)).resolves.toMatchObject({ hash, value: "900000000" });
  });
  it("rejects an incorrect net amount", async () => {
    respond({ ...baseTx, in_msg: { ...baseTx.in_msg, value: "899999999" } });
    await expect(verifyWithdrawalPayment(input)).rejects.toThrow("PAYOUT_AMOUNT_MISMATCH");
  });
  it("rejects a different destination", async () => {
    const other = `0:${"1".repeat(64)}`;
    respond({ ...baseTx, in_msg: { ...baseTx.in_msg, destination: other } });
    await expect(verifyWithdrawalPayment(input)).rejects.toThrow("PAYOUT_DESTINATION_MISMATCH");
  });
  it("rejects failed or returned transactions", async () => {
    respond({ ...baseTx, description: { ...baseTx.description, aborted: true } });
    await expect(verifyWithdrawalPayment(input)).rejects.toThrow("PAYOUT_FAILED_ONCHAIN");
  });
  it("rejects a transfer older than the request", async () => {
    respond({ ...baseTx, utime: Math.floor(Date.parse(createdAt) / 1000) - 120 });
    await expect(verifyWithdrawalPayment(input)).rejects.toThrow("PAYOUT_PREDATES_REQUEST");
  });
  it("rejects a missing transaction and malformed hash", async () => {
    respond({ ...baseTx, transaction_id: { lt: "1", hash: "b3RoZXItaGFzaA" } });
    await expect(verifyWithdrawalPayment(input)).rejects.toThrow("TX_NOT_FOUND");
    await expect(verifyWithdrawalPayment({ ...input, txHash: "not-a-hash" })).rejects.toThrow("TX_HASH_INVALID");
  });
});
