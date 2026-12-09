package com.cricketlegend.dto;

import com.cricketlegend.domain.BattingPosition;
import com.cricketlegend.domain.BattingStance;
import com.cricketlegend.domain.BowlingArm;
import com.cricketlegend.domain.BowlingType;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

/**
 * PUT /api/v1/me/players/{key} body (docs/specs/119): the whitelist and nothing else. Name, gender,
 * sections, jersey number, active, verification status and the membership number are not here, so they cannot be set.
 * A full replace of the contact and cricket fields (a blank text clears it; {@code battingPosition} null clears the group, while a null
 * {@code isPartTimeBowler} leaves the tick as it is, 2026-12-08). The two medical aid fields are applied
 * only for the main agent or the adult player; for any other agent a value that differs from the stored one is
 * refused with 403 and a null leaves the stored value untouched. {@code dateOfBirth} (owner decision, slice 4) works
 * the same way for the main agent or the adult player: null leaves it, a different value is 403 for any other agent, and
 * a value in the future, before 1900 or making the player over 100 is a 400. It is stored on the shared {@code Person}.
 */
public record UpdateMyPlayerRequest(
        @Size(max = 500) String photoUrl,
        @Size(max = 50) String phone,
        @Email @Size(max = 255) String email,
        @Size(max = 200) String altContactName,
        @Size(max = 50) String altContactPhone,
        BattingStance battingStance,
        BowlingArm bowlingArm,
        BowlingType bowlingType,
        @NotNull Boolean isWicketKeeper,
        @Size(max = 200) String medicalAidProvider,
        @Size(max = 100) String medicalAidMemberNumber,
        LocalDate dateOfBirth,
        BattingPosition battingPosition,
        Boolean isPartTimeBowler) {

    /** The shape before the batting group and part-time tick were added (null group clears it, null tick leaves it). */
    public UpdateMyPlayerRequest(String photoUrl, String phone, String email, String altContactName, String altContactPhone,
            BattingStance battingStance, BowlingArm bowlingArm, BowlingType bowlingType, Boolean isWicketKeeper,
            String medicalAidProvider, String medicalAidMemberNumber, LocalDate dateOfBirth) {
        this(photoUrl, phone, email, altContactName, altContactPhone, battingStance, bowlingArm, bowlingType, isWicketKeeper,
                medicalAidProvider, medicalAidMemberNumber, dateOfBirth, null, null);
    }
}
