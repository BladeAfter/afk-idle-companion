/** Server-only TON helpers: toncenter HTTP (fetch, Worker-safe), comment payloads and hot-wallet payouts. */
import { Address, beginCell, external, internal, SendMode, storeMessage, type Cell } from "@ton/core";
import { WalletContractV3R2, WalletContractV4, WalletContractV5R1 } from "@ton/ton";
import { mnemonicToPrivateKey } from "@ton/crypto";
import { GAME_HOT_WALLET_ADDRESS } from "./ton";

const API = "https://toncenter.com/api/v2";
const headers = (): Record<string, string> => {
  const key = process.env["TONCENTER_API_KEY"];
  return key ? { "X-API-Key": key } : {};
};
async function tc<T>(path: string, init?: RequestInit): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(`${API}${path}`, { ...init, headers: { ...headers(), ...(init?.headers ?? {}) } });
    if (res.status === 429) { await new Promise((r) => setTimeout(r, 1100)); continue; }
    const body = (await res.json()) as { ok: boolean; result: T; error?: string };
    if (!res.ok || !body.ok) throw new Error(`toncenter ${res.status}: ${body.error ?? "error"}`);
    return body.result;
  }
  throw new Error("toncenter rate limited");
}

export const commentPayload = (text: string) =>
  beginCell().storeUint(0, 32).storeStringTail(text).endCell().toBoc().toString("base64");

export interface ChainTx {
  transaction_id: { lt: string; hash: string };
  utime?: number;
  description?: { aborted?: boolean; compute_ph?: { success?: boolean }; action?: { success?: boolean } };
  in_msg?: { source: string; destination: string; value: string; message?: string; bounced?: boolean };
  out_msgs: { source: string; destination: string; value: string; message?: string }[];
}
export const hotWalletTxs = (limit = 100) =>
  tc<ChainTx[]>(`/getTransactions?address=${encodeURIComponent(GAME_HOT_WALLET_ADDRESS)}&limit=${limit}&archival=true`);

/** Incoming transfer whose comment is exactly the reference, from a real sender. */
export function findDeposit(txs: ChainTx[], reference: string) {
  return txs.find((t) => t.in_msg?.source && (t.in_msg.message ?? "").trim() === reference);
}
export function findPayout(txs: ChainTx[], reference: string) {
  return txs.find((t) => t.out_msgs.some((m) => (m.message ?? "").trim() === reference));
}

const hashKey = (hash: string) => hash.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "").toLowerCase();

/** Fetches the exact archival Mainnet transaction and validates a native TON payout against the immutable request. */
export async function verifyWithdrawalPayment(input: { destination: string; netNano: bigint; createdAt: string; txHash: string }) {
  if (!/^(?:[A-Za-z0-9+/=_-]{43,88}|[0-9a-fA-F]{64})$/.test(input.txHash.trim())) throw new Error("TX_HASH_INVALID");
  const rows = await tc<ChainTx[]>(`/getTransactions?address=${encodeURIComponent(input.destination)}&hash=${encodeURIComponent(input.txHash.trim())}&limit=1&archival=true`);
  const tx = rows.find((row) => hashKey(row.transaction_id.hash) === hashKey(input.txHash.trim()));
  if (!tx?.in_msg?.source) throw new Error("TX_NOT_FOUND");
  const message = tx.in_msg;
  if (!Address.parse(message.destination).equals(Address.parse(input.destination))) throw new Error("PAYOUT_DESTINATION_MISMATCH");
  if (BigInt(message.value) !== input.netNano) throw new Error("PAYOUT_AMOUNT_MISMATCH");
  if (message.bounced || tx.description?.aborted || tx.description?.compute_ph?.success === false || tx.description?.action?.success === false) throw new Error("PAYOUT_FAILED_ONCHAIN");
  if (tx.utime && tx.utime < Math.floor(Date.parse(input.createdAt) / 1000) - 60) throw new Error("PAYOUT_PREDATES_REQUEST");
  return { hash: tx.transaction_id.hash, source: Address.parse(message.source).toString({ bounceable: false, testOnly: false }), value: message.value, utime: tx.utime ?? 0 };
}

async function hotWallet() {
  const words = (process.env["TON_HOT_WALLET_MNEMONIC"] ?? "").trim().split(/\s+/);
  if (words.length < 12) throw new Error("HOT_WALLET_NOT_CONFIGURED");
  const key = await mnemonicToPrivateKey(words);
  const target = Address.parse(GAME_HOT_WALLET_ADDRESS);
  const candidates = [
    WalletContractV5R1.create({ workchain: 0, publicKey: key.publicKey }),
    WalletContractV4.create({ workchain: 0, publicKey: key.publicKey }),
    WalletContractV3R2.create({ workchain: 0, publicKey: key.publicKey }),
  ];
  const wallet = candidates.find((w) => w.address.equals(target));
  if (!wallet) throw new Error("HOT_WALLET_MISMATCH");
  return { wallet, key };
}

export async function hotWalletState() {
  const info = await tc<{ balance: string; state: string }>(`/getAddressInformation?address=${encodeURIComponent(GAME_HOT_WALLET_ADDRESS)}`);
  let seqno = 0;
  if (info.state === "active") {
    const r = await tc<{ stack: [string, string][]; exit_code: number }>(`/runGetMethod`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address: GAME_HOT_WALLET_ADDRESS, method: "seqno", stack: [] }),
    });
    seqno = r.exit_code === 0 && r.stack[0] ? Number(BigInt(r.stack[0][1])) : 0;
  }
  return { balance: BigInt(info.balance), active: info.state === "active", seqno };
}

/** Signs and broadcasts one payout (gas paid by the hot wallet so the player gets the exact net). Expires at validUntil. */
export async function sendPayout(p: { to: string; netNano: bigint; reference: string; seqno: number; validUntil: number; deploy: boolean }) {
  const { wallet, key } = await hotWallet();
  const message = internal({ to: Address.parse(p.to), value: p.netNano, bounce: false, body: p.reference });
  const args = { seqno: p.seqno, secretKey: key.secretKey, messages: [message], sendMode: SendMode.PAY_GAS_SEPARATELY, timeout: p.validUntil };
  const body: Cell = await (wallet as WalletContractV4).createTransfer(args as never);
  const ext = external({ to: wallet.address, init: p.deploy ? wallet.init : null, body });
  const boc = beginCell().store(storeMessage(ext)).endCell().toBoc().toString("base64");
  await tc(`/sendBoc`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ boc }) });
}
export { hotWallet as verifyHotWallet };