import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { useInvite } from "@/features/access/hooks/useInvite";
import { AccessPage } from "@/features/access/ui/AccessPage";
import { WorkspacePage } from "@/features/studio/ui/WorkspacePage";
import { OtherBotsPage } from "@/features/otherbots/ui/OtherBotsPage";
import { SetupPage } from "@/features/setup/ui/SetupPage";
import { AltsPage } from "@/features/alts/ui/AltsPage";
import { ActivityPage } from "@/features/activity/ui/ActivityPage";
import { AssetsPage } from "@/features/assets/ui/AssetsPage";
import { useAuthContext } from "@/features/auth/state/AuthContext";
import { AuthPage } from "@/features/auth/ui/AuthPage";
import { BotsPage } from "@/features/bots/ui/BotsPage";
import { ChannelsPage } from "@/features/channels/ui/ChannelsPage";
import { AudioPage } from "@/features/community/ui/AudioPage";
import { CommandsPage } from "@/features/community/ui/CommandsPage";
import { WelcomePage } from "@/features/community/ui/WelcomePage";
import { ProfilesPage } from "@/features/community/ui/ProfilesPage";
import { RulesPage } from "@/features/community/ui/RulesPage";
import { ExtrasPage } from "@/features/community/ui/ExtrasPage";
import { OnboardingPage } from "@/features/community/ui/OnboardingPage";
import { StaffPage } from "@/features/community/ui/StaffPage";
import { TeamsPage } from "@/features/community/ui/TeamsPage";
import { LevelsPage } from "@/features/levels/ui/LevelsPage";
import { MembersPage } from "@/features/members/ui/MembersPage";
import { CasesPage } from "@/features/moderation/ui/CasesPage";
import { OverviewPage } from "@/features/overview/ui/OverviewPage";
import { PermissionsPage } from "@/features/permissions/ui/PermissionsPage";
import { RolesPage } from "@/features/roles/ui/RolesPage";
import { AutomodPage } from "@/features/settings/ui/AutomodPage";
import { GeneralPage } from "@/features/settings/ui/GeneralPage";
import { SecurityPage } from "@/features/settings/ui/SecurityPage";
import { TicketsPage } from "@/features/tickets/ui/TicketsPage";
import { VoicePage } from "@/features/voice/ui/VoicePage";
import { ServerLayout } from "@/shared/ui/ServerLayout";
import { Dialogs } from "@/shared/ui/Dialogs";
import { Toasts } from "@/shared/ui/Toasts";
import { FormsPage } from "@/features/forms/ui/FormsPage";
import { SidebarPage } from "@/features/sidebar/ui/SidebarPage";

export default function App() {
  const { user, ready } = useAuthContext();
  useInvite(Boolean(user));
  if (!ready) return <p className="p-8 text-muted">Loading…</p>;

  return (
    <BrowserRouter>
      {!user ? <AuthPage /> : (
        <Routes>
          <Route index element={<BotsPage />} />
          <Route path="bots/:botId/access" element={<AccessPage />} />
          <Route path="bots/:botId/:guildId" element={<ServerLayout />}>
            <Route index element={<OverviewPage />} />
            <Route path="automod" element={<AutomodPage />} />
            <Route path="security" element={<SecurityPage />} />
            <Route path="cases" element={<CasesPage />} />
            <Route path="assets" element={<AssetsPage />} />
            <Route path="members" element={<MembersPage />} />
            <Route path="roles" element={<RolesPage />} />
            <Route path="sidebar" element={<SidebarPage />} />
            <Route path="channels" element={<ChannelsPage />} />
            <Route path="permissions" element={<PermissionsPage />} />
            <Route path="voice" element={<VoicePage />} />
            <Route path="levels" element={<LevelsPage />} />
            <Route path="tickets" element={<TicketsPage />} />
            <Route path="staff" element={<StaffPage />} />
            <Route path="teams" element={<TeamsPage />} />
            <Route path="onboarding" element={<OnboardingPage />} />
            <Route path="commands" element={<CommandsPage />} />
            <Route path="welcome" element={<WelcomePage />} />
            <Route path="alts" element={<AltsPage />} />
            <Route path="workspace" element={<WorkspacePage />} />
            <Route path="profiles" element={<ProfilesPage />} />
            <Route path="setup" element={<SetupPage />} />
            <Route path="bots" element={<OtherBotsPage />} />
            <Route path="rules" element={<RulesPage />} />
            <Route path="forms" element={<FormsPage />} />
            <Route path="extras" element={<ExtrasPage />} />
            <Route path="audio" element={<AudioPage />} />
            <Route path="activity" element={<ActivityPage />} />
            <Route path="settings" element={<GeneralPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
      <Dialogs />
      <Toasts />
    </BrowserRouter>
  );
}
