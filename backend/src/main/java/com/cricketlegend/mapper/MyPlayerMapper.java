package com.cricketlegend.mapper;

import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonLink;
import com.cricketlegend.domain.PersonLinkStatus;
import com.cricketlegend.dto.LinkSwitchesDto;
import com.cricketlegend.dto.MyPlayerAgentDto;
import com.cricketlegend.dto.MyPlayerDto;
import com.cricketlegend.dto.MyPlayerSummaryDto;
import com.cricketlegend.service.support.HeldPlayer;
import com.cricketlegend.service.support.MaskedEmail;
import java.util.List;
import org.springframework.stereotype.Component;

/** Composes the My players DTOs from a {@link HeldPlayer} and the lookups the service batches (docs/specs/119). Never maps a date of birth. */
@Component
public class MyPlayerMapper {

    public MyPlayerSummaryDto toSummary(HeldPlayer held, String clubName, String groupLabel) {
        return new MyPlayerSummaryDto(
                held.key(),
                held.subject().getFirstName(),
                held.subject().getLastName(),
                held.profile().getPhotoUrl(),
                held.profile().getClubId(),
                clubName,
                groupLabel,
                held.self(),
                held.main());
    }

    public MyPlayerDto toDto(
            HeldPlayer held,
            String clubName,
            String groupLabel,
            List<String> sectionNames,
            List<String> teamNames,
            int agentCount,
            List<MyPlayerAgentDto> agents) {
        var profile = held.profile();
        return new MyPlayerDto(
                held.key(),
                held.link() == null ? null : held.link().getId(),
                held.subject().getFirstName(),
                held.subject().getLastName(),
                profile.getPhotoUrl(),
                profile.getClubId(),
                clubName,
                groupLabel,
                sectionNames,
                teamNames,
                profile.getJerseyNumber(),
                held.self(),
                held.main(),
                held.canEditMedical(),
                held.canManageAgents(),
                held.subject().getDateOfBirth(),
                held.canEditDateOfBirth(),
                profile.getPhone(),
                profile.getEmail(),
                profile.getAltContactName(),
                profile.getAltContactPhone(),
                profile.getBattingStance(),
                profile.getBowlingArm(),
                profile.getBowlingType(),
                profile.isWicketKeeper(),
                profile.getBattingPosition(),
                profile.isPartTimeBowler(),
                profile.getMedicalAidProvider(),
                profile.getMedicalAidMemberNumber(),
                agentCount,
                agents,
                held.link() == null ? null : held.link().getLevel(),
                held.canViewStatsResults(),
                held.canViewSchedule(),
                held.canAnswerAvailability(),
                held.canViewUpdates(),
                held.canEditProfile());
    }

    /**
     * {@code reveal} (the viewer is the main agent or the adult player) adds the link id, masked email, level and switches;
     * else all four are null. The main contact's switches are null (never limited).
     */
    public MyPlayerAgentDto toAgent(PersonLink link, Person agent, boolean you, boolean reveal) {
        return new MyPlayerAgentDto(
                reveal ? link.getId() : null,
                name(agent),
                reveal ? MaskedEmail.mask(agent.getEmail()) : null,
                link.isMain(),
                PersonLinkStatus.ACTIVE,
                you,
                reveal ? link.getLevel() : null,
                reveal && !link.isMain() ? switches(link) : null,
                null);
    }

    public static LinkSwitchesDto switches(PersonLink link) {
        return new LinkSwitchesDto(
                link.isCanStatsResults(),
                link.isCanSchedule(),
                link.isCanAvailability(),
                link.isCanUpdates(),
                link.isCanEditProfile());
    }

    public static String name(Person agent) {
        String first = agent.getFirstName() == null ? "" : agent.getFirstName().trim();
        String last = agent.getLastName() == null ? "" : agent.getLastName().trim();
        return (first + " " + last).trim();
    }

    /** An invitation the main agent sent: shown by the masked invited email. */
    public MyPlayerAgentDto toInvited(PersonLink invitation) {
        String masked = MaskedEmail.mask(invitation.getInvitedEmail());
        return new MyPlayerAgentDto(
                invitation.getId(), masked, masked, false, PersonLinkStatus.INVITED, false, invitation.getLevel(),
                switches(invitation), invitation.getExpiresAt());
    }

    /**
     * docs/specs/171, for a viewer who manages the contacts only: a follower or an unused follower invitation. No switches (a
     * follower holds stats and results only). An ACTIVE follower shows by name; an email invitation by masked address; a share-link
     * invitation as "Link invite" with no address.
     */
    public MyPlayerAgentDto toFollower(PersonLink link, Person follower) {
        boolean active = link.getStatus() == PersonLinkStatus.ACTIVE;
        String name = active && follower != null
                ? name(follower)
                : link.getInvitedEmail() != null ? MaskedEmail.mask(link.getInvitedEmail()) : LINK_INVITE;
        return new MyPlayerAgentDto(
                link.getId(),
                name,
                link.getInvitedEmail() != null ? MaskedEmail.mask(link.getInvitedEmail()) : null,
                false,
                link.getStatus(),
                false,
                link.getLevel(),
                null,
                active ? null : link.getExpiresAt());
    }

    private static final String LINK_INVITE = "Link invite";
}
