package com.cricketlegend.service.support;

import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.repository.PlayerProfileRepository;
import com.cricketlegend.repository.PersonRepository;
import java.time.LocalDate;
import java.time.Period;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * docs/specs/164 rule 8: for a junior the stored player phone and email are the parent or guardian's (the team manager calls
 * the number on match day). When a person becomes a junior's main contact, the number they gave on accepting (kept on their own
 * account) and their account email are copied into the junior's profile, only into fields that are still blank, once. Nothing
 * already entered by the club or a parent is overwritten, and a later main contact only fills fields that are blank again. Ids only in the log.
 */
@Component
public class ParentContactDefaults {

    private static final Logger log = LoggerFactory.getLogger(ParentContactDefaults.class);
    private static final int ADULT_AGE = 18;

    private final PlayerProfileRepository playerProfileRepository;
    private final PersonRepository personRepository;

    public ParentContactDefaults(PlayerProfileRepository playerProfileRepository, PersonRepository personRepository) {
        this.playerProfileRepository = playerProfileRepository;
        this.personRepository = personRepository;
    }

    /** Saves the phone on the caller's account when one was given (blank means none), then fills the junior's blank phone and email. */
    public void onBecomingMain(Person caller, UUID subjectPersonId, UUID clubId, String phoneGiven) {
        savePhone(caller, phoneGiven);
        Person subject = personRepository.findById(subjectPersonId).orElse(null);
        if (subject == null || !isJunior(subject.getDateOfBirth())) {
            return;
        }
        List<PlayerProfile> profiles = playerProfileRepository.findByPersonIdIn(List.of(subjectPersonId));
        for (PlayerProfile profile : profiles) {
            if (!clubId.equals(profile.getClubId())) {
                continue;
            }
            boolean changed = false;
            if (isBlank(profile.getPhone()) && !isBlank(caller.getPhone())) {
                profile.setPhone(caller.getPhone());
                changed = true;
            }
            if (isBlank(profile.getEmail()) && !isBlank(caller.getEmail())) {
                profile.setEmail(caller.getEmail());
                changed = true;
            }
            if (changed) {
                playerProfileRepository.save(profile);
                log.info("Parent contact defaults applied: actor={} profile={} club={}", caller.getId(), profile.getId(), clubId);
            }
        }
    }

    /** Keeps the phone on the caller's own account when one was given (blank means none); used by every contact, main or not. */
    public void savePhone(Person caller, String phoneGiven) {
        String phone = phoneGiven == null || phoneGiven.isBlank() ? null : phoneGiven.trim();
        if (phone != null && !phone.equals(caller.getPhone())) {
            caller.setPhone(phone);
            personRepository.save(caller);
        }
    }

    /**
     * True when the card should nudge for a phone: the child is a junior, their profile in this club has no phone yet and the caller has
     * none on their account (the caller may be null before first sign-in). Only a main contact gets the nudge (the caller decides that).
     */
    public boolean phoneWanted(Person callerOrNull, UUID subjectPersonId, UUID clubId) {
        if (callerOrNull != null && !isBlank(callerOrNull.getPhone())) {
            return false;
        }
        Person subject = personRepository.findById(subjectPersonId).orElse(null);
        if (subject == null || !isJunior(subject.getDateOfBirth())) {
            return false;
        }
        return playerProfileRepository.findByPersonIdIn(List.of(subjectPersonId)).stream()
                .filter(p -> clubId != null && clubId.equals(p.getClubId()))
                .allMatch(p -> isBlank(p.getPhone()));
    }

    private static boolean isJunior(LocalDate dateOfBirth) {
        return dateOfBirth != null && Period.between(dateOfBirth, LocalDate.now()).getYears() < ADULT_AGE;
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
