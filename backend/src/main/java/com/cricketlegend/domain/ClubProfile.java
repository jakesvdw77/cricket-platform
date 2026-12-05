package com.cricketlegend.domain;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * A club's organisation type, branding, address, and contact details — 1:1 with {@link Club},
 * mirroring docs/specs/001-tenancy-identity-model.md's {@code ClubBranding} precedent: a
 * separate entity with its own audit trail, keeping {@code Club} itself tenancy-only rather than
 * accreting columns. See docs/specs/012-club-profile.md.
 *
 * <p>{@code clubId} is a plain shared PK/FK, set explicitly by the service — no
 * {@code @OneToOne}/{@code @MapsId} JPA relationship annotation to {@link Club}, matching this
 * codebase's existing convention of plain UUID FK columns with no entity graph navigation (see
 * {@link Club#getUpdatedBy()}, a bare {@code UUID}, not a {@code Person} reference).
 */
@Entity
@Table(name = "club_profile")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ClubProfile {

    @Id
    @Column(name = "club_id")
    private UUID clubId;

    @Enumerated(EnumType.STRING)
    private ClubProfileType type;

    @Column(name = "logo_url")
    private String logoUrl;

    @Column(name = "banner_url")
    private String bannerUrl;

    @Embedded
    private Address address;

    private String email;

    private String phone;

    private String website;

    @ElementCollection
    @CollectionTable(name = "club_profile_social_link", joinColumns = @JoinColumn(name = "club_id"))
    @Builder.Default
    private List<SocialLink> socialLinks = new ArrayList<>();

    /** docs/specs/114-share-result.md: club-wide default for sharing a result with initials only. Not part of the profile form. */
    @Column(name = "share_initials_only", nullable = false)
    @Builder.Default
    private boolean shareInitialsOnly = false;

    /**
     * docs/specs/122-league-sharing.md: JSON object of formats the club switched off per content type, for example
     * {@code {"RESULT":["TV"]}}. Written only by the share settings service, not part of the profile form.
     */
    @Column(name = "share_disabled_formats", nullable = false)
    @Builder.Default
    private String shareDisabledFormats = "{}";

    /** docs/specs/148-player-hub-club-info.md: what the Player Hub Club info shows; written only by ClubHubSettingsService. */
    @Column(name = "hub_info_identity", nullable = false)
    @Builder.Default
    private boolean hubInfoIdentity = true;

    /** Written only by ClubHubSettingsService. */
    @Column(name = "hub_info_contact", nullable = false)
    @Builder.Default
    private boolean hubInfoContact = true;

    /** Written only by ClubHubSettingsService. */
    @Column(name = "hub_info_links", nullable = false)
    @Builder.Default
    private boolean hubInfoLinks = true;

    /** Written only by ClubHubSettingsService. */
    @Column(name = "hub_info_logos", nullable = false)
    @Builder.Default
    private boolean hubInfoLogos = true;

    /** Written only by ClubHubSettingsService. */
    @Column(name = "hub_info_logo_download", nullable = false)
    @Builder.Default
    private boolean hubInfoLogoDownload = false;

    /** Written only by ClubHubSettingsService. */
    @Column(name = "hub_info_directory", nullable = false)
    @Builder.Default
    private boolean hubInfoDirectory = false;

    /** Written only by ClubHubSettingsService. */
    @Column(name = "hub_info_directory_phone", nullable = false)
    @Builder.Default
    private boolean hubInfoDirectoryPhone = false;

    /** Written only by ClubHubSettingsService. */
    @Column(name = "hub_info_directory_email", nullable = false)
    @Builder.Default
    private boolean hubInfoDirectoryEmail = false;

    /** docs/specs/164: hours an on-the-day team manager keeps access after the match starts (1 to 168). Written only by ClubHubSettingsService. */
    @Column(name = "team_manager_access_hours", nullable = false)
    @Builder.Default
    private int teamManagerAccessHours = 24;

    /**
     * docs/specs/103-player-stats.md, decision 18: the LeaderboardBoard codes shown on the Awards view; null means the
     * nine defaults. Not part of the profile form (written only by the leaderboard settings service).
     */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "leaderboard_award_categories", columnDefinition = "jsonb")
    private List<String> leaderboardAwardCategories;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Column(name = "updated_by")
    private UUID updatedBy;

    @PrePersist
    void prePersist() {
        Instant now = Instant.now();
        if (createdAt == null) {
            createdAt = now;
        }
        if (updatedAt == null) {
            updatedAt = now;
        }
    }

    @PreUpdate
    void preUpdate() {
        updatedAt = Instant.now();
    }
}
