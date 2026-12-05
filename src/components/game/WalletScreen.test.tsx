import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { setLocale } from "@/i18n";
import { WalletScreen } from "./WalletScreen";

const ton = vi.hoisted(() => ({
  address: "",
  ui: { openModal: vi.fn(async () => {}), disconnect: vi.fn(async () => {}), sendTransaction: vi.fn() },
}));
const wallet = vi.hoisted(() => ({
  refresh: vi.fn(),
  applyBalance: vi.fn(),
}));

vi.mock("@tonconnect/ui-react", () => ({
  useTonAddress: () => ton.address,
  useTonConnectUI: () => [ton.ui],
}));
vi.mock("@/game/core/store", () => ({
  useGame: () => ({ gold: 12_729_550, diamonds: 245_886 }),
  applyWalletBalance: wallet.applyBalance,
}));
vi.mock("@/lib/wallet.functions", () => ({
  refreshWallet: wallet.refresh,
  createDeposit: vi.fn(),
  requestWithdrawal: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));
vi.mock("./GameArt", () => ({ GameArt: () => null }));

beforeAll(async () => { await setLocale("en-US", false); });
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  ton.address = "";
  Reflect.deleteProperty(window, "Telegram");
});

describe("Wallet TON connection and transaction details", () => {
  it("keeps the connected address internal and disconnects only the TON wallet", async () => {
    ton.address = "UQBjPrivateWalletAddressMustNotAppearInTheInterfaceykqT";
    render(<WalletScreen />);

    expect(screen.getByRole("button", { name: "Disconnect" })).toBeVisible();
    expect(screen.queryByText(/UQBj|ykqT/)).not.toBeInTheDocument();
    expect(document.querySelector("#ton-connect-button")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Disconnect" }));
    await waitFor(() => expect(ton.ui.disconnect).toHaveBeenCalledTimes(1));
    expect(ton.ui.openModal).not.toHaveBeenCalled();
  });

  it("opens the official wallet selector from the custom connection control", async () => {
    render(<WalletScreen />);
    expect(screen.getByText("245,886")).toBeVisible();
    expect(screen.queryByText("Gold")).not.toBeInTheDocument();
    expect(screen.queryByText("12,729,550")).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Connect wallet" })[0]!);
    await waitFor(() => expect(ton.ui.openModal).toHaveBeenCalledTimes(1));
    expect(ton.ui.disconnect).not.toHaveBeenCalled();
  });

  it("opens real transaction identifiers and its blockchain link in the details dialog", async () => {
    Object.defineProperty(window, "Telegram", { configurable: true, value: { WebApp: { initData: "verified-test-session" } } });
    wallet.refresh.mockResolvedValue({
      walletNet: 0,
      history: [{
        id: "tx-1", kind: "deposit", status: "confirmed", gems: 10_000,
        gross_nano: 1_000_000_000, fee_nano: 0, net_nano: 1_000_000_000,
        reference: "IM-DEP-REALREFERENCE", tx_hash: "real-chain-hash", created_at: "2026-12-05T19:00:00.000Z",
      }],
    });
    render(<WalletScreen />);

    fireEvent.click(await screen.findByRole("button", { name: /Deposit 10,000 Gems/ }));
    expect(await screen.findByText("IM-DEP-REALREFERENCE")).toBeVisible();
    expect(screen.getByText("real-chain-hash")).toBeVisible();
    expect(screen.getByRole("link", { name: "View on blockchain" })).toHaveAttribute("href", "https://tonviewer.com/transaction/real-chain-hash");
  });
});
