package com.cricketlegend.repository;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.cricketlegend.AbstractIntegrationTest;
import com.cricketlegend.AbstractLinkIntegrationTest;
import com.cricketlegend.domain.Club;
import com.cricketlegend.domain.Message;
import com.cricketlegend.domain.MessageAudienceType;
import com.cricketlegend.domain.Person;
import com.cricketlegend.domain.PlayerProfile;
import com.cricketlegend.domain.Section;
import com.cricketlegend.domain.Team;
import com.cricketlegend.support.MessageFixtures;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * docs/specs/161-communication.md, Integration: every custom query of {@link MessageRepository} and
 * {@link MessageRecipientRepository} against real Postgres, plus migration 073 (the audience check constraint, the indexes
 * and the built-in role seeding). Deliberately NOT {@code @Transactional}: rows are committed under unique clubs and removed
 * in {@code @AfterEach}, and the modifying queries run in an explicit transaction the way the service runs them.
 */
@SpringBootTest
@Import(AbstractIntegrationTest.class)
class MessageRepositoryIntegrationTest extends AbstractLinkIntegrationTest {

    private static final UUID NO_ID = new UUID(0L, 0L);
    private static final Instant NOW = Instant.now().truncatedTo(ChronoUnit.MILLIS);

    @Autowired private MessageRepository messages;
    @Autowired private MessageRecipientRepository recipients;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private TransactionTemplate tx;

    private MessageFixtures fixtures;
    private Club club;
    private Section u13;
    private Section u15;
    private Team teamU13;
    private Team teamU15;
    private Person manager;
    private Person otherManager;
    private PlayerProfile p13;
    private PlayerProfile p15;
    private PlayerProfile pBoth;

    @BeforeEach
    void setUp() {
        fixtures = new MessageFixtures(messages, recipients, jdbc);
        club = club("Hillcrest");
        fixtures.track(club.getId());
        u13 = section(club, "U13");
        u15 = section(club, "U15");
        teamU13 = teamRepository.save(Team.builder().clubId(club.getId()).sectionId(u13.getId()).name("U13 A").active(true).build());
        teamU15 = teamRepository.save(Team.builder().clubId(club.getId()).sectionId(u15.getId()).name("U15 A").active(true).build());
        manager = account("Mary", "Manager");
        otherManager = account("Olive", "Other");
        p13 = player("Thirteen", "Zed");
        tag(p13, u13);
        p15 = player("Fifteen", "Yan");
        tag(p15, u15);
        pBoth = player("Both", "Xi");
        tag(pBoth, u13);
        tag(pBoth, u15);
    }

    @AfterEach
    void cleanUp() {
        fixtures.cleanUp();
    }

    private PlayerProfile player(String first, String last) {
        return profile(club, playerPerson(first, last, CHILD_DOB), null);
    }

    private Instant ago(long minutes) {
        return NOW.minus(minutes, ChronoUnit.MINUTES);
    }

    private Message club(UUID sender, String subject, long minutesAgo) {
        return fixtures.clubMessage(club.getId(), sender, subject, ago(minutesAgo));
    }

    private Message toSection(Section s, UUID sender, String subject, long minutesAgo) {
        return fixtures.message(club.getId(), MessageAudienceType.SECTION, s.getId(), null, null, sender, subject, "b", ago(minutesAgo));
    }

    private Message toTeam(Team t, UUID sender, String subject, long minutesAgo) {
        return fixtures.message(club.getId(), MessageAudienceType.TEAM, null, t.getId(), null, sender, subject, "b", ago(minutesAgo));
    }

    private Message toPlayer(PlayerProfile p, UUID sender, String subject, long minutesAgo) {
        return fixtures.message(club.getId(), MessageAudienceType.PLAYER, null, null, p.getId(), sender, subject, "b", ago(minutesAgo));
    }

    private Page<Message> managerPage(boolean unrestricted, Set<UUID> reach, MessageAudienceType type, String pattern, int page, int size) {
        return messages.findPageForManager(club.getId(), type != null, type == null ? MessageAudienceType.CLUB : type, pattern,
                unrestricted, reach.isEmpty() ? Set.of(NO_ID) : reach, PageRequest.of(page, size));
    }

    private List<String> subjects(Page<Message> page) {
        return page.getContent().stream().map(Message::getSubject).toList();
    }

    // ---------------------------------------------------------------- manager list (rule 6)

    @Test
    void aRestrictedCallerSeesClubMessagesAndEverythingInsideTheirSectionWhoeverSentItAndNothingElse() {
        club(otherManager.getId(), "club-wide", 1);
        toSection(u13, otherManager.getId(), "u13-section-by-other", 2);
        toSection(u15, otherManager.getId(), "u15-section", 3);
        toTeam(teamU13, manager.getId(), "u13-team", 4);
        toTeam(teamU15, manager.getId(), "u15-team", 5);
        toPlayer(p13, otherManager.getId(), "p13-direct", 6);
        toPlayer(p15, manager.getId(), "p15-direct", 7);
        toPlayer(pBoth, otherManager.getId(), "both-direct", 8);
        Message gone = toSection(u13, manager.getId(), "u13-deleted", 9);
        fixtures.softDelete(gone, manager.getId());

        Page<Message> page = managerPage(false, Set.of(u13.getId()), null, "%", 0, 20);

        assertThat(subjects(page)).containsExactly("club-wide", "u13-section-by-other", "u13-team", "p13-direct", "both-direct");
        assertThat(page.getTotalElements()).isEqualTo(5);
    }

    @Test
    void aCallerWithNoReachSeesOnlyClubMessages() {
        club(otherManager.getId(), "club-wide", 1);
        toSection(u13, otherManager.getId(), "u13", 2);

        assertThat(subjects(managerPage(false, Set.of(), null, "%", 0, 20))).containsExactly("club-wide");
    }

    @Test
    void anUnrestrictedCallerSeesEveryUndeletedMessageOfThisClubOnlyNewestFirstThenById() {
        club(otherManager.getId(), "oldest", 30);
        toSection(u15, manager.getId(), "middle", 20);
        toTeam(teamU13, manager.getId(), "newest", 10);
        Message gone = club(manager.getId(), "deleted", 5);
        fixtures.softDelete(gone, manager.getId());
        Club other = club("Other");
        fixtures.clubMessage(other.getId(), manager.getId(), "another club", ago(1));

        Page<Message> page = managerPage(true, Set.of(), null, "%", 0, 20);

        assertThat(subjects(page)).containsExactly("newest", "middle", "oldest");
    }

    @Test
    void messagesSentAtTheSameInstantAreOrderedByIdSoPagesNeverOverlap() {
        List<Message> same = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            same.add(club(manager.getId(), "same-" + i, 10));
        }
        // Postgres orders uuids as unsigned bytes, which is the order of their lower-case hex text (UUID.compareTo is signed)
        List<UUID> expected = same.stream().map(Message::getId).sorted(java.util.Comparator.comparing(UUID::toString)).toList();

        List<UUID> paged = new ArrayList<>();
        for (int page = 0; page < 3; page++) {
            managerPage(true, Set.of(), null, "%", page, 2).getContent().forEach(m -> paged.add(m.getId()));
        }

        assertThat(paged).containsExactlyElementsOf(expected);
    }

    @Test
    void theAudienceTypeFilterNarrowsTheListAndItsTotal() {
        club(manager.getId(), "c", 1);
        toSection(u13, manager.getId(), "s1", 2);
        toSection(u15, manager.getId(), "s2", 3);
        toTeam(teamU13, manager.getId(), "t", 4);

        Page<Message> sections = managerPage(true, Set.of(), MessageAudienceType.SECTION, "%", 0, 20);

        assertThat(subjects(sections)).containsExactly("s1", "s2");
        assertThat(sections.getTotalElements()).isEqualTo(2);
        assertThat(managerPage(true, Set.of(), MessageAudienceType.PLAYER, "%", 0, 20).getTotalElements()).isZero();
    }

    @Test
    void subjectSearchIsCaseInsensitiveAndTreatsPercentAndUnderscoreLiterally() {
        club(manager.getId(), "100% Sure", 1);
        club(manager.getId(), "1000 sure", 2);
        club(manager.getId(), "a_b", 3);
        club(manager.getId(), "axb", 4);
        club(manager.getId(), "Bang!", 5);

        assertThat(subjects(managerPage(true, Set.of(), null, "%100!%%", 0, 20))).containsExactly("100% Sure");
        assertThat(subjects(managerPage(true, Set.of(), null, "%a!_b%", 0, 20))).containsExactly("a_b");
        assertThat(subjects(managerPage(true, Set.of(), null, "%sure%", 0, 20))).containsExactly("100% Sure", "1000 sure");
        assertThat(subjects(managerPage(true, Set.of(), null, "%bang!!%", 0, 20))).containsExactly("Bang!");
    }

    @Test
    void theManagerListIsRealPagedWithALimitAndAnOffset() {
        for (int i = 1; i <= 45; i++) {
            club(manager.getId(), String.format("m-%02d", i), 100 - i);
        }

        Page<Message> second = managerPage(true, Set.of(), null, "%", 1, 20);

        assertThat(second.getTotalElements()).isEqualTo(45);
        assertThat(second.getTotalPages()).isEqualTo(3);
        assertThat(subjects(second)).hasSize(20).startsWith("m-25").endsWith("m-06");
        assertThat(managerPage(true, Set.of(), null, "%", 2, 20).getContent()).hasSize(5);
        assertThat(managerPage(true, Set.of(), null, "%", 9, 20).getContent()).isEmpty();
    }

    @Test
    void findVisibleForManagerAppliesTheSameReachAndExcludesDeletedAndOtherClubs() {
        Message clubWide = club(otherManager.getId(), "club", 1);
        Message mine = toSection(u13, otherManager.getId(), "mine", 2);
        Message theirs = toSection(u15, otherManager.getId(), "theirs", 3);
        Message gone = toSection(u13, otherManager.getId(), "gone", 4);
        fixtures.softDelete(gone, manager.getId());
        Set<UUID> reach = Set.of(u13.getId());

        assertThat(messages.findVisibleForManager(clubWide.getId(), this.club.getId(), false, reach)).isPresent();
        assertThat(messages.findVisibleForManager(mine.getId(), this.club.getId(), false, reach)).isPresent();
        assertThat(messages.findVisibleForManager(theirs.getId(), this.club.getId(), false, reach)).isEmpty();
        assertThat(messages.findVisibleForManager(theirs.getId(), this.club.getId(), true, Set.of(NO_ID))).isPresent();
        assertThat(messages.findVisibleForManager(gone.getId(), this.club.getId(), true, Set.of(NO_ID))).isEmpty();
        assertThat(messages.findVisibleForManager(mine.getId(), UUID.randomUUID(), true, Set.of(NO_ID))).isEmpty();
    }

    // ---------------------------------------------------------------- read-by counts and recipients

    @Test
    void readByCountsAreOneGroupedQueryPerPageAndMessagesWithoutRecipientsAreAbsent() {
        Message a = club(manager.getId(), "a", 1);
        Message b = club(manager.getId(), "b", 2);
        Message empty = club(manager.getId(), "empty", 3);
        fixtures.recipient(a, p13.getId(), NOW);
        fixtures.recipient(a, p15.getId(), null);
        fixtures.recipient(a, pBoth.getId(), null);
        fixtures.recipient(b, p13.getId(), NOW);

        Map<UUID, MessageReadCountView> counts = recipients.countByMessageIds(List.of(a.getId(), b.getId(), empty.getId())).stream()
                .collect(Collectors.toMap(MessageReadCountView::getMessageId, c -> c));

        assertThat(counts).containsOnlyKeys(a.getId(), b.getId());
        assertThat(counts.get(a.getId()).getRecipientCount()).isEqualTo(3);
        assertThat(counts.get(a.getId()).getReadCount()).isEqualTo(1);
        assertThat(counts.get(b.getId()).getRecipientCount()).isEqualTo(1);
        assertThat(counts.get(b.getId()).getReadCount()).isEqualTo(1);
    }

    @Test
    void recipientsAreFilteredByStatusSortedByLastNameThenFirstNameAndRealPaged() {
        Message m = club(manager.getId(), "m", 1);
        fixtures.recipient(m, p13.getId(), NOW); // Zed
        fixtures.recipient(m, p15.getId(), null); // Yan
        fixtures.recipient(m, pBoth.getId(), NOW); // Xi

        assertThat(names(recipients.findRecipients(m.getId(), "ALL", PageRequest.of(0, 20)))).containsExactly("Xi", "Yan", "Zed");
        assertThat(names(recipients.findRecipients(m.getId(), "READ", PageRequest.of(0, 20)))).containsExactly("Xi", "Zed");
        assertThat(names(recipients.findRecipients(m.getId(), "UNREAD", PageRequest.of(0, 20)))).containsExactly("Yan");
        Page<MessageRecipientView> unread = recipients.findRecipients(m.getId(), "UNREAD", PageRequest.of(0, 20));
        assertThat(unread.getContent().get(0).getReadAt()).isNull();
        assertThat(unread.getContent().get(0).getPlayerProfileId()).isEqualTo(p15.getId());
        assertThat(unread.getTotalElements()).isEqualTo(1);

        Page<MessageRecipientView> secondOfTwo = recipients.findRecipients(m.getId(), "ALL", PageRequest.of(1, 2));
        assertThat(names(secondOfTwo)).containsExactly("Zed");
        assertThat(secondOfTwo.getTotalElements()).isEqualTo(3);
    }

    @Test
    void recipientsOfOneMessageNeverIncludeAnotherMessagesRecipients() {
        Message m = club(manager.getId(), "m", 1);
        Message other = club(manager.getId(), "other", 2);
        fixtures.recipient(m, p13.getId(), null);
        fixtures.recipient(other, p15.getId(), null);

        assertThat(names(recipients.findRecipients(m.getId(), "ALL", PageRequest.of(0, 20)))).containsExactly("Zed");
    }

    private static List<String> names(Page<MessageRecipientView> page) {
        return page.getContent().stream().map(MessageRecipientView::getLastName).toList();
    }

    // ---------------------------------------------------------------- Hub inbox

    private void inboxFixture() {
        // for p13: an old unread, an old read, a recent read, a recent unread, a recent deleted, and one for someone else
        Message oldUnread = club(manager.getId(), "old-unread", 60 * 24 * 60);
        Message oldRead = club(manager.getId(), "old-read", 60 * 24 * 50);
        Message recentRead = club(manager.getId(), "recent-read", 60 * 24 * 5);
        Message recentUnread = club(manager.getId(), "recent-unread", 60 * 24);
        Message deleted = club(manager.getId(), "deleted", 60);
        Message notMine = club(manager.getId(), "not-mine", 30);
        fixtures.recipient(oldUnread, p13.getId(), null);
        fixtures.recipient(oldRead, p13.getId(), ago(60 * 24 * 49));
        fixtures.recipient(recentRead, p13.getId(), ago(60 * 24 * 4));
        fixtures.recipient(recentUnread, p13.getId(), null);
        fixtures.recipient(deleted, p13.getId(), null);
        fixtures.recipient(notMine, p15.getId(), null);
        fixtures.softDelete(deleted, manager.getId());
    }

    private Page<MyMessageView> inbox(PlayerProfile p, boolean recentOnly, String pattern, int page, int size) {
        return recipients.findInbox(p.getId(), recentOnly, NOW.minus(30, ChronoUnit.DAYS), pattern, PageRequest.of(page, size));
    }

    private static List<String> inboxSubjects(Page<MyMessageView> page) {
        return page.getContent().stream().map(MyMessageView::getSubject).toList();
    }

    @Test
    void recentIsEveryUnreadMessageOfAnyAgePlusEverythingFromTheLastThirtyDays() {
        inboxFixture();

        Page<MyMessageView> recent = inbox(p13, true, "%", 0, 20);

        assertThat(inboxSubjects(recent)).containsExactly("recent-unread", "recent-read", "old-unread");
        assertThat(recent.getTotalElements()).isEqualTo(3);
    }

    @Test
    void historyIsEveryMessageNewestFirstWithoutDeletedOrOtherPlayersMessages() {
        inboxFixture();

        Page<MyMessageView> history = inbox(p13, false, "%", 0, 20);

        assertThat(inboxSubjects(history)).containsExactly("recent-unread", "recent-read", "old-read", "old-unread");
        assertThat(history.getContent()).extracting(v -> v.getReadAt() != null).containsExactly(false, true, true, false);
    }

    @Test
    void inboxSearchMatchesSubjectOrBodyCaseInsensitivelyAndLiterally() {
        Message a = fixtures.message(club.getId(), MessageAudienceType.CLUB, null, null, null, manager.getId(), "Kit 100% day", "Bring whites", ago(1));
        Message b = fixtures.message(club.getId(), MessageAudienceType.CLUB, null, null, null, manager.getId(), "Nets", "Bowlers under_score", ago(2));
        Message c = fixtures.message(club.getId(), MessageAudienceType.CLUB, null, null, null, manager.getId(), "Other", "Nothing here", ago(3));
        for (Message m : List.of(a, b, c)) {
            fixtures.recipient(m, p13.getId(), null);
        }

        assertThat(inboxSubjects(inbox(p13, false, "%100!%%", 0, 20))).containsExactly("Kit 100% day");
        assertThat(inboxSubjects(inbox(p13, false, "%under!_score%", 0, 20))).containsExactly("Nets");
        assertThat(inboxSubjects(inbox(p13, false, "%bring%", 0, 20))).containsExactly("Kit 100% day");
        assertThat(inboxSubjects(inbox(p13, false, "%underxscore%", 0, 20))).isEmpty();
        // an unescaped underscore would match any character, an escaped one must not
        assertThat(inboxSubjects(inbox(p13, false, "%under!_scor!_%", 0, 20))).isEmpty();
        assertThat(inbox(p13, false, "%100!%%", 0, 20).getTotalElements()).isEqualTo(1);
    }

    @Test
    void theInboxIsRealPagedPageTwoOfFortyFiveIsRowsTwentyOneToForty() {
        for (int i = 1; i <= 45; i++) {
            Message m = club(manager.getId(), String.format("m-%02d", i), 100 - i);
            fixtures.recipient(m, p13.getId(), null);
        }

        Page<MyMessageView> second = inbox(p13, true, "%", 1, 20);

        assertThat(second.getTotalElements()).isEqualTo(45);
        assertThat(inboxSubjects(second)).hasSize(20).startsWith("m-25").endsWith("m-06");
        assertThat(inbox(p13, true, "%", 2, 20).getContent()).hasSize(5);
        assertThat(inbox(p13, true, "%", 0, 50).getContent()).hasSize(45);
    }

    @Test
    void theInboxRowCarriesThePlayersOwnReadAtAndTheMessageFields() {
        Message m = fixtures.message(club.getId(), MessageAudienceType.SECTION, u13.getId(), null, null, manager.getId(), "Subj", "Line1\nLine2", ago(5));
        fixtures.recipient(m, p13.getId(), NOW);
        fixtures.recipient(m, p15.getId(), null);

        MyMessageView mine = inbox(p13, false, "%", 0, 20).getContent().get(0);
        MyMessageView theirs = inbox(p15, false, "%", 0, 20).getContent().get(0);

        assertThat(mine.getId()).isEqualTo(m.getId());
        assertThat(mine.getBody()).isEqualTo("Line1\nLine2");
        assertThat(mine.getAudienceType()).isEqualTo(MessageAudienceType.SECTION);
        assertThat(mine.getAudienceLabel()).isEqualTo("Section: Test");
        assertThat(mine.getSentAt()).isEqualTo(m.getSentAt());
        assertThat(mine.getReadAt()).isNotNull();
        assertThat(theirs.getReadAt()).isNull();
    }

    // ---------------------------------------------------------------- unread, read, read-all, single

    @Test
    void unreadCountIgnoresReadDeletedAndOtherPlayersMessages() {
        inboxFixture();

        assertThat(recipients.countUnread(p13.getId())).isEqualTo(2); // old-unread and recent-unread (deleted one excluded)
        assertThat(recipients.countUnread(p15.getId())).isEqualTo(1);
        assertThat(recipients.countUnread(pBoth.getId())).isZero();
    }

    @Test
    void existsActiveIsTrueOnlyForARecipientOfAnUndeletedMessage() {
        Message m = club(manager.getId(), "m", 1);
        Message gone = club(manager.getId(), "gone", 2);
        fixtures.recipient(m, p13.getId(), null);
        fixtures.recipient(gone, p13.getId(), null);
        fixtures.softDelete(gone, manager.getId());

        assertThat(recipients.existsActive(m.getId(), p13.getId())).isTrue();
        assertThat(recipients.existsActive(m.getId(), p15.getId())).isFalse();
        assertThat(recipients.existsActive(gone.getId(), p13.getId())).isFalse();
        assertThat(recipients.existsActive(UUID.randomUUID(), p13.getId())).isFalse();
    }

    @Test
    void markReadSetsTheTimeOnceAndTheFirstTimeWins() {
        Message m = club(manager.getId(), "m", 1);
        fixtures.recipient(m, p13.getId(), null);
        fixtures.recipient(m, p15.getId(), null);
        Instant first = NOW.minus(2, ChronoUnit.HOURS);
        Instant second = NOW;

        int changedFirst = tx.execute(s -> recipients.markRead(m.getId(), p13.getId(), first));
        int changedSecond = tx.execute(s -> recipients.markRead(m.getId(), p13.getId(), second));

        assertThat(changedFirst).isEqualTo(1);
        assertThat(changedSecond).isZero();
        assertThat(recipients.findOneForPlayer(m.getId(), p13.getId()).orElseThrow().getReadAt()).isEqualTo(first);
        assertThat(recipients.findOneForPlayer(m.getId(), p15.getId()).orElseThrow().getReadAt()).isNull();
    }

    @Test
    void markAllReadMarksEveryUnreadUndeletedMessageOfThePlayerOnlyAndReturnsHowMany() {
        inboxFixture();
        Instant when = NOW;

        int marked = tx.execute(s -> recipients.markAllRead(p13.getId(), when));

        assertThat(marked).isEqualTo(2);
        assertThat(recipients.countUnread(p13.getId())).isZero();
        assertThat(recipients.countUnread(p15.getId())).isEqualTo(1); // another player untouched
        // the already-read message keeps its own earlier time
        MyMessageView oldRead = inbox(p13, false, "%old-read%", 0, 20).getContent().get(0);
        assertThat(oldRead.getReadAt()).isBefore(when);
        int again = tx.execute(s -> recipients.markAllRead(p13.getId(), when));
        assertThat(again).isZero();
        // the deleted message stays unread in the audit rows
        Long deletedUnread = jdbc.queryForObject(
                "select count(*) from message_recipient r join message m on m.id = r.message_id where m.subject = 'deleted' and r.read_at is null",
                Long.class);
        assertThat(deletedUnread).isEqualTo(1);
    }

    @Test
    void findOneForPlayerIsEmptyForANonRecipientAndForADeletedMessage() {
        Message m = club(manager.getId(), "m", 1);
        Message gone = club(manager.getId(), "gone", 2);
        fixtures.recipient(m, p13.getId(), null);
        fixtures.recipient(gone, p13.getId(), null);
        fixtures.softDelete(gone, manager.getId());

        assertThat(recipients.findOneForPlayer(m.getId(), p13.getId())).isPresent();
        assertThat(recipients.findOneForPlayer(m.getId(), p15.getId())).isEmpty();
        assertThat(recipients.findOneForPlayer(gone.getId(), p13.getId())).isEmpty();
        Optional<MyMessageView> one = recipients.findOneForPlayer(m.getId(), p13.getId());
        assertThat(one.orElseThrow().getSubject()).isEqualTo("m");
    }

    // ---------------------------------------------------------------- migration 073

    private void insertMessage(String type, UUID section, UUID team, UUID player) {
        jdbc.update("insert into message (id, club_id, audience_type, section_id, team_id, player_profile_id, audience_label,"
                        + " subject, body, sent_by_person_id, sent_at) values (?, ?, ?, ?, ?, ?, 'label', 's', 'b', ?, ?)",
                UUID.randomUUID(), club.getId(), type, section, team, player, manager.getId(), Timestamp.from(NOW));
    }

    @Test
    void theCheckConstraintAcceptsEachConsistentAudienceRow() {
        insertMessage("CLUB", null, null, null);
        insertMessage("SECTION", u13.getId(), null, null);
        insertMessage("TEAM", null, teamU13.getId(), null);
        insertMessage("PLAYER", null, null, p13.getId());

        assertThat(fixtures.messageCount(club.getId())).isEqualTo(4);
    }

    @Test
    void theCheckConstraintRejectsAnInconsistentAudienceRow() {
        // a SECTION message without its section, a CLUB message carrying a team, a TEAM message carrying two ids,
        // a PLAYER message without a player, and an unknown type
        assertRejected(() -> insertMessage("SECTION", null, null, null));
        assertRejected(() -> insertMessage("CLUB", null, teamU13.getId(), null));
        assertRejected(() -> insertMessage("TEAM", u13.getId(), teamU13.getId(), null));
        assertRejected(() -> insertMessage("PLAYER", null, null, null));
        assertRejected(() -> insertMessage("BOGUS", null, null, null));
        assertThat(fixtures.messageCount(club.getId())).isZero();
    }

    private static void assertRejected(Runnable insert) {
        assertThatThrownBy(insert::run)
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("ck_message_audience");
    }

    @Test
    void theMigrationCreatesTheIndexesAndSeedsTheBuiltInRolesWithTheCommunicationPermissions() {
        List<String> indexes = jdbc.queryForList(
                "select indexname from pg_indexes where tablename in ('message', 'message_recipient')", String.class);
        assertThat(indexes).contains("ix_message_club_sent", "ix_message_recipient_player", "ix_message_recipient_unread");

        assertThat(rolePermissions("00000000-0000-4000-a000-000000000001")).containsExactlyInAnyOrder("COMMUNICATION_VIEW", "COMMUNICATION_SEND"); // Manager
        assertThat(rolePermissions("00000000-0000-4000-a000-000000000002")).containsExactlyInAnyOrder("COMMUNICATION_VIEW", "COMMUNICATION_SEND"); // Coordinator
        assertThat(rolePermissions("00000000-0000-4000-a000-000000000003")).containsExactlyInAnyOrder("COMMUNICATION_VIEW", "COMMUNICATION_SEND"); // Team Manager
        assertThat(rolePermissions("00000000-0000-4000-a000-000000000004")).isEmpty(); // Scorer
        assertThat(rolePermissions("00000000-0000-4000-a000-000000000005")).containsExactly("COMMUNICATION_VIEW"); // Viewer
    }

    private List<String> rolePermissions(String roleId) {
        return jdbc.queryForList(
                "select permission from access_role_permission where role_id = ?::uuid and permission like 'COMMUNICATION%'",
                String.class, roleId);
    }
}
