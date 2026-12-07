import { Address } from "@ton/core";
import { describe, expect, it } from "vitest";
import { GAME_HOT_WALLET_ADDRESS } from "@/lib/ton";
import { normalizeTonAddress } from "./walletAddress";

const raw = Address.parse(GAME_HOT_WALLET_ADDRESS).toRawString();

describe("TON Mainnet withdrawal addresses", () => {
  it("accepts a checksummed UQ address and preserves it", () => {
    expect(normalizeTonAddress(GAME_HOT_WALLET_ADDRESS)).toMatchObject({ ok: true, address: GAME_HOT_WALLET_ADDRESS, raw });
  });

  it("accepts EQ and converts it to UQ through @ton/core", () => {
    const eq = Address.parse(GAME_HOT_WALLET_ADDRESS).toString({ bounceable: true, testOnly: false });
    expect(eq.startsWith("EQ")).toBe(true);
    expect(normalizeTonAddress(eq)).toMatchObject({ ok: true, address: GAME_HOT_WALLET_ADDRESS, bounceable: true });
  });

  it("validates and converts a raw 0: address to UQ", () => {
    expect(normalizeTonAddress(raw)).toMatchObject({ ok: true, address: GAME_HOT_WALLET_ADDRESS, raw });
  });

  it("rejects Ethereum, Testnet, malformed and bad-checksum addresses", () => {
    expect(normalizeTonAddress("0x742d35Cc6634C0532925a3b844Bc454e4438f44e")).toMatchObject({ ok: false });
    const testnet = Address.parse(GAME_HOT_WALLET_ADDRESS).toString({ bounceable: false, testOnly: true });
    expect(normalizeTonAddress(testnet)).toEqual({ ok: false, reason: "TESTNET_ADDRESS" });
    expect(normalizeTonAddress(GAME_HOT_WALLET_ADDRESS.slice(0, -1) + (GAME_HOT_WALLET_ADDRESS.endsWith("A") ? "B" : "A"))).toEqual({ ok: false, reason: "INVALID_CHECKSUM" });
    expect(normalizeTonAddress("UQincomplete")).toEqual({ ok: false, reason: "INVALID_FORMAT" });
  });

  it("rejects unsupported workchains", () => {
    const hash = raw.slice(2);
    expect(normalizeTonAddress(`-1:${hash}`)).toEqual({ ok: false, reason: "INVALID_FORMAT" });
  });
});
