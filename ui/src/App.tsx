import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from '@mui/material/styles'
import CssBaseline from '@mui/material/CssBaseline'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { baseTheme } from './theme'
import LandingPage from './pages/view/LandingPage'
import { FullPageLoader } from './components/CricketBallLoader'
import { StatusScreen } from './components/StatusScreen'
import { ConnectionGuard } from './components/ConnectionGuard'
import { AppErrorBoundary } from './components/AppErrorBoundary'
import { ConsentGate } from './components/ConsentGate'
import { useSigningOut } from './auth/signOut'
import Login from './pages/view/Login'
import Register from './pages/view/Register'
import PostLoginRedirect from './pages/view/PostLoginRedirect'
import FindYourPlayersPage from './pages/view/FindYourPlayersPage'
import ConsentPage from './pages/view/ConsentPage'
import ProfileChooserPage from './pages/view/ProfileChooserPage'
import MyInvitationsPage from './pages/view/MyInvitationsPage'
import MyPlayersPage from './pages/view/MyPlayersPage'
import MyAccountPage from './pages/view/MyAccountPage'
import MyPreferencesPage from './pages/view/MyPreferencesPage'
import TeamManagerPage from './pages/view/teamManager/TeamManagerPage'
import ScorerPage from './pages/view/scorer/ScorerPage'
import FollowingPage from './pages/view/following/FollowingPage'
import FollowInvitePage from './pages/view/following/FollowInvitePage'
import MyPlayerPage, { LegacyDetailsRedirect } from './pages/view/MyPlayerPage'
import AccessPage from './pages/manage/access/AccessPage'
import PlayerAccountsTab from './pages/manage/access/PlayerAccountsTab'
import PeopleTab from './pages/manage/access/PeopleTab'
import RolesTab from './pages/manage/access/RolesTab'
import AdminHome from './pages/admin/AdminHome'
import AdminDashboard from './pages/admin/AdminDashboard'
import ManagerHome from './pages/manage/ManagerHome'
import ManagerOverviewPage from './pages/manage/ManagerOverviewPage'
import ManageClubProfilePage from './pages/manage/ManageClubProfilePage'
import ClubOverviewPage from './pages/manage/ClubOverviewPage'
import GalleryPage from './pages/manage/GalleryPage'
import TutorialsPage from './pages/manage/TutorialsPage'
import CommunicationPage from './pages/manage/communication/CommunicationPage'
import ComposeMessagePage from './pages/manage/communication/ComposeMessagePage'
import MessageDetailPage from './pages/manage/communication/MessageDetailPage'
import ClubContactList from './pages/manage/ClubContactList'
import ClubContactFormPage from './pages/manage/ClubContactFormPage'
import ClubContactDetailPage from './pages/manage/ClubContactDetailPage'
import SponsorList from './pages/manage/SponsorList'
import SponsorFormPage from './pages/manage/SponsorFormPage'
import SponsorDetailPage from './pages/manage/SponsorDetailPage'
import SponsorContactList from './pages/manage/SponsorContactList'
import SponsorContactFormPage from './pages/manage/SponsorContactFormPage'
import SponsorContactDetailPage from './pages/manage/SponsorContactDetailPage'
import ClubStructure from './pages/manage/ClubStructure'
import TeamDirectory from './pages/manage/TeamDirectory'
import TeamFormPage from './pages/manage/TeamFormPage'
import TeamDetailPage from './pages/manage/TeamDetailPage'
import TeamList from './pages/manage/TeamList'
import PlayerList from './pages/manage/PlayerList'
import PlayerFormPage from './pages/manage/PlayerFormPage'
import PlayerDetailPage from './pages/manage/PlayerDetailPage'
import LeaderboardsPage from './pages/manage/leaderboards/LeaderboardsPage'
import PlayerStatsPage from './pages/manage/playerStats/PlayerStatsPage'
import TeamStatsPage from './pages/manage/teamStats/TeamStatsPage'
import TeamAnalysisPage from './pages/manage/teamAnalysis/TeamAnalysisPage'
import LeagueList from './pages/manage/LeagueList'
import LeagueFormPage from './pages/manage/LeagueFormPage'
import { LeagueEditRoute } from './pages/manage/LeagueEditRoute'
import LeagueViewLayout from './pages/manage/league/LeagueViewLayout'
import LeagueIndexRedirect from './pages/manage/league/LeagueIndexRedirect'
import LeagueScheduleView from './pages/manage/league/LeagueScheduleView'
import LeagueTeamsView from './pages/manage/league/LeagueTeamsView'
import LeagueConditionsView from './pages/manage/league/LeagueConditionsView'
import LeagueContactFormPage from './pages/manage/LeagueContactFormPage'
import LeagueContactDetailPage from './pages/manage/LeagueContactDetailPage'
import SeasonList from './pages/manage/SeasonList'
import SeasonFormPage from './pages/manage/SeasonFormPage'
import SeasonDetailPage from './pages/manage/SeasonDetailPage'
import FieldsPage from './pages/manage/fields/FieldsPage'
import FieldFormPage from './pages/manage/fields/FieldFormPage'
import FieldDetailPage from './pages/manage/fields/FieldDetailPage'
import MatchList from './pages/manage/MatchList'
import ResultCapturePage from './pages/manage/results/ResultCapturePage'
import ResultDetailPage from './pages/manage/results/ResultDetailPage'
import ResultImportPage from './pages/manage/results/import/ResultImportPage'
import ImportResumePage from './pages/manage/imports/ImportResumePage'
import LeagueScheduleImportPage from './pages/manage/leagueImport/LeagueScheduleImportPage'
import ResultList from './pages/manage/results/ResultList'
import MatchFormPage from './pages/manage/MatchFormPage'
import MatchDetailPage from './pages/manage/MatchDetailPage'
import TeamSelectionHubLayout from './pages/manage/teamSelection/TeamSelectionHubLayout'
import SelectTeamPage from './pages/manage/teamSelection/SelectTeamPage'
import MatchesView from './pages/manage/teamSelection/MatchesView'
import PlayersView from './pages/manage/teamSelection/PlayersView'
import SlotsView from './pages/manage/teamSelection/SlotsView'
import BattingOrderView from './pages/manage/teamSelection/BattingOrderView'
import AvailabilityPollsDashboard from './pages/manage/AvailabilityPollsDashboard'
import NewPollPage from './pages/manage/NewPollPage'
import GroupPollResponsesPage from './pages/manage/GroupPollResponsesPage'
import PlayerAvailabilityPage from './pages/manage/PlayerAvailabilityPage'
import SquadPollResponsesPage from './pages/manage/SquadPollResponsesPage'
import PublicAvailabilityPoll from './pages/view/PublicAvailabilityPoll'
import PublicSectionAvailabilityRound from './pages/view/PublicSectionAvailabilityRound'
import PlayerHome from './pages/view/PlayerHome'
import PlayerProfile from './pages/view/PlayerProfile'
import AdminFieldsPage from './pages/admin/fields/AdminFieldsPage'
import AdminFieldDetailPage from './pages/admin/fields/AdminFieldDetailPage'
import AdminFieldFormPage from './pages/admin/fields/AdminFieldFormPage'
import ConfigurationHome from './pages/admin/ConfigurationHome'
import ClubList from './pages/admin/ClubList'
import ClubFormPage from './pages/admin/ClubFormPage'
import ProductList from './pages/admin/ProductList'
import ProductFormPage from './pages/admin/ProductFormPage'
import SubscriptionList from './pages/admin/SubscriptionList'
import SubscriptionFormPage from './pages/admin/SubscriptionFormPage'
import EmailSettings from './pages/admin/EmailSettings'
import { EmptyState } from './components/EmptyState'
import GuidePage from './pages/view/GuidePage'
import GuidesPage from './pages/view/GuidesPage'
import CoursePage from './pages/view/CoursePage'
import SectionAvailabilityRedirect from './pages/manage/SectionAvailabilityRedirect'
import AvailabilityHubLayout from './pages/manage/availability/AvailabilityHubLayout'
import AvailabilityCoveragePage from './pages/manage/availability/coverage/AvailabilityCoveragePage'
import PlayerAvailabilityRedirect from './pages/manage/availability/PlayerAvailabilityRedirect'

const queryClient = new QueryClient()

// Root domain (vendor marketing site, docs/specs/004-landing-page.md) vs. a
// club subdomain (e.g. riverside.localhost) — window.location.hostname already
// excludes the port, so this compares cleanly against VITE_ROOT_DOMAIN.
const isRootDomain = window.location.hostname === (import.meta.env.VITE_ROOT_DOMAIN?.split(':')[0] ?? 'localhost')

function App() {
  const signingOut = useSigningOut()
  return (
    <ThemeProvider theme={baseTheme}>
      <CssBaseline />
      {signingOut && <FullPageLoader variant="backdrop" overlay message="Signing you out" />}
      <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ConnectionGuard>
        <BrowserRouter>
          <Routes>
            {/* A club address has no public home page yet (the old UpcomingMatches placeholder never loaded for a signed-out
                visitor), so it goes to sign-in; a signed-in person is carried on by /post-login. */}
            <Route path="/" element={isRootDomain ? <LandingPage /> : <Navigate to="/login" replace />} />
            {/* /login, /post-login, and /admin are club-agnostic — a platform admin's (and,
                as of docs/specs/016, a CLUB_ADMIN's) RoleAssignment has no club scope resolved
                from the URL (docs/specs/001), so these run on the root domain directly as well
                as every club subdomain, without resolving any Club. */}
            {/* docs/specs/167: a tutorial guide on its own public page, on the root domain and every club address. */}
            <Route path="/guides" element={<GuidesPage />} />
            <Route path="/guides/course/:course" element={<CoursePage />} />
            <Route path="/guides/:id" element={<GuidePage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/post-login" element={<PostLoginRedirect />} />
            {/* docs/specs/168: the consent screen sits outside the gate; every signed-in route group below it is inside. */}
            <Route path="/consent" element={<ConsentPage />} />
            {/* docs/specs/032-match-availability-polls.md: the poll's own public, no-login
                response page — top-level and unguarded, outside both the /manage and /player
                route trees, since it must render with zero shell for a visitor with no session
                at all. */}
            <Route path="/poll/:pollId" element={<PublicAvailabilityPoll />} />

            {/* docs/specs/063-section-availability-and-flexible-squads.md Part A: the same
                no-shell, unguarded, pre-login posture as the poll route above, scoped to a
                SectionAvailabilityRound (one shared link per section per day, covering both
                Morning/Afternoon brackets) instead of a MatchAvailabilityPoll. */}
            <Route path="/section-availability/:roundId" element={<PublicSectionAvailabilityRound />} />

            <Route element={<ConsentGate />}>
              <Route path="/welcome" element={<FindYourPlayersPage />} />
              <Route path="/choose-profile" element={<ProfileChooserPage />} />
              <Route path="/account" element={<MyPlayersPage />} />
              <Route path="/account/options" element={<MyAccountPage />} />
              <Route path="/account/preferences" element={<MyPreferencesPage />} />
              <Route path="/account/invitations" element={<MyInvitationsPage />} />
              {/* docs/specs/164: the Team Manager Hub view has no player key, so it sits outside /account/players/:key. The splat also matches the bare address. */}
              <Route path="/account/team-manager/*" element={<TeamManagerPage />} />
              {/* docs/specs/165: the Match Scorer Hub view, also key-less. */}
              <Route path="/account/scorer/*" element={<ScorerPage />} />
              {/* docs/specs/171: the Following area (players this person follows, Stats and Results only) is key-less too. */}
              <Route path="/account/following/*" element={<FollowingPage />} />
              {/* docs/specs/171: the page a follow share link opens. Inside the gate so a signed-in person sees the consent screen first; a signed-out visitor passes through. */}
              <Route path="/follow/:token" element={<FollowInvitePage />} />
              <Route path="/account/players/:key" element={<MyPlayerPage />} />
              <Route path="/account/players/:key/details" element={<LegacyDetailsRedirect />} />
              <Route path="/account/players/:key/:section" element={<MyPlayerPage />} />
              <Route path="/account/players/:key/:section/:sub" element={<MyPlayerPage />} />
              <Route path="/account/players/:key/:section/:sub/:leaf" element={<MyPlayerPage />} />
              <Route path="/account/players/:key/:section/:sub/:leaf/:extra" element={<MyPlayerPage />} />

              {/* System Admin shell — docs/specs/006-post-login-home-shells.md. Dashboard is
                  real (005's platform_admin identity check); every other section is a
                  placeholder pending its own future spec. */}
              <Route path="/admin" element={<AdminHome />}>
                <Route index element={<AdminDashboard />} />
                <Route path="onboarding" element={<ClubList />} />
                <Route path="onboarding/new" element={<ClubFormPage />} />
                <Route path="onboarding/:id/edit" element={<ClubFormPage />} />
                <Route path="whitelisting" element={<EmptyState title="Whitelisting" description="Coming soon." />} />
                {/* Promoted out of Configuration to its own top-level item — Subscriptions is a
                    day-to-day billing workflow, not a system config an admin sets up once (that's
                    what Configuration's Products/System Settings cards are for). Was briefly
                    registered as the placeholder "Subscriptions & Invoices" at /admin/invoices. */}
                <Route path="billing" element={<SubscriptionList />} />
                <Route path="billing/new" element={<SubscriptionFormPage />} />
                <Route path="billing/:id/edit" element={<SubscriptionFormPage />} />
                <Route path="leagues" element={<EmptyState title="Leagues" description="Coming soon." />} />
                {/* docs/specs/099-fields-directory.md: the platform admin's field verification queue. */}
                <Route path="fields" element={<AdminFieldsPage />} />
                <Route path="fields/:fieldId" element={<AdminFieldDetailPage />} />
                <Route path="fields/:fieldId/edit" element={<AdminFieldFormPage />} />
                <Route path="configuration">
                  <Route index element={<ConfigurationHome />} />
                  <Route path="products" element={<ProductList />} />
                  <Route path="products/new" element={<ProductFormPage />} />
                  <Route path="products/:id/edit" element={<ProductFormPage />} />
                  <Route path="email" element={<EmailSettings />} />
                  <Route path="discounts" element={<EmptyState title="Discounts & Promotions" description="Coming soon." />} />
                  <Route path="invoicing" element={<EmptyState title="Invoicing" description="Coming soon." />} />
                  <Route path="settings" element={<EmptyState title="System Settings" description="Coming soon." />} />
                </Route>
                <Route path="profile" element={<EmptyState title="Profile" description="Coming soon." />} />
              </Route>

              {/* Club/Team Manager shell — ManagerHome now has a real backend-verified auth gate
                  (docs/specs/020-club-manager-access.md, checking clubAdminClubIds from
                  /api/v1/me/activate). Club Profile is real; every other card still routes to an
                  EmptyState placeholder pending 001's Section/Team model. */}
              <Route path="/manage" element={<ManagerHome />}>
                <Route index element={<ManagerOverviewPage />} />
                {/* docs/specs/056-club-profile-overview.md: club-profile is now the new consolidated,
                    view-first overview page — the previous edit-first ManageClubProfilePage moves one
                    level deeper, to club-profile/edit, reached via the overview's own "Edit profile"
                    action. */}
                <Route path="club-profile" element={<ClubOverviewPage />} />
                <Route path="club-profile/edit" element={<ManageClubProfilePage />} />
                <Route path="club-contacts" element={<ClubContactList />} />
                <Route path="club-contacts/new" element={<ClubContactFormPage />} />
                {/* docs/specs/036-view-first-record-detail-screens.md: the new read-only view
                    screen — a bare :id route, sibling to the existing :id/edit route, reached by
                    clicking a card; the edit route stays reachable only via the view screen's own
                    Edit action (or "Add" from the list, for a record that doesn't exist yet). */}
                <Route path="club-contacts/:id" element={<ClubContactDetailPage />} />
                <Route path="club-contacts/:id/edit" element={<ClubContactFormPage />} />
                <Route path="sponsors" element={<SponsorList />} />
                <Route path="sponsors/new" element={<SponsorFormPage />} />
                <Route path="sponsors/:id" element={<SponsorDetailPage />} />
                <Route path="sponsors/:id/edit" element={<SponsorFormPage />} />
                {/* docs/specs/024-sponsor-contacts.md: a sponsor's named contacts, one level deeper
                    than sponsors/:id/edit — reads sponsorId from the route (not :id, to avoid
                    clashing with the sibling sponsors/:id/edit route param name). */}
                <Route path="sponsors/:sponsorId/contacts" element={<SponsorContactList />} />
                <Route path="sponsors/:sponsorId/contacts/new" element={<SponsorContactFormPage />} />
                <Route path="sponsors/:sponsorId/contacts/:contactId" element={<SponsorContactDetailPage />} />
                <Route path="sponsors/:sponsorId/contacts/:contactId/edit" element={<SponsorContactFormPage />} />
                <Route path="sections" element={<ClubStructure />} />
                {/* docs/specs/026-teams.md: the club-wide Teams directory (006's pre-existing nav
                    card finally gets a real screen) plus the section-scoped flow reached from
                    SectionDetailPanel's "Manage Teams" entry point. sectionId/teamId are route
                    params (not Outlet context), matching SponsorContactList/SponsorContactFormPage's
                    nested-route precedent. */}
                <Route path="teams" element={<TeamDirectory />} />
                <Route path="teams/new" element={<TeamFormPage />} />
                <Route path="sections/:sectionId/teams" element={<TeamList />} />
                <Route path="sections/:sectionId/teams/new" element={<TeamFormPage />} />
                <Route path="sections/:sectionId/teams/:teamId" element={<TeamDetailPage />} />
                <Route path="sections/:sectionId/teams/:teamId/edit" element={<TeamFormPage />} />
                {/* docs/specs/028-players.md: the club-wide Players roster (006's pre-existing nav
                    card finally gets a real screen). playerId is a route param (:playerId?),
                    matching ClubContactFormPage/TeamFormPage's create/edit-via-optional-param
                    shape. */}
                <Route path="players" element={<PlayerList />} />
                <Route path="players/new" element={<PlayerFormPage />} />
                <Route path="players/:playerId" element={<PlayerDetailPage />} />
                <Route path="players/:playerId/edit" element={<PlayerFormPage />} />
                {/* docs/specs/103-player-stats.md: one player's statistics breakdown */}
                <Route path="players/:playerId/stats" element={<PlayerStatsPage />} />
                {/* docs/specs/116-team-stats.md: one team's statistics page (opened from the Teams tab and the Team detail Statistics card) */}
                <Route path="teams/:teamId/stats" element={<TeamStatsPage />} />
                {/* docs/specs/151: the shape of a team's squad for a season (bowlers, batters, keepers, batting order, gaps) */}
                <Route path="teams/:teamId/analysis" element={<TeamAnalysisPage />} />
                {/* docs/specs/029-league-management.md: League/Season/Match administration and
                    match-day squad selection — 006's pre-existing "Fixtures & Results" and "Squads"
                    nav cards finally get real screens. docs/specs/056-club-profile-overview.md
                    dissolved the "fixtures" index hub (ManageFixturesHome) entirely — Leagues/Matches
                    are now reached directly from the dashboard, Seasons from its own Schedule menu
                    item (docs/specs/094-club-structure-and-seasons.md); every fixtures/* sub-route below stays registered unchanged. */}
                <Route path="fixtures/leagues" element={<LeagueList />} />
                <Route path="fixtures/leagues/new" element={<LeagueFormPage />} />
                {/* docs/specs/072-league-view-pages.md: the league view is a layout route (header +
                    view switcher) over three routed views; the bare league URL redirects to the
                    Schedule, keeping ?seasonId=. */}
                <Route path="fixtures/leagues/:leagueId" element={<LeagueViewLayout />}>
                  <Route index element={<LeagueIndexRedirect />} />
                  <Route path="schedule" element={<LeagueScheduleView />} />
                  <Route path="teams" element={<LeagueTeamsView />} />
                  <Route path="conditions" element={<LeagueConditionsView />} />
                </Route>
                <Route path="fixtures/leagues/:leagueId/edit" element={<LeagueEditRoute />} />
                {/* docs/specs/098-league-schedule-import.md: the schedule import wizard, an absolute sibling of the edit route
                    (schedule is a child of the league view layout above, so the wizard must not nest in it). */}
                <Route path="fixtures/leagues/:leagueId/schedule/import" element={<LeagueScheduleImportPage />} />
                {/* docs/specs/054-league-contacts.md: a league's named contacts, one level deeper
                    than fixtures/leagues/:leagueId/edit — no standalone list route, the list itself
                    is embedded in LeagueFormPage's Contacts tab and surfaced as avatars in the
                    league view header (LeagueViewLayout). */}
                <Route path="fixtures/leagues/:leagueId/contacts/new" element={<LeagueContactFormPage />} />
                <Route path="fixtures/leagues/:leagueId/contacts/:contactId" element={<LeagueContactDetailPage />} />
                <Route
                  path="fixtures/leagues/:leagueId/contacts/:contactId/edit"
                  element={<LeagueContactFormPage />}
                />
                <Route path="fixtures/seasons" element={<SeasonList />} />
                <Route path="fixtures/seasons/new" element={<SeasonFormPage />} />
                <Route path="fixtures/seasons/:seasonId" element={<SeasonDetailPage />} />
                <Route path="fixtures/seasons/:seasonId/edit" element={<SeasonFormPage />} />
                <Route path="fixtures/matches" element={<MatchList />} />
                <Route path="fixtures/matches/new" element={<MatchFormPage />} />
                <Route path="fixtures/matches/:matchId" element={<MatchDetailPage />} />
                <Route path="fixtures/matches/:matchId/edit" element={<MatchFormPage />} />
                {/* docs/specs/099-fields-directory.md: the Fields directory in the Schedule group. */}
                <Route path="fixtures/fields" element={<FieldsPage />} />
                <Route path="fixtures/fields/new" element={<FieldFormPage />} />
                <Route path="fixtures/fields/:fieldId" element={<FieldDetailPage />} />
                <Route path="fixtures/fields/:fieldId/edit" element={<FieldFormPage />} />
                {/* docs/specs/100-match-results-core.md: the Results page (the result page and wizard follow). */}
                <Route path="results" element={<ResultList />} />
                {/* docs/specs/104: the import wizard; a static segment, listed before results/:matchId so "import" is never read as a match id. */}
                <Route path="results/import" element={<ResultImportPage />} />
                <Route path="results/:matchId" element={<ResultDetailPage />} />
                <Route path="results/:matchId/capture" element={<ResultCapturePage />} />
                {/* docs/specs/097-import-framework.md: the generic resume route; opens any import batch in the right step. */}
                <Route path="imports/:batchId" element={<ImportResumePage />} />
                {/* docs/specs/103-player-stats.md: season standings and the awards view. */}
                <Route path="leaderboards" element={<LeaderboardsPage />} />
                {/* docs/specs/119 Part 3 and docs/specs/150: Access - People, Roles and Player accounts tabs. */}
                <Route path="permissions" element={<AccessPage />}>
                  <Route index element={<PeopleTab />} />
                  <Route path="roles" element={<RolesTab />} />
                  <Route path="player-accounts" element={<PlayerAccountsTab />} />
                </Route>
                {/* docs/specs/056-club-profile-overview.md: two new dashboard placeholders, same
                    "Coming soon" EmptyState precedent as results/permissions above. */}
                {/* docs/specs/157-photo-gallery.md: the club photo gallery. */}
                <Route path="gallery" element={<GalleryPage />} />
                {/* docs/specs/167-tutorial-guides.md slice 2: the club manager's Tutorials page (Help menu group). */}
                <Route path="tutorials" element={<TutorialsPage />} />
                {/* docs/specs/093-team-selection-hub.md: Squads became Team selection - one layout route (header +
                    Matches | Players | Time slots | Batting order switch); the old URL redirects. */}
                <Route path="squads" element={<Navigate to="/manage/team-selection" replace />} />
                <Route path="team-selection" element={<TeamSelectionHubLayout />}>
                  <Route index element={<Navigate to="matches" replace />} />
                  <Route path="matches" element={<MatchesView />} />
                  <Route path="players" element={<PlayersView />} />
                  <Route path="slots" element={<SlotsView />} />
                  <Route path="batting" element={<BattingOrderView />} />
                </Route>
                {/* docs/specs/093: the Select team page of one side of a match, outside the hub layout (it has its own
                    header). The old Edit Match ?tab=playing-xi links redirect here from MatchFormPage. */}
                <Route path="team-selection/matches/:matchId/sides/:sideId" element={<SelectTeamPage />} />
                {/* docs/specs/161-communication.md: messages from managers to players (replaces the Notifications and Communication placeholders). */}
                <Route path="communication" element={<CommunicationPage />} />
                <Route path="communication/new" element={<ComposeMessagePage />} />
                <Route path="communication/:messageId" element={<MessageDetailPage />} />
                {/* docs/specs/034-availability-polls-dashboard.md: a real, club-wide list of every
                    currently-open availability poll, replacing the earlier "go find the match
                    yourself" stub. */}
                {/* docs/specs/073-availability-hub.md: the Availability hub - one layout route (header +
                    Polls | Players | Coverage switch) around the three views; the sub-flow routes below stay
                    siblings outside it. */}
                <Route path="availability" element={<AvailabilityHubLayout />}>
                  <Route index element={<AvailabilityPollsDashboard />} />
                  <Route path="players" element={<PlayerAvailabilityPage />} />
                  <Route path="coverage" element={<AvailabilityCoveragePage />} />
                </Route>
                {/* docs/specs/064-unified-availability-polls.md: the create screen for both poll kinds
                    (squad or group) behind the dashboard's New poll button. */}
                <Route path="availability/new" element={<NewPollPage />} />
                {/* docs/specs/065-group-poll-responses-view.md: one group poll's responses page,
                    opened from the poll card's Responses button. */}
                <Route path="availability/group/:roundId" element={<GroupPollResponsesPage />} />
                {/* docs/specs/067: the squad poll's Responses page, the same views as the group poll's. */}
                <Route path="availability/squad/:matchId/:pollId" element={<SquadPollResponsesPage />} />
                {/* docs/specs/068-player-availability-grid.md: a season of availability at a glance,
                    separate from the Availability Polls list; 073 moved it to availability/players, the
                    old URL redirects there keeping ?query. */}
                <Route path="player-availability" element={<PlayerAvailabilityRedirect />} />
                {/* 064: 063's own screen folded into the dashboard + NewPollPage - old links (and
                    bookmarks) land on the group branch, keeping ?sectionId=/matchId=. */}
                <Route path="section-availability" element={<SectionAvailabilityRedirect />} />
                <Route path="profile" element={<EmptyState title="Profile" description="Coming soon." />} />
              </Route>

              {/* Player shell — mobile-first bottom tabs; same no-real-auth-yet caveat as
                  Manager above. */}
              <Route path="/player" element={<PlayerHome />}>
                <Route index element={<EmptyState title="Fixtures" description="Coming soon." />} />
                <Route path="results" element={<EmptyState title="Results" description="Coming soon." />} />
                <Route path="availability" element={<EmptyState title="Availability" description="Coming soon." />} />
                <Route path="profile" element={<PlayerProfile />} />
              </Route>
            </Route>
            <Route path="*" element={<StatusScreen kind="not-found" />} />
          </Routes>
        </BrowserRouter>
        </ConnectionGuard>
      </QueryClientProvider>
      </AppErrorBoundary>
    </ThemeProvider>
  )
}

export default App
