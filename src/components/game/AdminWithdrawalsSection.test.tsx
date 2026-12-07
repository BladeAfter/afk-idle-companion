import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { setLocale } from "@/i18n";
import { AdminWithdrawalsSection } from "./AdminWithdrawalsSection";

const api = vi.hoisted(() => ({ load: vi.fn(), update: vi.fn() }));
vi.mock("@/lib/walletAdmin.functions", () => ({ getAdminWithdrawals: api.load, updateAdminWithdrawal: api.update }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("./PlayerAvatar", () => ({ PlayerAvatar: () => <span>Avatar</span> }));

const row = { id: "e66eab53-7a66-454e-98f4-22392266d356", requestNumber: 142, telegramId: 123456, playerName: "DRAGONIA", profileHeroId: "", accountLevel: 12, vipLevel: 2, gems: 100_000, grossNano: 10_000_000_000, feeNano: 1_000_000_000, netNano: 9_000_000_000, destination: "UQAGe-kEE3bzQ81G8iupOJ4q4l4Xt_cx-mq1IRPUBLodLfwH", network: "-239", addressValid: true, addressReviewReason: null, status: "pending", reference: "IM-WD-000142", txHash: null, createdAt: "2026-12-07T00:00:00.000Z", paidAt: null, reviewedBy: null, adminNote: null };
const metrics = { pendingCount: 1, grossNano: 10_000_000_000, feeNano: 1_000_000_000, netNano: 9_000_000_000, paidTodayNano: 0, paid7dNano: 0, paid30dNano: 0, rejectedCount: 0, reservedGems: 100_000 };

beforeAll(async () => { await setLocale("en-US", false); });
afterEach(() => { cleanup(); vi.clearAllMocks(); Reflect.deleteProperty(window, "Telegram"); });

describe("admin withdrawal review", () => {
  it("shows the exact net payment and complete wallet with a prefilled Gram link", async () => {
    Object.defineProperty(window, "Telegram", { configurable: true, value: { WebApp: { initData: "admin-session" } } });
    api.load.mockResolvedValue({ rows: [row], events: {}, metrics });
    render(<AdminWithdrawalsSection />);
    expect(await screen.findByText("DRAGONIA")).toBeVisible();
    expect(screen.getByText("#000142")).toBeVisible();
    expect(screen.getAllByText("100,000").length).toBeGreaterThan(0);
    expect(screen.getAllByText("9.00 TON").length).toBeGreaterThan(0);
    expect(screen.getByText(row.destination)).toBeVisible();
    expect(screen.getByRole("link", { name: "Open in Gram Wallet" })).toHaveAttribute("href", `ton://transfer/${row.destination}?amount=9000000000&text=IM-WD-000142`);
  });

  it("submits review actions and copies the full net amount", async () => {
    Object.defineProperty(window, "Telegram", { configurable: true, value: { WebApp: { initData: "admin-session" } } });
    Object.assign(navigator, { clipboard: { writeText: vi.fn(async () => {}) } });
    api.load.mockResolvedValue({ rows: [row], events: {}, metrics }); api.update.mockResolvedValue({});
    render(<AdminWithdrawalsSection />);
    fireEvent.click(await screen.findByRole("button", { name: "Approve request" }));
    await waitFor(() => expect(api.update).toHaveBeenCalledWith({ data: expect.objectContaining({ id: row.id, action: "approve", initData: "admin-session" }) }));
    fireEvent.click(screen.getByRole("button", { name: "Copy net amount" }));
    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith("9.00"));
  });
});
