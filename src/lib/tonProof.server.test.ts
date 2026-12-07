import { describe, expect, it } from "vitest";
import { beginCell, storeStateInit } from "@ton/core";
import { keyPairFromSeed, sha256, sign } from "@ton/crypto";
import { WalletContractV4 } from "@ton/ton";
import { verifyTonProof } from "./tonProof.server";

const encoder = new TextEncoder();
const concat = (...parts: Uint8Array[]) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
const u32 = (n: number) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n, true); return b; };
const wc = (n: number) => { const b = new Uint8Array(4); new DataView(b.buffer).setInt32(0, n, false); return b; };
const u64 = (n: number) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, BigInt(n), true); return b; };

async function fixture() {
  const key = await keyPairFromSeed(new Uint8Array(32).fill(7) as never);
  const wallet = WalletContractV4.create({ workchain: 0, publicKey: key.publicKey });
  const timestamp = Math.floor(Date.now() / 1000), domain = "localhost", payload = "b".repeat(64);
  const message = concat(encoder.encode("ton-proof-item-v2/"), wc(0), wallet.address.hash, u32(domain.length), encoder.encode(domain), u64(timestamp), encoder.encode(payload));
  const full = concat(new Uint8Array([255, 255]), encoder.encode("ton-connect"), new Uint8Array(await sha256(message as never)));
  const signature = sign(new Uint8Array(await sha256(full as never)) as never, key.secretKey).toString("base64");
  return {
    input: {
      address: wallet.address.toRawString(), network: "-239", publicKey: key.publicKey.toString("hex"),
      proof: { timestamp, domain: { lengthBytes: domain.length, value: domain }, payload, signature, stateInit: beginCell().store(storeStateInit(wallet.init)).endCell().toBoc().toString("base64") },
    },
    address: wallet.address.toString({ bounceable: false }), key,
  };
}

describe("official ton_proof verification", () => {
  it("verifies a real V4 wallet signature and binds the StateInit address", async () => {
    const { input, address } = await fixture();
    await expect(verifyTonProof(input, "localhost", "b".repeat(64))).resolves.toBe(address);
  });
  it("rejects a signature from another key and a reused payload mismatch", async () => {
    const { input } = await fixture();
    const other = await keyPairFromSeed(new Uint8Array(32).fill(8) as never);
    const forged = { ...input, publicKey: other.publicKey.toString("hex") };
    await expect(verifyTonProof(forged, "localhost", "b".repeat(64))).rejects.toThrow("WALLET_PROOF_INVALID");
    await expect(verifyTonProof(input, "localhost", "c".repeat(64))).rejects.toThrow("WALLET_PROOF_INVALID");
  });
  it("rejects Testnet and a wrong application domain", async () => {
    const { input } = await fixture();
    await expect(verifyTonProof({ ...input, network: "-3" }, "localhost", "b".repeat(64))).rejects.toThrow("WALLET_PROOF_INVALID");
    await expect(verifyTonProof(input, "example.com", "b".repeat(64))).rejects.toThrow("WALLET_PROOF_DOMAIN");
  });
});
