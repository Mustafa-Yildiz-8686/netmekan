import {
  BookOpen,
  CalendarDays,
  Clapperboard,
  Gamepad2,
  GraduationCap,
  Heart,
  Home,
  MessageCircle,
  MessagesSquare,
  Newspaper,
  Scale,
  Store,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavKey =
  | "home"
  | "members"
  | "forum"
  | "sozluk"
  | "chat"
  | "news"
  | "debate"
  | "games"
  | "cinema"
  | "market"
  | "learn"
  | "events"
  | "groups"
  | "dating";

export interface NavItem {
  key: NavKey;
  href: string;
  icon: LucideIcon;
  ready: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { key: "home", href: "/", icon: Home, ready: true },
  { key: "members", href: "/members", icon: Users, ready: true },
  { key: "forum", href: "/forum", icon: MessagesSquare, ready: false },
  { key: "sozluk", href: "/sozluk", icon: BookOpen, ready: false },
  { key: "chat", href: "/chat", icon: MessageCircle, ready: false },
  { key: "news", href: "/news", icon: Newspaper, ready: false },
  { key: "debate", href: "/debate", icon: Scale, ready: false },
  { key: "games", href: "/games", icon: Gamepad2, ready: false },
  { key: "cinema", href: "/cinema", icon: Clapperboard, ready: false },
  { key: "market", href: "/market", icon: Store, ready: false },
  { key: "learn", href: "/learn", icon: GraduationCap, ready: false },
  { key: "events", href: "/events", icon: CalendarDays, ready: false },
  { key: "groups", href: "/groups", icon: Users, ready: false },
  { key: "dating", href: "/dating", icon: Heart, ready: false },
];
