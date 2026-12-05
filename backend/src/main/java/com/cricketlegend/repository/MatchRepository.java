package com.cricketlegend.repository;

import com.cricketlegend.domain.Match;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * The first paginated repository in this feature area, per docs/standards/backend.md's pagination
 * rule — a club's match history grows every week across every season, unlike {@code
 * Section}/{@code Team}/{@code Sponsor}'s deliberately small, flat lists. See
 * docs/specs/029-league-management.md.
 *
 * <p>Per docs/specs/042-match-list-filters-and-search.md: also {@link JpaSpecificationExecutor} —
 * the first use of Spring Data JPA's {@code Specification}/Criteria API anywhere in this backend,
 * introduced so {@code search}/{@code leagueId}/{@code seasonId}/{@code sectionId}/{@code
 * upcomingOnly} can combine in any combination as one composed query (see {@link
 * MatchSpecifications}) rather than a hard-coded branch per combination. Every existing derived/
 * {@code @Query} method below is kept exactly as-is — additive, not a replacement.
 */
public interface MatchRepository extends JpaRepository<Match, UUID>, JpaSpecificationExecutor<Match> {

    /**
     * docs/specs/147 "Next milestone": the league id (null for a friendly) of each active match of the club in {@code seasonId}
     * that starts after {@code now} and involves one of {@code teamIds}. {@code teamIds} must not be empty. The calculator
     * applies the League and Competition scope and counts.
     */
    @Query("select m.leagueId from Match m where m.clubId = :clubId and m.seasonId = :seasonId and m.active = true "
            + "and m.matchDate > :now and (m.homeTeamId in :teamIds or m.awayTeamId in :teamIds)")
    List<UUID> findUpcomingLeagueIdsForTeams(
            @Param("clubId") UUID clubId,
            @Param("seasonId") UUID seasonId,
            @Param("teamIds") Collection<UUID> teamIds,
            @Param("now") Instant now);

    /** docs/specs/098: every match (active or not) of one league and season, for the schedule import's identity check. */
    List<Match> findByLeagueIdAndSeasonId(UUID leagueId, UUID seasonId);

    /** docs/specs/098: the distinct non-blank venue spellings of a club's matches, for the template and spelling help. */
    @Query("SELECT DISTINCT m.venue FROM Match m WHERE m.clubId = :clubId AND m.venue IS NOT NULL AND m.venue <> ''")
    List<String> findDistinctVenuesByClubId(@Param("clubId") UUID clubId);

    /** docs/specs/098: locks the given matches (FOR UPDATE) so an import delete can re-check them race-free. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT m FROM Match m WHERE m.id IN :ids")
    List<Match> findAllByIdForUpdate(@Param("ids") Collection<UUID> ids);

    /**
     * docs/specs/121 (Field Directory): the distinct, non-null {@code playing_area_id} of the club's ACTIVE matches in
     * one season. A match with only a free-text venue has no id and contributes nothing.
     */
    @Query("SELECT DISTINCT m.playingAreaId FROM Match m WHERE m.clubId = :clubId AND m.seasonId = :seasonId "
            + "AND m.active = true AND m.playingAreaId IS NOT NULL")
    List<UUID> findPlayingAreaIdsInSeason(@Param("clubId") UUID clubId, @Param("seasonId") UUID seasonId);

    /**
     * docs/specs/135 (Player Hub matches): the club's ACTIVE matches starting at or after {@code from} in which one of
     * {@code teamIds} plays, soonest first. The caller bounds it with a {@link Pageable} and drops matches whose
     * season does not hold the player in that team's squad.
     */
    @Query("SELECT m FROM Match m WHERE m.clubId = :clubId AND m.active = true AND m.matchDate >= :from "
            + "AND (m.homeTeamId IN :teamIds OR m.awayTeamId IN :teamIds) ORDER BY m.matchDate ASC, m.id ASC")
    List<Match> findActiveForTeamsFrom(
            @Param("clubId") UUID clubId, @Param("teamIds") Collection<UUID> teamIds, @Param("from") Instant from,
            Pageable pageable);

    /** As {@link #findActiveForTeamsFrom} for matches starting before {@code before}, newest first. */
    @Query("SELECT m FROM Match m WHERE m.clubId = :clubId AND m.active = true AND m.matchDate < :before "
            + "AND (m.homeTeamId IN :teamIds OR m.awayTeamId IN :teamIds) ORDER BY m.matchDate DESC, m.id DESC")
    List<Match> findActiveForTeamsBefore(
            @Param("clubId") UUID clubId, @Param("teamIds") Collection<UUID> teamIds, @Param("before") Instant before,
            Pageable pageable);

    /**
     * docs/specs/164 (team manager list): ACTIVE matches of the given seasons starting at or after {@code from} in which
     * one of {@code teamIds} plays, soonest first. The caller bounds it with a {@link Pageable} and keeps the matches a
     * standing assignment really covers.
     */
    @Query("SELECT m FROM Match m WHERE m.active = true AND m.seasonId IN :seasonIds AND m.matchDate >= :from "
            + "AND (m.homeTeamId IN :teamIds OR m.awayTeamId IN :teamIds) ORDER BY m.matchDate ASC, m.id ASC")
    List<Match> findActiveForTeamsInSeasonsFrom(
            @Param("seasonIds") Collection<UUID> seasonIds, @Param("teamIds") Collection<UUID> teamIds,
            @Param("from") Instant from, Pageable pageable);

    Page<Match> findByClubId(UUID clubId, Pageable pageable);

    /**
     * The section-filtered counterpart to {@link #findByClubId} — used for a caller whose access
     * is narrowed to one or more {@code Section}s (a {@code SECTION}-scope {@code CLUB_ADMIN}, or
     * any caller supplying an explicit {@code sectionId} filter). {@code Match} stores home/away
     * as plain {@code UUID} columns (029, no {@code @ManyToOne}), so this is a JPQL subquery join
     * against {@code Team} by field value, not a navigated association — matching this codebase's
     * existing flat-FK style exactly. See docs/specs/035-section-scoped-access.md's Data Model
     * Changes, JPQL reused verbatim.
     */
    @Query("SELECT m FROM Match m WHERE m.clubId = :clubId AND ("
            + "m.homeTeamId IN (SELECT t.id FROM Team t WHERE t.sectionId IN :sectionIds) "
            + "OR m.awayTeamId IN (SELECT t.id FROM Team t WHERE t.sectionId IN :sectionIds))")
    Page<Match> findByClubIdAndSectionIdIn(
            @Param("clubId") UUID clubId, @Param("sectionIds") Collection<UUID> sectionIds, Pageable pageable);

    /**
     * The "upcoming only" counterpart to {@link #findByClubId} — see
     * docs/specs/037-match-improvements.md. {@code startOfToday} is the caller-computed start of
     * the current local day ({@code ZoneId.systemDefault()}); a match dated earlier today is
     * still included since {@code matchDate} is compared, not the calendar date alone.
     */
    Page<Match> findByClubIdAndMatchDateGreaterThanEqual(UUID clubId, Instant startOfToday, Pageable pageable);

    /**
     * The "upcoming only" counterpart to {@link #findByClubIdAndSectionIdIn} — same JPQL shape,
     * with the added {@code matchDate >= :startOfToday} condition. See
     * docs/specs/037-match-improvements.md.
     */
    @Query("SELECT m FROM Match m WHERE m.clubId = :clubId AND m.matchDate >= :startOfToday AND ("
            + "m.homeTeamId IN (SELECT t.id FROM Team t WHERE t.sectionId IN :sectionIds) "
            + "OR m.awayTeamId IN (SELECT t.id FROM Team t WHERE t.sectionId IN :sectionIds))")
    Page<Match> findByClubIdAndSectionIdInAndMatchDateGreaterThanEqual(
            @Param("clubId") UUID clubId,
            @Param("sectionIds") Collection<UUID> sectionIds,
            @Param("startOfToday") Instant startOfToday,
            Pageable pageable);

    /**
     * Item 9's "Re-select from Previous Match" candidate query — see
     * docs/specs/037-match-improvements.md. Scoped to this club's own matches ({@code clubId}),
     * one team's own fixture history ({@code teamId} as either {@code homeTeamId} or {@code
     * awayTeamId}), an exact {@code seasonId} match, and an exact {@code leagueId} match
     * including {@code NULL}-to-{@code NULL} ("same League, including no League" — never a
     * broader "any League" match). Restricted to {@code active} matches whose {@code matchDate}
     * is strictly before {@code now} (the "already played" proxy — see the spec's own Non-goals,
     * no real match-result/status field exists yet), optionally excluding one match id, and
     * further restricted to matches where a {@link com.cricketlegend.domain.MatchSide} for {@code
     * teamId} already has at least one {@link com.cricketlegend.domain.MatchSidePlayer} — a side
     * whose XI was never built has nothing meaningful to copy. Ordered {@code matchDate}
     * descending (most recent first). Deliberately unpaginated — see the spec's own API Contract
     * note that this candidate set is naturally small, unlike the club-wide {@link
     * #findByClubId}.
     */
    @Query("SELECT m FROM Match m WHERE m.clubId = :clubId AND m.seasonId = :seasonId "
            + "AND (m.homeTeamId = :teamId OR m.awayTeamId = :teamId) "
            + "AND ((:leagueId IS NULL AND m.leagueId IS NULL) OR m.leagueId = :leagueId) "
            + "AND m.active = true AND m.matchDate < :now "
            + "AND (:excludeMatchId IS NULL OR m.id <> :excludeMatchId) "
            + "AND EXISTS (SELECT 1 FROM MatchSide ms WHERE ms.matchId = m.id AND ms.teamId = :teamId "
            + "AND EXISTS (SELECT 1 FROM MatchSidePlayer msp WHERE msp.matchSideId = ms.id)) "
            + "ORDER BY m.matchDate DESC")
    List<Match> findPreviousForTeamSeasonLeague(
            @Param("clubId") UUID clubId,
            @Param("teamId") UUID teamId,
            @Param("seasonId") UUID seasonId,
            @Param("leagueId") UUID leagueId,
            @Param("now") Instant now,
            @Param("excludeMatchId") UUID excludeMatchId);

    /**
     * Every match for {@code clubId} whose {@code matchDate} falls within {@code [from, to)} —
     * naturally bounded (one calendar day/half-day), needing no pagination. Backs {@code
     * SectionAvailabilityMatchResolver}'s live "which matches does this window cover" resolution.
     * See docs/specs/063-section-availability-and-flexible-squads.md.
     */
    List<Match> findByClubIdAndMatchDateBetween(UUID clubId, Instant from, Instant to);

    /**
     * Every <em>active</em> match of {@code clubId} whose {@code matchDate} falls in {@code
     * [from, to)}. Backs {@code MatchSlots}' slot-collision window (the widest span reaching back is
     * a five-day match). See docs/specs/076-team-selection.md.
     */
    @Query("SELECT m FROM Match m WHERE m.clubId = :clubId AND m.active = true "
            + "AND m.matchDate >= :from AND m.matchDate < :to")
    List<Match> findActiveInWindow(
            @Param("clubId") UUID clubId, @Param("from") Instant from, @Param("to") Instant to);

    /**
     * Every future match for {@code clubId} where either side is a {@code Team} belonging to
     * {@code sectionId} (docs/specs/064-unified-availability-polls.md dropped the squad-mode
     * predicate — every team can be polled either way) — naturally small and bounded (one section's own
     * upcoming fixtures), needing no further limit or pagination. Backs {@code
     * SectionAvailabilityFixtureGroupResolver}'s own proposal query, the fixture-group-selection
     * revision's one genuinely new query in this area. Ordered {@code matchDate} ascending, ready
     * for the resolver's own date-adjacency clustering. See
     * docs/specs/063-section-availability-and-flexible-squads.md.
     */
    @Query("SELECT m FROM Match m WHERE m.clubId = :clubId AND m.matchDate >= :from AND ("
            + "m.homeTeamId IN (SELECT t.id FROM Team t WHERE t.sectionId = :sectionId) "
            + "OR m.awayTeamId IN (SELECT t.id FROM Team t WHERE t.sectionId = :sectionId)) "
            + "ORDER BY m.matchDate ASC")
    List<Match> findUpcomingMatchesBySection(
            @Param("clubId") UUID clubId, @Param("sectionId") UUID sectionId, @Param("from") Instant from);

    /**
     * Per docs/specs/070-league-teams.md's propagation rule: rewrites the denormalised home-side
     * name/logo on every match whose {@code homeLeagueTeamId} is {@code leagueTeamId}. A bulk JPQL
     * update bypasses {@code @PreUpdate}, so {@code updatedAt} is set here explicitly; the
     * persistence context is flushed first and cleared afterwards so no stale {@link Match}
     * survives in the session. Returns the number of rows updated.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE Match m SET m.homeTeamName = :name, m.homeTeamLogoUrl = :logoUrl, m.updatedAt = :now "
            + "WHERE m.homeLeagueTeamId = :leagueTeamId")
    int propagateLeagueTeamToHomeSide(
            @Param("leagueTeamId") UUID leagueTeamId,
            @Param("name") String name,
            @Param("logoUrl") String logoUrl,
            @Param("now") Instant now);

    /** The away-side counterpart of {@link #propagateLeagueTeamToHomeSide}. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE Match m SET m.awayTeamName = :name, m.awayTeamLogoUrl = :logoUrl, m.updatedAt = :now "
            + "WHERE m.awayLeagueTeamId = :leagueTeamId")
    int propagateLeagueTeamToAwaySide(
            @Param("leagueTeamId") UUID leagueTeamId,
            @Param("name") String name,
            @Param("logoUrl") String logoUrl,
            @Param("now") Instant now);

    /**
     * Per docs/specs/071-league-card-redesign.md: one grouped aggregate of a club's active matches
     * in one season per league, for {@code now} read once by the caller so played and to-go always
     * add up. Leagues with no matches are absent; matches without a league are never counted.
     */
    @Query("select m.leagueId as leagueId, count(m) as matchCount, "
            + "sum(case when m.matchDate < :now then 1 else 0 end) as playedCount, "
            + "min(m.matchDate) as firstMatchDate, max(m.matchDate) as lastMatchDate, "
            + "min(case when m.matchDate >= :now then m.matchDate end) as nextMatchDate "
            + "from Match m where m.clubId = :clubId and m.seasonId = :seasonId and m.active = true "
            + "and m.leagueId is not null group by m.leagueId")
    List<LeagueMatchSummary> summariseByLeagueForSeason(
            @Param("clubId") UUID clubId, @Param("seasonId") UUID seasonId, @Param("now") Instant now);

    /**
     * docs/specs/091-leagues-gold-standard.md: the number of active matches of each league in one season that fall
     * within {@code [weekStart, weekEnd)} - the Leagues page's "this week" figure (the same window the Matches counter
     * uses). One round trip for every league.
     */
    @Query("select m.leagueId as leagueId, count(m) as matchCount "
            + "from Match m where m.clubId = :clubId and m.seasonId = :seasonId and m.active = true "
            + "and m.leagueId is not null and m.matchDate >= :weekStart and m.matchDate < :weekEnd "
            + "group by m.leagueId")
    List<LeagueWeekMatchCount> countMatchesInWindowByLeague(
            @Param("clubId") UUID clubId,
            @Param("seasonId") UUID seasonId,
            @Param("weekStart") Instant weekStart,
            @Param("weekEnd") Instant weekEnd);

    /**
     * docs/specs/110-league-age-cutoff-day-and-month.md: the date of the earliest active match of each (league, season)
     * pair among the given leagues and seasons, in one query. Pairs with no active match are absent; the caller keeps
     * only the pairs it asked for.
     */
    @Query("select m.leagueId as leagueId, m.seasonId as seasonId, min(m.matchDate) as firstMatchDate "
            + "from Match m where m.leagueId in :leagueIds and m.seasonId in :seasonIds and m.active = true "
            + "group by m.leagueId, m.seasonId")
    List<LeagueSeasonFirstMatch> findFirstMatchDates(
            @Param("leagueIds") Collection<UUID> leagueIds, @Param("seasonIds") Collection<UUID> seasonIds);

    /**
     * docs/specs/111-league-season-dates.md: how many active matches of the league in the season have a date before
     * {@code from} or at or after {@code until} (the bounds of the new dates as instants), with the earliest and latest
     * of those dates, in one query. The count is 0 and the dates null when none fall outside.
     */
    @Query("select count(m) as matchCount, min(m.matchDate) as earliest, max(m.matchDate) as latest "
            + "from Match m where m.leagueId = :leagueId and m.seasonId = :seasonId and m.active = true "
            + "and (m.matchDate < :from or m.matchDate >= :until)")
    OutsideDatesSummary summariseOutsideDates(
            @Param("leagueId") UUID leagueId,
            @Param("seasonId") UUID seasonId,
            @Param("from") Instant from,
            @Param("until") Instant until);

    /**
     * docs/specs/123: the active matches of one league and season of a club, in date order (the Player Hub league
     * schedule), with a stable tie-break on id.
     */
    List<Match> findByClubIdAndLeagueIdAndSeasonIdAndActiveTrueOrderByMatchDateAscIdAsc(
            UUID clubId, UUID leagueId, UUID seasonId);

    /** Projection backing {@link #summariseOutsideDates}. */
    interface OutsideDatesSummary {
        long getMatchCount();

        Instant getEarliest();

        Instant getLatest();
    }

    /** Projection backing {@link #findFirstMatchDates}. */
    interface LeagueSeasonFirstMatch {
        UUID getLeagueId();

        UUID getSeasonId();

        Instant getFirstMatchDate();
    }

    /** Projection backing {@link #countMatchesInWindowByLeague}. */
    interface LeagueWeekMatchCount {
        UUID getLeagueId();

        long getMatchCount();
    }

    /**
     * Per docs/specs/094-club-structure-and-seasons.md: the number of active matches of the club in each of
     * {@code seasonIds}, in one round trip (seasons with no match are absent).
     */
    @Query("select m.seasonId as seasonId, count(m) as total from Match m "
            + "where m.clubId = :clubId and m.seasonId in :seasonIds and m.active = true group by m.seasonId")
    List<SeasonMatchCount> countActiveBySeasonIds(
            @Param("clubId") UUID clubId, @Param("seasonIds") List<UUID> seasonIds);

    /** Projection backing {@link #countActiveBySeasonIds}. */
    interface SeasonMatchCount {
        UUID getSeasonId();

        long getTotal();
    }

    /**
     * docs/specs/099-fields-directory.md merge: repoints every match of {@code fromPlayingAreaId} to {@code
     * toPlayingAreaId} and copies the surviving field's name to {@code venue}. A bulk update bypasses the
     * entity's pre-update hook, so {@code updatedAt} is set here; flushed first and cleared afterwards like {@link
     * #propagateLeagueTeamToHomeSide}. Returns the number of matches moved.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE Match m SET m.playingAreaId = :toId, m.venue = :venue, m.updatedAt = :now "
            + "WHERE m.playingAreaId = :fromId")
    int repointPlayingArea(
            @Param("fromId") UUID fromPlayingAreaId,
            @Param("toId") UUID toPlayingAreaId,
            @Param("venue") String venue,
            @Param("now") Instant now);

    /**
     * The number of the club's active matches on each of {@code playingAreaIds}, in one round trip (fields with none
     * are absent). Backs the Matches line of the field card.
     */
    @Query("select m.playingAreaId as playingAreaId, count(m) as total from Match m "
            + "where m.clubId = :clubId and m.active = true and m.playingAreaId in :playingAreaIds "
            + "group by m.playingAreaId")
    List<PlayingAreaMatchCount> countActiveByPlayingAreaIds(
            @Param("clubId") UUID clubId, @Param("playingAreaIds") Collection<UUID> playingAreaIds);

    /** As {@link #countActiveByPlayingAreaIds} but across every club and including deactivated matches (moderation). */
    @Query("select m.playingAreaId as playingAreaId, count(m) as total from Match m "
            + "where m.playingAreaId in :playingAreaIds group by m.playingAreaId")
    List<PlayingAreaMatchCount> countAllByPlayingAreaIds(@Param("playingAreaIds") Collection<UUID> playingAreaIds);

    /** Projection backing {@link #countActiveByPlayingAreaIds}. */
    interface PlayingAreaMatchCount {
        UUID getPlayingAreaId();

        long getTotal();
    }

    /** Projection backing {@link #summariseByLeagueForSeason}. */
    interface LeagueMatchSummary {
        UUID getLeagueId();

        long getMatchCount();

        long getPlayedCount();

        Instant getFirstMatchDate();

        Instant getLastMatchDate();

        Instant getNextMatchDate();
    }
}
