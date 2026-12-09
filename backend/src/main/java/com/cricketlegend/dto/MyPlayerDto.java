package com.cricketlegend.dto;

import com.cricketlegend.domain.BattingPosition;
import com.cricketlegend.domain.BattingStance;
import com.cricketlegend.domain.BowlingArm;
import com.cricketlegend.domain.BowlingType;
import com.cricketlegend.domain.PersonLinkLevel;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * {@code myLinkId} is the caller's own person link id (for "Leave", {@code DELETE /me/links/{id}}); null on the
 * adult player's own record.
 * One player as their linked account (or the player) sees them (docs/specs/119, Decision 6). Read-only: name, club,
 * group and team labels, jersey number. Maintainable: the contact, cricket and medical aid fields. {@code
 * canEditMedical} is true for the main agent and the adult player, false for other agents. {@code agents} lists
 * all active agents including the caller (main first, the caller marked {@code you}); link ids and masked emails, and the
 * open invitations sent, only for whoever {@code canManageAgents} (the main agent, or the adult player on their own
 * record). {@code agentCount} counts every active agent including the caller. The date of birth is shown to a linked
 * account on this response only (owner decision), never before a link. No squads, selections,
 * results, statistics, club notes or anyone else's contact details. {@code level} (docs/specs/171) is the caller's own
 * link level, null on the player's own record; the five {@code can*} flags say which Hub areas the caller may use (all true
 * for the own record and the main contact).
 */
public record MyPlayerDto(
        String key,
        UUID myLinkId,
        String firstName,
        String lastName,
        String photoUrl,
        UUID clubId,
        String clubName,
        String groupLabel,
        List<String> sectionNames,
        List<String> teamNames,
        Integer jerseyNumber,
        boolean self,
        boolean main,
        boolean canEditMedical,
        boolean canManageAgents,
        LocalDate dateOfBirth,
        boolean canEditDateOfBirth,
        String phone,
        String email,
        String altContactName,
        String altContactPhone,
        BattingStance battingStance,
        BowlingArm bowlingArm,
        BowlingType bowlingType,
        boolean isWicketKeeper,
        BattingPosition battingPosition,
        boolean isPartTimeBowler,
        String medicalAidProvider,
        String medicalAidMemberNumber,
        int agentCount,
        List<MyPlayerAgentDto> agents,
        PersonLinkLevel level,
        boolean canViewStatsResults,
        boolean canViewSchedule,
        boolean canAnswerAvailability,
        boolean canViewUpdates,
        boolean canEditProfile) {
}
