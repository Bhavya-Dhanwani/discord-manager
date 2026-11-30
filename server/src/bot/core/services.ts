// Importing modules
import ModerationService from "../features/moderation.service.js";
import AutomodService from "../features/automod.service.js";
import SecurityService from "../features/security.service.js";
import VoiceService from "../features/voice.service.js";
import XpService from "../features/xp.service.js";
import ReportService from "../features/report.service.js";
import TicketService from "../features/ticket.service.js";
import QuarantineService from "../features/quarantine.service.js";
import ProfileService from "../features/profile.service.js";
import StaffService from "../features/staff.service.js";
import TeamService from "../features/team.service.js";
import CommunityService from "../features/community.service.js";
import MusicService from "../audio/music.service.js";
import RecordingService from "../audio/recording.service.js";
import OnboardingService from "../features/onboarding.service.js";
import WelcomeService from "../features/welcome.service.js";
import AltService from "../features/alt.service.js";
import StudioService from "../features/studio.service.js";
import FeedService from "../features/feed.service.js";
import IntroService from "../features/intro.service.js";
import ActivityService from "../features/activity.service.js";
import ClockService from "../features/clock.service.js";
import SetupService from "../features/setup.service.js";
import RulesService from "../features/rules.service.js";
import FormService from "../features/form.service.js";
import ChatService from "../features/chat.service.js";
import SidebarService from "../features/sidebar.service.js";
import PermissionService from "../features/permission.service.js";
import GateService from "../features/gate.service.js";
import WickService from "../features/wick.service.js";

// builds the feature services belonging to one connected bot
function createServices(botId: string) {
    const quarantine = new QuarantineService(botId);
    const moderation = new ModerationService(botId, quarantine);
    const xp = new XpService(botId);
    const alts = new AltService(botId);
    const profile = new ProfileService(botId, xp);
    const music = new MusicService(botId);
    const recording = new RecordingService(botId, music);
    const chats = new ChatService(botId);
    const intros = new IntroService(botId, chats);
    const tickets = new TicketService(botId);
    const rules = new RulesService(botId);
    const voice = new VoiceService(botId);
    const gate = new GateService(botId);
    const community = new CommunityService(botId, xp, profile, intros);
    const studio = new StudioService(botId);
    music.blocked = (guildId) => recording.isActive(guildId);
    return {
        botId,
        moderation,
        quarantine,
        xp,
        profile,
        music,
        recording,
        automod: new AutomodService(botId, moderation),
        security: new SecurityService(botId),
        voice,
        permissions: new PermissionService(botId, voice),
        tickets,
        clock: new ClockService(botId),
        rules,
        forms: new FormService(botId),
        setup: new SetupService(botId, quarantine, tickets, rules, community, gate),
        staff: new StaffService(botId),
        teams: new TeamService(botId),
        community,
        gate,
        wick: new WickService(botId, gate),
        intros,
        chats,
        sidebar: new SidebarService(botId),
        activity: new ActivityService(botId),
        onboarding: new OnboardingService(botId, intros),
        welcome: new WelcomeService(botId, studio),
        alts,
        reports: new ReportService(botId, alts, xp),
        studio,
        feeds: new FeedService(botId),
    };
}

export type BotServices = ReturnType<typeof createServices>;
export default createServices;
