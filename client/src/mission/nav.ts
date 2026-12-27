/** Every destination in the app, in one list. Labels reuse words the translations already cover. */
import {
  ArrowLeftRight, Award, Bot, Clock, Coins, Compass, Dices, Droplets, FileText, Flame, Gem, Gift, Image, Infinity as Loop,
  Landmark, Layers, LayoutDashboard, Newspaper, Palette, PlayCircle, Send, ShieldCheck, Sparkles, Star, Target, Tent, Users, Vote, Wallet,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  path: string;
  label: string;
  icon: LucideIcon;
}

export const MAIN_NAV: readonly NavItem[] = [
  { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { path: "/swap", label: "Swap", icon: ArrowLeftRight },
  { path: "/stake/dai", label: "Stake HERO", icon: Layers },
  { path: "/portfolio", label: "Portfolio", icon: Wallet },
  { path: "/dca", label: "DCA Orders", icon: Clock },
  { path: "/limits", label: "Limit Orders", icon: Target },
  { path: "/approvals", label: "Approvals", icon: ShieldCheck },
];

export const NAV_GROUPS: readonly { label: string; items: readonly NavItem[] }[] = [
  {
    label: "Learn & Community",
    items: [
      { path: "/start", label: "Start Here", icon: Star },
      { path: "/bootcamp", label: "Boot Camp", icon: Tent },
      { path: "/explainer", label: "Explainer", icon: PlayCircle },
      { path: "/tokenomics", label: "Tokenomics", icon: Loop },
      { path: "/media", label: "Media", icon: Newspaper },
      { path: "/community", label: "News", icon: FileText },
      { path: "/community-hub", label: "Community Hub", icon: Image },
    ],
  },
  {
    label: "Earn",
    items: [
      { path: "/stake", label: "Pool staking", icon: Coins },
      { path: "/holder-rewards", label: "Holder Rewards", icon: Award },
      { path: "/bots", label: "ABLE Bots", icon: Bot },
      { path: "/burn", label: "Buy & Burn", icon: Flame },
    ],
  },
  {
    label: "NFT & Collectibles",
    items: [
      { path: "/nft", label: "NFT Collection", icon: Gem },
      { path: "/nft-mint", label: "NFT Mint", icon: Palette },
      { path: "/spin", label: "Spin Wheel", icon: Dices },
      { path: "/giveaways", label: "Giveaways", icon: Gift },
    ],
  },
  {
    label: "Governance",
    items: [
      { path: "/dao", label: "DAO Overview", icon: Landmark },
      { path: "/dao/proposals", label: "Proposals", icon: FileText },
      { path: "/dao/delegates", label: "Delegates", icon: Users },
      { path: "/dao/treasury", label: "Treasury", icon: Coins },
      { path: "/dao-proposals", label: "Vote", icon: Vote },
    ],
  },
  {
    label: "Tools",
    items: [
      { path: "/wallet", label: "Send and bridge", icon: Send },
      { path: "/dex-analytics", label: "DEX Analytics", icon: Droplets },
      { path: "/ai", label: "AI Assistant", icon: Sparkles },
      { path: "/directory", label: "Ecosystem", icon: Compass },
    ],
  },
];
