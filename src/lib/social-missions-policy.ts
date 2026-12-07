export type SocialMissionIcon = "banner" | "chest" | "scroll" | "ambassador";
export type SocialMissionMemberStatus = "creator" | "administrator" | "member" | "restricted";
export type SocialMissionCardState = "available" | "awaiting" | "eligible" | "claimed";

export interface SocialMissionDto {
  id: string;
  title: string;
  description: string;
  channelUsername: string;
  channelUrl: string;
  rewardGold: number;
  iconKey: SocialMissionIcon;
  sortOrder: number;
  active: boolean;
  claimed: boolean;
}

export interface SocialMissionAdminDto extends SocialMissionDto {
  claimCount: number;
}

export const OFFICIAL_SOCIAL_MISSION_IDS = [
  "social_join_chat",
  "social_join_payouts",
  "social_join_news",
] as const;

export const OFFICIAL_SOCIAL_MISSIONS: readonly SocialMissionDto[] = [
  {
    id: "social_join_chat",
    title: "Comunidade do Multiverso",
    description: "Entre no grupo oficial do jogo no Telegram.",
    channelUsername: "@IdleMultiverseChat",
    channelUrl: "https://t.me/IdleMultiverseChat",
    rewardGold: 10_000,
    iconKey: "banner",
    sortOrder: 1,
    active: true,
    claimed: false,
  },
  {
    id: "social_join_payouts",
    title: "Tesouros do Multiverso",
    description: "Entre no canal oficial de pagamentos.",
    channelUsername: "@IdleMultiversePayouts",
    channelUrl: "https://t.me/IdleMultiversePayouts",
    rewardGold: 10_000,
    iconKey: "chest",
    sortOrder: 2,
    active: true,
    claimed: false,
  },
  {
    id: "social_join_news",
    title: "Notícias do Multiverso",
    description: "Entre no canal oficial de notícias e atualizações.",
    channelUsername: "@IdleMultiverseNews",
    channelUrl: "https://t.me/IdleMultiverseNews",
    rewardGold: 10_000,
    iconKey: "scroll",
    sortOrder: 3,
    active: true,
    claimed: false,
  },
];

export function socialClaimKey(missionId: string): string {
  return `special:${missionId}`;
}

export function isOfficialSocialMissionId(id: string): id is (typeof OFFICIAL_SOCIAL_MISSION_IDS)[number] {
  return (OFFICIAL_SOCIAL_MISSION_IDS as readonly string[]).includes(id);
}

export function parseTelegramMemberStatus(
  member: { status?: unknown; is_member?: unknown } | null | undefined,
): { ok: true; status: SocialMissionMemberStatus } | { ok: false } {
  const status = member?.status;
  if (status === "creator" || status === "administrator" || status === "member") {
    return { ok: true, status };
  }
  if (status === "restricted" && member?.is_member === true) {
    return { ok: true, status: "restricted" };
  }
  return { ok: false };
}

export function isValidTelegramChannelUrl(url: string): boolean {
  return /^https:\/\/t\.me\/[A-Za-z0-9_+/?=-]{3,200}$/.test(url.trim());
}

export function openTelegramChannel(url: string): boolean {
  if (!isValidTelegramChannelUrl(url)) return false;
  if (typeof window === "undefined") return false;
  const tg = (window as unknown as {
    Telegram?: {
      WebApp?: {
        initData?: string;
        platform?: string;
        openTelegramLink?: (target: string) => void;
        openLink?: (target: string) => void;
      };
    };
  }).Telegram?.WebApp;
  const inTelegram = Boolean(tg?.initData) || (typeof tg?.platform === "string" && tg.platform !== "" && tg.platform !== "unknown");
  if (inTelegram && tg?.openTelegramLink) {
    tg.openTelegramLink(url);
    return true;
  }
  if (inTelegram && tg?.openLink) {
    tg.openLink(url);
    return true;
  }
  window.open(url, "_blank", "noopener,noreferrer");
  return true;
}

export function normalizeIconKey(raw: string | null | undefined): SocialMissionIcon {
  if (raw === "chest" || raw === "scroll" || raw === "ambassador") return raw;
  return "banner";
}