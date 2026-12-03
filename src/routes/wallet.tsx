import { createFileRoute } from "@tanstack/react-router";
import { WalletScreen } from "@/components/game/WalletScreen";
export const Route = createFileRoute("/wallet")({ component: WalletScreen });
