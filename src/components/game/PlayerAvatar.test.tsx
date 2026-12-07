import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { heroById } from "@/game/heroes";
import { PlayerAvatar } from "./PlayerAvatar";

describe("PlayerAvatar", () => {
  it("renders the dedicated close-up WebP portrait_image rather than the full-body sprite", () => {
    const goku = heroById("db-goku")!;
    const html = renderToStaticMarkup(<PlayerAvatar heroId="db-goku" name="Dragonia" />);
    expect(html).toContain(goku.portrait_image);
    expect(html).not.toContain(goku.full_body_image);
    expect(html).toContain('class="player-avatar is-fill"');
  });

  it("resolves legacy hero aliases to their dedicated portrait_image", () => {
    const yuno = heroById("bc-yuno")!;
    const html = renderToStaticMarkup(<PlayerAvatar hero={yuno} decorative />);
    expect(html).toContain(yuno.portrait_image);
    expect(html).toContain('aria-hidden="true"');
  });

  it("falls back cleanly to an initial when no hero is provided", () => {
    const html = renderToStaticMarkup(<PlayerAvatar heroId="" fallbackInitial="D" />);
    expect(html).toContain(">D<");
  });
});