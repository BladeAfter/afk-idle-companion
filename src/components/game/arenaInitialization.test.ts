import { afterEach, describe, expect, it, vi } from "vitest";
import { initializeArenaOnce } from "./arenaInitialization";

afterEach(() => vi.useRealTimers());
describe("Arena initialization", () => {
  it("loads once rather than repeatedly when a Telegram session is present", () => {
    vi.useFakeTimers();
    const load = vi.fn();
    const stop = initializeArenaOnce(() => true, load);
    vi.advanceTimersByTime(10000);
    expect(load).toHaveBeenCalledTimes(1);
    stop();
  });
  it("settles the waiting state once outside Telegram", () => {
    vi.useFakeTimers();
    const load = vi.fn();
    const stop = initializeArenaOnce(() => false, load);
    vi.advanceTimersByTime(10000);
    expect(load).toHaveBeenCalledTimes(1);
    stop();
  });
  it("does not load after leaving the screen", () => {
    vi.useFakeTimers();
    const load = vi.fn();
    const stop = initializeArenaOnce(() => false, load);
    stop();
    vi.advanceTimersByTime(10000);
    expect(load).not.toHaveBeenCalled();
  });
});