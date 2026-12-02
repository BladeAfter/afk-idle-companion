import { compact } from "./format";

/** Home resource presentation only; never changes the stored balance. */
export function resourceBalance(value: number) {
  return value >= 1e12 ? `${(Math.floor(value) / 1e12).toFixed(1)}T` : compact(value);
}