import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createGuild, getGuild } from "./guild.functions";

const mock = vi.hoisted(() => ({ from: vi.fn(), save: {} as Record<string, unknown> }));

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    inputValidator: (validate: (input: unknown) => unknown) => ({
      handler: (handle: (input: { data: unknown }) => unknown) =>
        ({ data }: { data: unknown }) => handle({ data: validate(data) }),
    }),
  }),
}));

vi.mock("./telegram.server", () => ({
  verifyInitData: async () => ({ id: 1 }),
  displayName: () => "Cavaleiro",
}));

vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mock.from } }));

vi.mock("./game-save-json.server", () => ({
  updateGameSaveJson: async (_id: number, update: (data: Record<string, unknown>) => Record<string, unknown>) => {
    mock.save = update(mock.save);
    return mock.save;
  },
}));

type Reply = { data?: unknown; error?: unknown; count?: number };
function query(reply: Reply) {
  const result = () => Promise.resolve({ data: null, error: null, ...reply });
  const query = {
    then: (resolve: (value: Awaited<ReturnType<typeof result>>) => unknown) => result().then(resolve),
    maybeSingle: result,
    single: result,
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    neq: vi.fn(() => query),
    order: vi.fn(() => query),
    limit: vi.fn(() => query),
    insert: vi.fn(() => query),
    update: vi.fn(() => query),
  };
  return query;
}

const id = "4502f837-8652-4fe7-91fa-f9188fd9eab0";
const draft = {
  initData: "verified-by-test",
  name: "Aurora",
  description: "",
  emblem: "lion",
  language: "pt",
  entry: "free",
  minLevel: 1,
} as const;
const founding = { guild_id: id, role: "founding" };
const leader = { guild_id: id, role: "leader" };
const guild = {
  id, name: draft.name, description: "", emblem: "lion", language: "pt",
  entry: "free", min_level: 1, points: 1000, wins: 0, losses: 0,
};

function expectQueries(queries: [string, ReturnType<typeof query>][]) {
  mock.from.mockImplementation((table: string) => {
    const next = queries.shift();
    expect(table).toBe(next?.[0]);
    return next![1];
  });
  return () => expect(queries).toHaveLength(0);
}

beforeEach(() => {
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-token");
  mock.save = { gold: 500, diamonds: 30_000 };
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("guild creation server flow", () => {
  it("does not reserve a guild or charge when verified gems are insufficient", async () => {
    mock.save["diamonds"] = 29_999;
    const done = expectQueries([
      ["guild_members", query({})],
      ["game_saves", query({ data: { data: mock.save } })],
    ]);
    await expect(createGuild({ data: draft })).rejects.toThrow("guild.insufficient_resources");
    expect(mock.save["diamonds"]).toBe(29_999);
    done();
  });

  it("resumes a paid founding membership after the promotion fails, without a second charge", async () => {
    const reservation = query({});
    const promotion = query({ error: new Error("temporary database failure") });
    const attempted = expectQueries([
      ["guild_members", query({})],
      ["game_saves", query({ data: { data: mock.save } })],
      ["guilds", query({ data: guild })],
      ["guild_members", reservation],
      ["game_saves", query({ data: { data: mock.save } })],
      ["guild_members", query({ data: founding })],
      ["guild_members", promotion],
    ]);
    await expect(createGuild({ data: draft })).rejects.toThrow("guild.operation_failed");
    attempted();
    expect(reservation.insert).toHaveBeenCalledWith(expect.objectContaining({ guild_id: id, role: "founding" }));
    expect(mock.save).toMatchObject({ diamonds: 0, gold: 500, guildCreationPayment: { guildId: id, paid: true } });

    const resumedPromotion = query({});
    const recovered = expectQueries([
      ["guild_members", query({ data: founding })],
      ["game_saves", query({ data: { data: mock.save } })],
      ["guild_members", query({ data: founding })],
      ["guild_members", resumedPromotion],
      ["guild_members", query({ data: leader })],
      ["guilds", query({ data: [guild] })],
      ["guild_members", query({ data: [{ guild_id: id, contribution: 0 }] })],
      ["guild_requests", query({ data: [] })],
      ["guilds", query({ data: guild })],
      ["guild_members", query({ data: [] })],
      ["guild_wars", query({ count: 0 })],
      ["guild_boss_hits", query({ data: [] })],
      ["guild_requests", query({ data: [] })],
    ]);
    const view = await getGuild({ data: { initData: draft.initData } });
    recovered();
    expect(resumedPromotion.update).toHaveBeenCalledWith({ role: "leader" });
    expect(view.guild?.name).toBe("Aurora");
    expect(JSON.parse(view.save!)).toMatchObject({ gold: 500, diamonds: 0 });
    expect(JSON.parse(view.save!)).not.toHaveProperty("guildCreationPayment");
    expect(mock.save["diamonds"]).toBe(0);
  });
});
