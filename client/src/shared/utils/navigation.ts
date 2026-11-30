import {
  Activity, BookOpen, ClipboardList, ListOrdered, Bot, Contact, PenSquare, DoorOpen, Hand, ScanSearch, Gavel, SquareSlash, Hash, Headphones, House, KeyRound, type LucideIcon, Mic, Settings, Shield, ShieldCheck, Sticker,
  Terminal, Ticket, TrendingUp, UserCog, Users, UsersRound, Wand2,
} from "lucide-react";

/** One colour per section, written out in full so Tailwind keeps the classes. */
const TONES = {
  amber: { text: "text-amber-300", chip: "bg-amber-500/15 text-amber-300" },
  cyan: { text: "text-cyan-300", chip: "bg-cyan-500/15 text-cyan-300" },
  emerald: { text: "text-emerald-300", chip: "bg-emerald-500/15 text-emerald-300" },
  fuchsia: { text: "text-fuchsia-300", chip: "bg-fuchsia-500/15 text-fuchsia-300" },
  indigo: { text: "text-indigo-300", chip: "bg-indigo-500/15 text-indigo-300" },
  lime: { text: "text-lime-300", chip: "bg-lime-500/15 text-lime-300" },
  orange: { text: "text-orange-300", chip: "bg-orange-500/15 text-orange-300" },
  pink: { text: "text-pink-300", chip: "bg-pink-500/15 text-pink-300" },
  rose: { text: "text-rose-300", chip: "bg-rose-500/15 text-rose-300" },
  sky: { text: "text-sky-300", chip: "bg-sky-500/15 text-sky-300" },
  teal: { text: "text-teal-300", chip: "bg-teal-500/15 text-teal-300" },
  violet: { text: "text-violet-300", chip: "bg-violet-500/15 text-violet-300" },
};

type Tone = (typeof TONES)[keyof typeof TONES];

interface NavGroup {
  title: string;
  links: { path: string; area?: string; label: string; icon: LucideIcon; tone: Tone }[];
}

export const NAVIGATION: NavGroup[] = [
  { title: "Server", links: [
    { path: "", label: "Home", icon: House, tone: TONES.indigo },
    { path: "assets", area: "server", label: "Server and assets", icon: Sticker, tone: TONES.pink },
    { path: "members", area: "members", label: "Members", icon: Users, tone: TONES.sky },
    { path: "roles", area: "roles", label: "Roles", icon: Shield, tone: TONES.violet },
    { path: "sidebar", area: "roles", label: "Member list", icon: ListOrdered, tone: TONES.emerald },
    { path: "channels", area: "channels", label: "Channels", icon: Hash, tone: TONES.cyan },
    { path: "permissions", area: "permissions", label: "Bot permissions", icon: KeyRound, tone: TONES.amber },
    { path: "bots", area: "safety", label: "Other bots", icon: Bot, tone: TONES.teal },
  ] },
  { title: "Safety", links: [
    { path: "automod", area: "safety", label: "Auto moderation", icon: Wand2, tone: TONES.rose },
    { path: "security", area: "safety", label: "Protection", icon: ShieldCheck, tone: TONES.emerald },
    { path: "alts", area: "safety", label: "Alt accounts", icon: ScanSearch, tone: TONES.violet },
    { path: "cases", area: "safety", label: "Warnings and bans", icon: Gavel, tone: TONES.orange },
  ] },
  { title: "Community", links: [
    { path: "workspace", area: "messages", label: "Workspace", icon: PenSquare, tone: TONES.sky },
    { path: "rules", area: "community", label: "Rules", icon: BookOpen, tone: TONES.rose },
    { path: "forms", area: "community", label: "Forms", icon: ClipboardList, tone: TONES.lime },
    { path: "welcome", area: "community", label: "Welcome messages", icon: Hand, tone: TONES.amber },
    { path: "onboarding", area: "community", label: "Onboarding", icon: DoorOpen, tone: TONES.teal },
    { path: "profiles", area: "community", label: "Member profiles", icon: Contact, tone: TONES.fuchsia },
    { path: "voice", area: "community", label: "Voice rooms", icon: Mic, tone: TONES.sky },
    { path: "levels", area: "community", label: "Levels", icon: TrendingUp, tone: TONES.fuchsia },
    { path: "tickets", area: "tickets", label: "Tickets", icon: Ticket, tone: TONES.emerald },
    { path: "staff", area: "community", label: "Staff", icon: UserCog, tone: TONES.amber },
    { path: "teams", area: "community", label: "Teams", icon: UsersRound, tone: TONES.orange },
    { path: "commands", area: "community", label: "Custom commands", icon: SquareSlash, tone: TONES.violet },
    { path: "extras", area: "community", label: "Commands and verify", icon: Terminal, tone: TONES.lime },
    { path: "audio", area: "community", label: "Music and recording", icon: Headphones, tone: TONES.pink },
  ] },
  { title: "More", links: [
    { path: "activity", area: "activity", label: "Activity", icon: Activity, tone: TONES.cyan },
    { path: "settings", area: "settings", label: "Settings", icon: Settings, tone: TONES.indigo },
  ] },
];

/** The menu without the sections this person was not given. */
export const navigationFor = (access?: { full: boolean; areas: Record<string, string> }) => NAVIGATION
  .map((group) => ({ ...group, links: group.links.filter((link) => !link.area || !access || access.full || access.areas[link.area]) }))
  .filter((group) => group.links.length);
