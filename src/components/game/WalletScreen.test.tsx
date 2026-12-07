import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { setLocale } from "@/i18n";
import { WalletScreen } from "./WalletScreen";
import type { WalletSecurity } from "@/lib/walletSecurity";

const verified: WalletSecurity = { status: "verified", sessionMatches: true, withdrawalLockedUntil: null, linkedAt: "2026-12-01T00:00:00Z", changedAt: "2026-12-01T00:00:00Z" };
const none: WalletSecurity = { status: "none", sessionMatches: false, withdrawalLockedUntil: null, linkedAt: null, changedAt: null };
const result = (wallet: WalletSecurity) => ({ walletNet: 0, history: [], wallet });
const ton = vi.hoisted(() => ({
  address: "",
  callbacks: [] as ((wallet: unknown) => void)[],
  ui: { openModal: vi.fn(async () => {}), disconnect: vi.fn(async () => {}), sendTransaction: vi.fn(), onStatusChange: vi.fn(), setConnectRequestParameters: vi.fn() },
}));
ton.ui.onStatusChange.mockImplementation((callback: (wallet: unknown) => void) => { ton.callbacks.push(callback); return () => {}; });
const wallet = vi.hoisted(() => ({ refresh: vi.fn(), applyBalance: vi.fn(), request: vi.fn(), link: vi.fn() }));

vi.mock("@tonconnect/ui-react", () => ({ useTonAddress: () => ton.address, useTonConnectUI: () => [ton.ui] }));
vi.mock("@/game/core/store", () => ({ useGame: () => ({ gold: 12_729_550, diamonds: 245_886 }), applyWalletBalance: wallet.applyBalance }));
vi.mock("@/lib/wallet.functions", () => ({ refreshWallet: wallet.refresh, createDeposit: vi.fn(), requestWithdrawal: wallet.request, createWalletProof: vi.fn(async () => ({ payload: "a".repeat(64) })), linkTelegramWallet: wallet.link }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a> }));
vi.mock("./GameArt", () => ({ GameArt: () => null }));

beforeAll(async () => { await setLocale("en-US", false); });
beforeEach(() => {
  wallet.refresh.mockImplementation(async () => result(ton.address ? verified : none));
  wallet.link.mockResolvedValue(verified);
  wallet.request.mockResolvedValue(result(verified));
});
afterEach(() => {
  cleanup(); vi.clearAllMocks(); ton.address = ""; ton.callbacks.length = 0;
  Reflect.deleteProperty(window, "Telegram");
});

describe("Wallet TON connection and transaction details", () => {
  it("does not treat another account's restored address as connected", () => {
    ton.address = "UQBjPrivateWalletAddressMustNotAppearInTheInterfaceykqT";
    render(<WalletScreen initialSecurity={none} />);
    expect(screen.queryByRole("button", { name: "Disconnect" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Connect wallet" }).length).toBeGreaterThan(0);
    expect(screen.queryByText(ton.address)).not.toBeInTheDocument();
  });

  it("hides the connected address and disconnects only the local TON session", async () => {
    Object.defineProperty(window, "Telegram", { configurable: true, value: { WebApp: { initData: "verified-test-session" } } });
    ton.address = "UQBjPrivateWalletAddressMustNotAppearInTheInterfaceykqT";
    render(<WalletScreen initialSecurity={verified} />);
    expect(screen.getByRole("button", { name: "Disconnect" })).toBeVisible();
    expect(screen.queryByText(ton.address)).not.toBeInTheDocument();
    expect(document.querySelector("#ton-connect-button")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Disconnect" }));
    await waitFor(() => expect(ton.ui.disconnect).toHaveBeenCalledTimes(1));
    expect(ton.ui.openModal).not.toHaveBeenCalled();
  });

  it("opens the official wallet selector only after a Telegram challenge", async () => {
    Object.defineProperty(window, "Telegram", { configurable: true, value: { WebApp: { initData: "verified-test-session" } } });
    render(<WalletScreen />);
    expect(screen.getByText("245,886")).toBeVisible();
    expect(screen.queryByText("Gold")).not.toBeInTheDocument();
    const connect = screen.getAllByRole("button", { name: "Connect wallet" })[0];
    if (!connect) throw new Error("Missing connection button");
    fireEvent.click(connect);
    await waitFor(() => expect(ton.ui.openModal).toHaveBeenCalledTimes(1));
    expect(ton.ui.setConnectRequestParameters).toHaveBeenCalledWith({ state: "ready", value: { tonProof: "a".repeat(64) } });
  });

  it("opens real transaction identifiers and its blockchain link in the details dialog", async () => {
    Object.defineProperty(window, "Telegram", { configurable: true, value: { WebApp: { initData: "verified-test-session" } } });
    wallet.refresh.mockResolvedValue({ ...result(none), history: [{ id: "tx-1", kind: "deposit", status: "confirmed", gems: 10_000, gross_nano: 1_000_000_000, fee_nano: 0, net_nano: 1_000_000_000, reference: "IM-DEP-REALREFERENCE", tx_hash: "real-chain-hash", created_at: "2026-12-05T19:00:00.000Z" }] });
    render(<WalletScreen />);
    fireEvent.click(await screen.findByRole("button", { name: /Deposit 10,000 Gems/ }));
    expect(await screen.findByText("IM-DEP-REALREFERENCE")).toBeVisible();
    expect(screen.getByText("real-chain-hash")).toBeVisible();
    expect(screen.getByRole("link", { name: "View on blockchain" })).toHaveAttribute("href", "https://tonviewer.com/transaction/real-chain-hash");
  });

  it("links the proved wallet and reviews gross, fee and net before withdrawal", async () => {
    Object.defineProperty(window, "Telegram", { configurable: true, value: { WebApp: { initData: "verified-test-session" } } });
    ton.address = "UQAGe-kEE3bzQ81G8iupOJ4q4l4Xt_cx-mq1IRPUBLodLfwH";
    render(<WalletScreen initialSecurity={verified} />);
    act(() => ton.callbacks.forEach((callback) => callback({
      account: { address: ton.address, chain: "-239", walletStateInit: "state-init", publicKey: "a".repeat(64) },
      connectItems: { tonProof: { name: "ton_proof", proof: { timestamp: 1_800_000_000, domain: { lengthBytes: 9, value: "localhost" }, payload: "b".repeat(64), signature: "c".repeat(88) } } },
    })));
    await waitFor(() => expect(wallet.link).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("tab", { name: "Withdraw" }));
    fireEvent.click(await screen.findByRole("button", { name: "Confirm withdrawal" }));
    expect(await screen.findByRole("heading", { name: "Review your withdrawal" })).toBeVisible();
    expect(screen.queryByText(ton.address)).not.toBeInTheDocument();
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("1.00 TON")).toBeVisible();
    expect(within(dialog).getByText("−0.10 TON")).toBeVisible();
    expect(within(dialog).getByText("0.90 TON")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Send withdrawal request" }));
    await waitFor(() => expect(wallet.request).toHaveBeenCalledTimes(1));
    const request = wallet.request.mock.calls[0]?.[0];
    if (!request) throw new Error("Missing withdrawal request");
    expect(request.data).toMatchObject({ gems: 10_000, destination: ton.address, proof: { network: "-239" } });
  });

  it("shows the 24-hour withdrawal lock after a wallet change", () => {
    const locked = { ...verified, withdrawalLockedUntil: "2099-01-01T00:00:00Z" };
    render(<WalletScreen initialSecurity={locked} />);
    fireEvent.click(screen.getByRole("tab", { name: "Withdraw" }));
    expect(screen.getAllByText(/Withdrawals locked/).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Withdrawals locked" })).toBeDisabled();
  });
});
