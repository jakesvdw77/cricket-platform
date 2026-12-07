package com.cricketlegend.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.cricketlegend.domain.Match;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.domain.TeamSquadMember;
import com.cricketlegend.dto.MatchDayContactNumberDto;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.repository.MatchRepository;
import com.cricketlegend.repository.MatchSidePlayerRepository;
import com.cricketlegend.repository.MatchSideRepository;
import com.cricketlegend.repository.TeamSquadMemberRepository;
import com.cricketlegend.service.support.HeldPlayer;
import com.cricketlegend.service.support.MatchDayContacts;
import com.cricketlegend.service.support.MyPlayerAccess;
import com.cricketlegend.service.support.PlayerArea;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.TestingAuthenticationToken;

/**
 * docs/specs/172 Test Plan, unit tier: the separate number read. It asks the one visibility rule; anything outside the rule is
 * the same 404; the Schedule switch gates it; the number comes back trimmed.
 */
class MatchDayContactServiceImplTest {

    private final TestingAuthenticationToken auth = new TestingAuthenticationToken("sub", null);
    private final UUID clubId = UUID.randomUUID();
    private final UUID seasonId = UUID.randomUUID();
    private final UUID teamId = UUID.randomUUID();

    private MyPlayerAccess access;
    private MatchRepository matches;
    private TeamSquadMemberRepository squads;
    private MatchDayContacts rule;
    private MatchDayContactServiceImpl service;
    private HeldPlayer held;
    private Match match;
    private Person manager;

    @BeforeEach
    void setUp() {
        access = mock(MyPlayerAccess.class);
        matches = mock(MatchRepository.class);
        squads = mock(TeamSquadMemberRepository.class);
        rule = mock(MatchDayContacts.class);
        MatchSideRepository sides = mock(MatchSideRepository.class);
        MatchSidePlayerRepository sidePlayers = mock(MatchSidePlayerRepository.class);
        service = new MatchDayContactServiceImpl(access, matches, squads, sides, sidePlayers, rule);
        PlayerProfile profile = PlayerProfile.builder().id(UUID.randomUUID()).personId(UUID.randomUUID()).clubId(clubId).build();
        Person caller = Person.builder().id(UUID.randomUUID()).build();
        held = new HeldPlayer("self:1", caller, caller, profile, null);
        when(access.resolve(auth, "self:1", PlayerArea.SCHEDULE)).thenReturn(held);
        match = Match.builder().id(UUID.randomUUID()).clubId(clubId).seasonId(seasonId).homeTeamId(teamId).active(true).build();
        when(matches.findById(match.getId())).thenReturn(Optional.of(match));
        when(squads.findByPlayerProfileId(profile.getId()))
                .thenReturn(List.of(TeamSquadMember.builder().teamId(teamId).seasonId(seasonId).playerProfileId(profile.getId()).build()));
        manager = Person.builder().id(UUID.randomUUID()).firstName("Mo").phone("  082 123 4567 ").build();
        when(sides.findByMatchIdIn(any())).thenReturn(List.of());
    }

    private void offer(Person... people) {
        when(rule.offers(any(), any(), any(), any(), any(), any(Instant.class)))
                .thenReturn(java.util.Arrays.stream(people).map(MatchDayContacts.Offer::new).toList());
    }

    @Test
    void aManagerInsideTheRuleGivesTheFirstNameAndTheTrimmedNumber() {
        offer(manager);

        MatchDayContactNumberDto number = service.get(auth, "self:1", match.getId(), manager.getId());

        assertThat(number.firstName()).isEqualTo("Mo");
        assertThat(number.phone()).isEqualTo("082 123 4567");
    }

    @Test
    void aManagerNotOfferedByTheRuleIsNotFound() {
        offer(); // outside the window, not selected, cancelled or blank phone: all the same empty answer

        assertThatThrownBy(() -> service.get(auth, "self:1", match.getId(), manager.getId())).isInstanceOf(NotFoundException.class);
    }

    @Test
    void anotherManagerThanTheOfferedOneIsNotFound() {
        offer(manager);

        assertThatThrownBy(() -> service.get(auth, "self:1", match.getId(), UUID.randomUUID())).isInstanceOf(NotFoundException.class);
    }

    @Test
    void aMatchOfAnotherClubOrAnUnknownMatchIsNotFound() {
        offer(manager);
        match.setClubId(UUID.randomUUID());

        assertThatThrownBy(() -> service.get(auth, "self:1", match.getId(), manager.getId())).isInstanceOf(NotFoundException.class);
        assertThatThrownBy(() -> service.get(auth, "self:1", UUID.randomUUID(), manager.getId())).isInstanceOf(NotFoundException.class);
    }

    @Test
    void aScheduleSwitchedOffAccountIsRefusedBeforeAnythingIsLookedUp() {
        when(access.resolve(auth, "self:2", PlayerArea.SCHEDULE)).thenThrow(new AccessDeniedException("off"));

        assertThatThrownBy(() -> service.get(auth, "self:2", match.getId(), manager.getId())).isInstanceOf(AccessDeniedException.class);
        org.mockito.Mockito.verifyNoInteractions(matches, rule);
    }
}
