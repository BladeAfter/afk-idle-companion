import { Address, Cell, contractAddress, loadStateInit } from "@ton/core";
import { sha256, signVerify } from "@ton/crypto";
import { normalizeTonAddress } from "@/game/core/walletAddress";
import { tryParseWalletPublicKey } from "./ton-wallets.server";

const WALLET_TG_TRAMPOLINE_HASH = "9149ae51c1e4689710cebf7830297b16acfbadb363a920a537893e7ffeeca768";
const text = new TextEncoder();
const bytesToHex = (value: Uint8Array) => Array.from(value, (b) => b.toString(16).padStart(2, "0")).join("");
const fromBase64 = (value: string) => Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const concat = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let offset = 0;
  for (const part of parts) { out.set(part, offset); offset += part.length; }
  return out;
};
const uint32LE = (value: number) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, value, true); return b; };
const int32BE = (value: number) => { const b = new Uint8Array(4); new DataView(b.buffer).setInt32(0, value, false); return b; };
const uint64LE = (value: bigint) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, value, true); return b; };
const hashBytes = async (value: Uint8Array) => new Uint8Array(await sha256(value as never));

async function toncenter<T>(path: string, init?: RequestInit): Promise<T> {
  const key = process.env["TONCENTER_API_KEY"];
  const response = await fetch(`https://toncenter.com/api/v2${path}`, { ...init, headers: { ...(key ? { "X-API-Key": key } : {}), ...(init?.headers ?? {}) } });
  const body = await response.json() as { ok: boolean; result: T; error?: string };
  if (!response.ok || !body.ok) throw new Error("WALLET_PROOF_CHAIN_UNAVAILABLE");
  return body.result;
}

async function walletTgPublicKey(address: Address, expectedCodeHash: string) {
  const account = await toncenter<{ state: string; code?: string }>(`/getAddressInformation?address=${encodeURIComponent(address.toString())}`);
  if (account.state !== "active" || !account.code || Cell.fromBase64(account.code).hash().toString("hex") !== expectedCodeHash) throw new Error("WALLET_PROOF_UNSUPPORTED");
  const result = await toncenter<{ exit_code: number; stack: [string, string][] }>(`/runGetMethod`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ address: address.toString(), method: "get_public_key", stack: [] }),
  });
  if (result.exit_code !== 0 || !result.stack[0]) throw new Error("WALLET_PROOF_UNSUPPORTED");
  const value = BigInt(result.stack[0][1]);
  if (value < 0n || value >= (1n << 256n)) throw new Error("WALLET_PROOF_UNSUPPORTED");
  return fromHex(value.toString(16).padStart(64, "0"));
}
const fromHex = (hex: string) => { const out = new Uint8Array(hex.length / 2); for (let i = 0; i < out.length; i++) out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16); return out; };

export type TonProofInput = {
  address: string;
  network: string;
  publicKey?: string | undefined;
  proof: { timestamp: number; domain: { lengthBytes: number; value: string }; payload: string; signature: string; stateInit: string };
};

/** Official ton_proof-item-v2 verification, including StateInit/address binding and Mainnet signature domain. */
export async function verifyTonProof(input: TonProofInput, expectedDomain: string, expectedTelegramPayload: string): Promise<string> {
  if (input.network !== "-239" || input.proof.payload !== expectedTelegramPayload) throw new Error("WALLET_PROOF_INVALID");
  const normalized = normalizeTonAddress(input.address);
  if (!normalized.ok) throw new Error("WALLET_PROOF_INVALID");
  const address = Address.parse(normalized.raw);
  const stateInit = loadStateInit(Cell.fromBase64(input.proof.stateInit).beginParse());
  if (!contractAddress(address.workChain, stateInit).equals(address)) throw new Error("WALLET_PROOF_INVALID");
  if (input.proof.domain.value !== expectedDomain || input.proof.domain.lengthBytes !== text.encode(expectedDomain).length) throw new Error("WALLET_PROOF_DOMAIN");
  if (Math.abs(Math.floor(Date.now() / 1000) - input.proof.timestamp) > 600) throw new Error("WALLET_PROOF_EXPIRED");
  const codeHash = stateInit.code?.hash().toString("hex");
  const publicKey = codeHash === WALLET_TG_TRAMPOLINE_HASH
    ? await walletTgPublicKey(address, WALLET_TG_TRAMPOLINE_HASH)
    : tryParseWalletPublicKey(stateInit);
  if (!publicKey || publicKey.length !== 32) throw new Error("WALLET_PROOF_UNSUPPORTED");
  if (input.publicKey && bytesToHex(publicKey) !== input.publicKey.toLowerCase()) throw new Error("WALLET_PROOF_INVALID");
  const signature = fromBase64(input.proof.signature);
  if (signature.length !== 64) throw new Error("WALLET_PROOF_INVALID");
  const message = concat(
    text.encode("ton-proof-item-v2/"), int32BE(address.workChain), address.hash,
    uint32LE(input.proof.domain.lengthBytes), text.encode(input.proof.domain.value),
    uint64LE(BigInt(input.proof.timestamp)), text.encode(input.proof.payload),
  );
  const full = concat(new Uint8Array([0xff, 0xff]), text.encode("ton-connect"), await hashBytes(message));
  if (!signVerify(await hashBytes(full) as never, signature as never, publicKey as never)) throw new Error("WALLET_PROOF_SIGNATURE");
  return normalized.address;
}
