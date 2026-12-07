package com.cricketlegend.service.support;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.cricketlegend.domain.ClubProfile;
import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.MatchSide;
import com.cricketlegend.domain.MatchSidePlayer;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.domain.TeamManagerAssignment;
import com.cricketlegend.domain.TeamManagerKind;
import com.cricketlegend.dto.MatchDayContactDto;
import com.cricketlegend.repository.ClubProfileRepository;
import com.cricketlegend.repository.LeagueSeasonRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.TeamManagerAssignmentRepository;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * docs/specs/172 Test Plan, unit tier: the one visibility rule of the match-day contact. Window (from 18:00 the evening before,
 * until the match start plus the club's hours), selected only, cancelled never, blank phone dropped, and the names read never
 * returns a number.
 */
@SuppressWarnings("unchecked")
class MatchDayContactsTest {

    private final UUID clubId = UUID.randomUUID();
    private final UUID teamId = UUID.randomUUID();
    private final UUID seasonId = UUID.randomUUID();

    private TeamManagerAssignmentRepository assignments;
    private TeamManagerAccess access;
    private ClubProfileRepository clubProfiles;
    private PersonRepository people;
    private MatchDayContacts contacts;

    private Instant kickOff;
    private Match match;
    private PlayerProfile player;
    private HeldPlayer held;
    private MatchSide side;
    private Map<UUID, List<MatchSidePlayer>> xi;
    private Person phoned;
    private TeamManagerAssignment phonedAssignment;

    @BeforeEach
    void setUp() {
        assignments = mock(TeamManagerAssignmentRepository.class);
        access = mock(TeamManagerAccess.class);
        clubProfiles = mock(ClubProfileRepository.class);
        people = mock(PersonRepository.class);
        LeagueSeasonRepository leagueSeasons = mock(LeagueSeasonRepository.class);
        contacts = new MatchDayContacts(assignments, access, leagueSeasons, clubProfiles, people);

        kickOff = LocalDate.of(2031, 6, 14).atTime(12, 0).atZone(ZoneId.systemDefault()).toInstant();
        match = Match.builder().id(UUID.randomUUID()).clubId(clubId).homeTeamId(teamId).seasonId(seasonId).matchDate(kickOff)
                .active(true).build();
        player = PlayerProfile.builder().id(UUID.randomUUID()).personId(UUID.randomUUID()).clubId(clubId).build();
        held = new HeldPlayer("self:" + player.getId(), Person.builder().id(player.getPersonId()).build(),
                Person.builder().id(player.getPersonId()).build(), player, null);
        side = MatchSide.builder().id(UUID.randomUUID()).matchId(match.getId()).teamId(teamId).announced(true).build();
        xi = Map.of(side.getId(), List.of(MatchSidePlayer.builder().matchSideId(side.getId()).playerProfileId(player.getId()).build()));
        when(clubProfiles.findById(clubId)).thenReturn(Optional.of(ClubProfile.builder().clubId(clubId).build())); // 24 hours
        when(people.findAllById(any())).thenAnswer(i -> new ArrayList<>(managers));
        org.mockito.Mockito.doAnswer(i -> ((List<TeamManagerAssignment>) i.getArgument(0)).stream()
                .map(r -> new TeamManagerAccess.Held(r, true, null)).toList()).when(access).evaluate(any());

        phoned = manager("Mo", "0821234567");
        phonedAssignment = assign(phoned);
    }

    private final List<Person> managers = new ArrayList<>();
    private final List<TeamManagerAssignment> rows = new ArrayList<>();

    private Person manager(String first, String phone) {
        Person p = Person.builder().id(UUID.randomUUID()).firstName(first).lastName("Manager").phone(phone).build();
        managers.add(p);
        return p;
    }

    private TeamManagerAssignment assign(Person p) {
        TeamManagerAssignment a = TeamManagerAssignment.builder().id(UUID.randomUUID()).clubId(clubId).personId(p.getId()).teamId(teamId)
                .kind(TeamManagerKind.MATCH).matchId(match.getId()).build();
        rows.add(a);
        when(assignments.findByTeamIdIn(any())).thenReturn(rows);
        return a;
    }

    private List<MatchDayContactDto> names(Instant now) {
        return contacts.contacts(held, match, Set.of(teamId), List.of(side), xi, now);
    }

    private Instant eveningBefore(int hour, int minute) {
        return LocalDate.of(2031, 6, 13).atTime(hour, minute).atZone(ZoneId.systemDefault()).toInstant();
    }

    @Test
    void aSelectedPlayerSeesTheManagersNameAndRoleAndNeverANumber() {
        List<MatchDayContactDto> result = names(eveningBefore(18, 0));

        assertThat(result).containsExactly(new MatchDayContactDto(phoned.getId(), "Mo", "Team Manager"));
        assertThat(MatchDayContactDto.class.getRecordComponents()).extracting(c -> c.getName())
                .containsExactly("managerId", "firstName", "role");
    }

    @Test
    void theWindowOpensAtSixInTheEveningBeforeAndNotAMinuteEarlier() {
        assertThat(names(eveningBefore(17, 59))).isEmpty();
        assertThat(names(eveningBefore(18, 0))).hasSize(1);
        assertThat(names(kickOff.minus(Duration.ofHours(1)))).hasSize(1);
        assertThat(names(kickOff)).hasSize(1);
    }

    @Test
    void theWindowClosesAtTheEndOfTheManagersAccessWindowAfterTheStart() {
        assertThat(names(kickOff.plus(Duration.ofHours(24)).minusSeconds(1))).hasSize(1);
        assertThat(names(kickOff.plus(Duration.ofHours(24)))).isEmpty();
        assertThat(names(kickOff.plus(Duration.ofDays(3)))).isEmpty();
    }

    @Test
    void theClubsOwnAccessHoursMoveTheClosingTime() {
        when(clubProfiles.findById(clubId)).thenReturn(Optional.of(ClubProfile.builder().clubId(clubId).teamManagerAccessHours(6).build()));

        assertThat(names(kickOff.plus(Duration.ofHours(5)))).hasSize(1);
        assertThat(names(kickOff.plus(Duration.ofHours(6)))).isEmpty();
    }

    @Test
    void aCancelledMatchOffersNothing() {
        match.setActive(false);

        assertThat(names(kickOff)).isEmpty();
    }

    @Test
    void aMatchWithNoDateOffersNothing() {
        match.setMatchDate(null);

        assertThat(names(kickOff)).isEmpty();
    }

    @Test
    void onlyASelectedPlayerIsOfferedAnyone() {
        // announced, but the player is not in the XI or the twelfth man
        Map<UUID, List<MatchSidePlayer>> others = Map.of(side.getId(),
                List.of(MatchSidePlayer.builder().matchSideId(side.getId()).playerProfileId(UUID.randomUUID()).build()));
        assertThat(contacts.contacts(held, match, Set.of(teamId), List.of(side), others, kickOff)).isEmpty();

        // not announced yet
        side.setAnnounced(false);
        assertThat(names(kickOff)).isEmpty();

        // the twelfth man is selected
        side.setAnnounced(true);
        side.setTwelfthManPlayerId(player.getId());
        assertThat(contacts.contacts(held, match, Set.of(teamId), List.of(side), others, kickOff)).hasSize(1);
    }

    @Test
    void aPlayerOutsideTheMatchsTeamsOrWithNoTeamsIsOfferedNothing() {
        assertThat(contacts.contacts(held, match, Set.of(UUID.randomUUID()), List.of(side), xi, kickOff)).isEmpty();
        assertThat(contacts.contacts(held, match, Set.of(), List.of(side), xi, kickOff)).isEmpty();
        assertThat(contacts.contacts(held, match, null, List.of(side), xi, kickOff)).isEmpty();
    }

    @Test
    void aManagerWithABlankOrMissingPhoneIsDroppedAndOnlyThePhonedOneIsOffered() {
        assign(manager("Blank", "   "));
        assign(manager("None", null));
        assign(manager("Empty", ""));

        assertThat(names(kickOff)).extracting(MatchDayContactDto::firstName).containsExactly("Mo");
    }

    @Test
    void aManagerWhoseAssignmentIsNotActiveIsNotOffered() {
        org.mockito.Mockito.doReturn(List.of(new TeamManagerAccess.Held(phonedAssignment, false, null))).when(access).evaluate(any());

        assertThat(names(kickOff)).isEmpty();
    }

    @Test
    void aManagerOfAnotherMatchOrAnotherClubIsNotOffered() {
        rows.clear();
        TeamManagerAssignment otherMatch = TeamManagerAssignment.builder().id(UUID.randomUUID()).clubId(clubId).personId(phoned.getId())
                .teamId(teamId).kind(TeamManagerKind.MATCH).matchId(UUID.randomUUID()).build();
        TeamManagerAssignment otherClub = TeamManagerAssignment.builder().id(UUID.randomUUID()).clubId(UUID.randomUUID())
                .personId(phoned.getId()).teamId(teamId).kind(TeamManagerKind.MATCH).matchId(match.getId()).build();
        rows.add(otherMatch);
        rows.add(otherClub);

        assertThat(names(kickOff)).isEmpty();
    }

    @Test
    void aManagerAssignedOnlyToTheOtherSidesTeamIsNeverOffered() {
        UUID otherTeam = UUID.randomUUID();
        match.setAwayTeamId(otherTeam);
        rows.clear();
        rows.add(TeamManagerAssignment.builder().id(UUID.randomUUID()).clubId(clubId).personId(phoned.getId()).teamId(otherTeam)
                .kind(TeamManagerKind.MATCH).matchId(match.getId()).build());
        // the repository answers for the teams it is asked about, as the real query does
        when(assignments.findByTeamIdIn(any())).thenAnswer(i -> {
            java.util.Collection<UUID> asked = i.getArgument(0);
            return rows.stream().filter(r -> asked.contains(r.getTeamId())).toList();
        });

        assertThat(names(kickOff)).isEmpty();
    }

    @Test
    void theSameManagerAssignedTwiceIsOfferedOnce() {
        assign(phoned);

        assertThat(names(kickOff)).hasSize(1);
    }

    @Test
    void offersCarryThePersonSoTheSeparateReadCanReturnTheNumber() {
        List<MatchDayContacts.Offer> offers = contacts.offers(held, match, Set.of(teamId), List.of(side), xi, kickOff);

        assertThat(offers).hasSize(1);
        assertThat(offers.get(0).manager().getPhone()).isEqualTo("0821234567");
    }

    @Test
    void noAssignmentsMeansNoOffers() {
        rows.clear();

        assertThat(names(kickOff)).isEmpty();
    }
}
