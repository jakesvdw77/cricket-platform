package com.cricketlegend.service.support;

import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PersonLink;
import com.cricketlegend.domain.PersonLinkLevel;
import com.cricketlegend.domain.PersonLinkStatus;
import com.cricketlegend.domain.PersonStatus;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.domain.PlayerVerificationStatus;
import com.cricketlegend.exception.NotFoundException;
import com.cricketlegend.repository.PersonLinkRepository;
import com.cricketlegend.repository.PersonRepository;
import com.cricketlegend.repository.PlayerProfileRepository;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

/**
 * The only authorisation for {@code /api/v1/me/following/**} (docs/specs/171), a sibling of {@link MyPlayerAccess} and {@link
 * ScorerAccess}: decided from the caller's own ACTIVE {@code FOLLOWER} person links, never from a role, a header or a held
 * player. A link that is not the caller's, is not a follower link or is not active is a 404, never a 403, so nothing about other
 * people is revealed; a SUSPENDED caller is 403. A follower is never a {@link HeldPlayer} for {@code /me/players/**}: the
 * {@link HeldPlayer} built here is handed only to the read-only stats and results services, which read its profile and subject
 * and nothing else.
 */
@Component
public class FollowerAccess {

    private static final Logger log = LoggerFactory.getLogger(FollowerAccess.class);

    /** One followed player: the follow, the caller, the player and the player's current club records (active, not rejected). */
    public record Followed(PersonLink link, Person caller, Person subject, List<PlayerProfile> profiles) {

        /** The held player for one of the player's club records, for the stats and results services only. */
        public HeldPlayer held(PlayerProfile profile) {
            return new HeldPlayer(link.getId().toString(), caller, subject, profile, link);
        }
    }

    private final PersonRepository personRepository;
    private final PersonLinkRepository personLinkRepository;
    private final PlayerProfileRepository playerProfileRepository;

    public FollowerAccess(
            PersonRepository personRepository,
            PersonLinkRepository personLinkRepository,
            PlayerProfileRepository playerProfileRepository) {
        this.personRepository = personRepository;
        this.personLinkRepository = personLinkRepository;
        this.playerProfileRepository = playerProfileRepository;
    }

    /** Every player the caller follows, by name; empty for a login with no person. */
    public List<Followed> list(Authentication authentication) {
        Person caller = personRepository.findByKeycloakUserId(authentication.getName()).orElse(null);
        if (caller == null) {
            return List.of();
        }
        if (caller.getStatus() == PersonStatus.SUSPENDED) {
            log.warn("Suspended person refused on the following view: personId={}", caller.getId());
            throw new AccessDeniedException("This account is disabled.");
        }
        List<PersonLink> links = personLinkRepository.findByAccountPersonIdAndLevelAndStatus(
                caller.getId(), PersonLinkLevel.FOLLOWER, PersonLinkStatus.ACTIVE);
        if (links.isEmpty()) {
            return List.of();
        }
        Set<UUID> subjectIds = links.stream().map(PersonLink::getSubjectPersonId).collect(Collectors.toSet());
        Map<UUID, Person> people = personRepository.findAllById(subjectIds).stream().collect(Collectors.toMap(Person::getId, p -> p));
        List<PlayerProfile> profiles = playerProfileRepository.findByPersonIdIn(subjectIds);
        return links.stream()
                .filter(l -> people.containsKey(l.getSubjectPersonId()))
                .map(l -> new Followed(l, caller, people.get(l.getSubjectPersonId()), profiles.stream()
                        .filter(p -> p.getPersonId().equals(l.getSubjectPersonId())
                                && p.isActive()
                                && p.getVerificationStatus() != PlayerVerificationStatus.REJECTED)
                        .toList()))
                .sorted(Comparator.comparing((Followed f) -> nullToEmpty(f.subject().getFirstName()).toLowerCase())
                        .thenComparing(f -> nullToEmpty(f.subject().getLastName()).toLowerCase())
                        .thenComparing(f -> f.link().getId()))
                .toList();
    }

    /** The follow with this link id, or a 404 (the same for an id that is not the caller's, is not a follow or has ended). */
    public Followed resolve(Authentication authentication, UUID linkId) {
        return list(authentication).stream()
                .filter(f -> f.link().getId().equals(linkId))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Not found"));
    }

    private static String nullToEmpty(String s) {
        return s == null ? "" : s;
    }
}
