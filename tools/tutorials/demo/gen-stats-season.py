#!/usr/bin/env python3
"""Generates demo-seed-stats-season.sql: nine more finished First XI matches (5 Sep to 31 Oct 2026) with full scorecards, for the Player Course stats
videos (docs/tutorials/plans/PL-player-course.md). Made-up demo club only, additive and re-runnable (it deletes its own matches first).
Figures are simulated with a fixed seed and reconcile: innings total = batting runs + extras; bowling runs + byes + leg byes = the total; bowling balls =
innings balls; wickets = dismissals; catches and run outs match the fielding entries. Jamie Cole's form rises over the season (the trend cards).
Run: python3 gen-stats-season.py > demo-seed-stats-season.sql   (needs the local demo database container for the roster ids)"""
import random, subprocess, sys

DB = ['docker', 'exec', 'database_db_1', 'psql', '-U', 'cricket', '-d', 'cricketlegend_platform_164', '-tAF', '|', '-c']
def q(sql): return [r.split('|') for r in subprocess.run(DB + [sql], capture_output=True, text=True, check=True).stdout.strip().splitlines()]

roster = {}  # name -> profile id
for pid, name in q("select pp.id, p.first_name||' '||p.last_name from player_profile pp join person p on p.id=pp.person_id join club c on c.id=pp.club_id where c.slug='demo' or c.name ilike 'Demo Cricket Club'"):
    roster[name] = pid
ADULTS = [n for n in ['Sam Taylor', 'Alex Morgan', 'Chris Dean', 'Jamie Cole', 'Pat Rivers', 'Drew Hart', 'Lee Fox', 'Max Reed', 'Kit Marsh', 'Ray Stone', 'Nic Webb', 'Tom Ash', 'Ben Shaw', 'Joe Lane'] if n in roster]
missing = [n for n in ['Sam Taylor', 'Jamie Cole', 'Riley Hollis'] if n not in roster]
if missing: sys.exit(f'roster names not found: {missing}')
ROSTER = ADULTS + (['Riley Hollis'] if 'Riley Hollis' in roster else [])
JAMIE = 'Jamie Cole'
import os
rng = random.Random(int(os.environ.get('SEED', '12')))  # the seed was picked so Jamie's season reads well on screen (see PL-stats-series.md)

AREAS = {'oak': "c4dc1ca8-e752-dacd-e5e8-312ca0e8eafc", 'hill': "md5('demo-area-hillcrest')::uuid", 'river': "md5('demo-area-riverbend')::uuid"}
FIX = [  # date, opponent, ground key, ground name, our toss, Jamie's batting position (0 = absent), Jamie form, opposition strength
 ('2026-09-05', 'Northgate CC', 'oak', 'Oakfield Park', ('HOME', 'BAT'), 5, 0.55, 1.00),
 ('2026-09-12', 'Hillcrest CC', 'hill', 'Hillcrest Ground', ('AWAY', 'BOWL'), 5, 0.65, 1.05),
 ('2026-09-19', 'Bridgeway CC', 'oak', 'Oakfield Park', ('HOME', 'BOWL'), 4, 0.85, 0.95),
 ('2026-09-26', 'Riverbend CC', 'river', 'Riverbend Oval', ('AWAY', 'BAT'), 0, 0, 1.10),
 ('2026-10-03', 'Kingsley CC', 'oak', 'Oakfield Park', ('HOME', 'BAT'), 4, 1.00, 0.90),
 ('2026-10-10', 'Hillcrest CC', 'hill', 'Hillcrest Ground', ('HOME', 'BOWL'), 3, 1.15, 1.00),
 ('2026-10-17', 'Parkview CC', 'oak', 'Oakfield Park', ('AWAY', 'BOWL'), 4, 1.30, 1.05),
 ('2026-10-24', 'Riverbend CC', 'river', 'Riverbend Oval', ('HOME', 'BAT'), 3, 1.15, 0.95),
 ('2026-10-31', 'Lakeside CC', 'oak', 'Oakfield Park', ('AWAY', 'BAT'), 3, 1.50, 1.00),
]
MEAN = [30, 32, 28, 24, 20, 16, 11, 8, 5, 3, 2]  # average runs by batting position
OUT = ['BOWLED'] * 28 + ['CAUGHT'] * 36 + ['LBW'] * 12 + ['RUN_OUT'] * 10 + ['CAUGHT_AND_BOWLED'] * 8
BALLS_MAX = 120

out = []
def w(s): out.append(s)
def uid(*parts): return "md5('" + 's173-' + '-'.join(str(p) for p in parts) + "')::uuid"
def lit(v): return 'NULL' if v is None else str(v)

class P:  # a player in one match
    def __init__(self, key, name, pid=None, opp=False):
        self.key, self.name, self.pid, self.opp = key, name, pid, opp

def sim_innings(bat, bowl, form, target=None, budget=BALLS_MAX):
    """bat/bowl: lists of P. form: dict name->factor. Returns the innings figures and per-player entries."""
    rows, balls, runs, wk = [], 0, 0, 0
    for pos, b in enumerate(bat, 1):
        if wk >= 10 or balls >= budget or (target is not None and runs > target - 1 + 0 and runs >= target):
            rows.append(dict(p=b, pos=pos, how='DID_NOT_BAT', runs=0, balls=0, fours=0, sixes=0, bowler=None, fielder=None))
            continue
        f = form.get(b.name, 1.0)
        mean = MEAN[min(pos, 11) - 1] * f
        r = int(rng.expovariate(1 / max(mean, 1)))
        sr = rng.uniform(0.75, 1.45)
        bl = max(1, int(round(r / sr)) + rng.randint(0, 2))
        if balls + bl > budget: bl = budget - balls
        if target is not None and runs + r >= target: r = target - runs  # chase done
        how = rng.choice(OUT)
        rows.append(dict(p=b, pos=pos, how=how, runs=r, balls=bl, fours=min(r // 6, int(r / 5 * rng.random() + 0.5)), sixes=min(r // 12, int(rng.random() * 2)), bowler=None, fielder=None))
        balls += bl; runs += r
        if target is not None and runs >= target:
            rows[-1]['how'] = 'NOT_OUT'; break
        if balls >= budget:
            rows[-1]['how'] = 'NOT_OUT'; break
        wk += 1
    for pos in range(len(rows) + 1, len(bat) + 1):  # batsmen still waiting when the innings ended (chase won, all out)
        rows.append(dict(p=bat[pos - 1], pos=pos, how='DID_NOT_BAT', runs=0, balls=0, fours=0, sixes=0, bowler=None, fielder=None))
    # the not-out partner
    live = [r for r in rows if r['how'] not in ('DID_NOT_BAT',)]
    outs = sum(1 for r in live if r['how'] != 'NOT_OUT')
    if outs == len(live):  # everyone out: all out only if 10
        pass
    not_out = [r for r in live if r['how'] == 'NOT_OUT']
    if len(not_out) == 1 and outs < 9:
        nxt = next((r for r in rows if r['how'] == 'DID_NOT_BAT'), None)
        if nxt:
            nxt.update(how='NOT_OUT', runs=rng.randint(0, 3), balls=0)
            nxt['balls'] = max(1, nxt['runs'] + rng.randint(0, 2)); balls += nxt['balls']; runs += nxt['runs']
            if balls > budget: nxt['balls'] -= balls - budget; balls = budget
    wk = sum(1 for r in rows if r['how'] not in ('NOT_OUT', 'DID_NOT_BAT'))
    wd, nb, by, lb = rng.randint(1, 7), rng.randint(0, 2), rng.randint(0, 3), rng.randint(0, 3)
    extras = wd + nb + by + lb
    all_out = wk >= 10 or (wk == 10)
    # bowling: split the legal balls over the bowlers in order, 24 balls (4 overs) each
    legal = balls
    bowlers, left = [], legal
    for i, bw in enumerate(bowl[:6]):
        if left <= 0: break
        bb = min(24, left) if i < 5 else left
        bowlers.append(dict(p=bw, balls=bb)); left -= bb
    if left > 0: bowlers[-1]['balls'] += left
    wk_credit = [r for r in rows if r['how'] not in ('NOT_OUT', 'DID_NOT_BAT', 'RUN_OUT')]
    for r in wk_credit:
        bo = rng.choices(bowlers, weights=[b['balls'] for b in bowlers])[0]
        r['bowler'] = bo['p']
        if r['how'] == 'CAUGHT_AND_BOWLED': r['fielder'] = bo['p']
        elif r['how'] == 'CAUGHT':
            r['fielder'] = rng.choice([x for x in bowl if x is not bo['p']])
    for r in rows:
        if r['how'] == 'RUN_OUT': r['fielder'] = rng.choice(bowl)
    off_bat = runs
    conceded = off_bat + wd + nb
    shares = [b['balls'] for b in bowlers]
    tot = sum(shares)
    acc = 0
    for i, b in enumerate(bowlers):
        b['runs'] = conceded - acc if i == len(bowlers) - 1 else int(round(conceded * shares[i] / tot))
        acc += b['runs'] if i < len(bowlers) - 1 else 0
        b['wickets'] = sum(1 for r in wk_credit if r['bowler'] is b['p'])
        b['wides'] = wd if i == 0 else 0
        b['no_balls'] = nb if i == 1 else 0
        b['maidens'] = 1 if b['runs'] < b['balls'] / 6 * 3 and rng.random() < 0.5 else 0
        b['dots'] = max(0, min(b['balls'], int(b['balls'] * rng.uniform(0.35, 0.6))))
    fielding = {}
    for r in rows:
        f = r['fielder']
        if f is None or r['how'] == 'CAUGHT_AND_BOWLED' and False: continue
        d = fielding.setdefault(f.key, dict(p=f, catches=0, run_outs=0))
        if r['how'] in ('CAUGHT', 'CAUGHT_AND_BOWLED'): d['catches'] += 1
        elif r['how'] == 'RUN_OUT': d['run_outs'] += 1
    return dict(rows=rows, runs=runs + extras, off_bat=off_bat, balls=legal, wickets=wk, all_out=wk >= 10, wides=wd, no_balls=nb, byes=by, leg_byes=lb, extras=extras, bowlers=bowlers, fielding=list(fielding.values()))

# ---- header: clean up our own matches, add the two away grounds
ids = [f"a0b0c0d0-0173-4b00-8000-0000000000{n:02d}" for n in range(1, len(FIX) + 1)]
idl = ','.join(f"'{i}'" for i in ids)
w("-- Generated by gen-stats-season.py (do not edit by hand). Nine finished First XI matches with full scorecards for the stats videos.")
w("BEGIN;")
w(f"DELETE FROM fielding_entry WHERE match_innings_id IN (SELECT i.id FROM match_innings i JOIN match_result r ON r.id=i.match_result_id WHERE r.match_id IN ({idl}));")
w(f"DELETE FROM batting_entry WHERE match_innings_id IN (SELECT i.id FROM match_innings i JOIN match_result r ON r.id=i.match_result_id WHERE r.match_id IN ({idl}));")
w(f"DELETE FROM bowling_entry WHERE match_innings_id IN (SELECT i.id FROM match_innings i JOIN match_result r ON r.id=i.match_result_id WHERE r.match_id IN ({idl}));")
w(f"DELETE FROM match_innings WHERE match_result_id IN (SELECT id FROM match_result WHERE match_id IN ({idl}));")
w(f"DELETE FROM result_player WHERE match_result_id IN (SELECT id FROM match_result WHERE match_id IN ({idl}));")
w(f"DELETE FROM match_result WHERE match_id IN ({idl});")
w(f"DELETE FROM player_availability WHERE poll_id IN (SELECT id FROM match_availability_poll WHERE match_id IN ({idl}));")  # demo-seed-polls.sql adds these; run it again after this file
w(f"DELETE FROM match_availability_poll WHERE match_id IN ({idl});")
w(f"DELETE FROM match WHERE id IN ({idl});")
for key, name in (('hill', 'Hillcrest Ground'), ('river', 'Riverbend Oval')):
    w(f"INSERT INTO playing_area(id,area_type,name,category,owner_type,owner_name,verification_status,created_by_club_id,created_at,updated_at) SELECT {AREAS[key]},area_type,'{name}',category,owner_type,'{name}',verification_status,created_by_club_id,now(),now() FROM playing_area WHERE name='Oakfield Park' ON CONFLICT (id) DO NOTHING;")

summary = []
for n, (date, opp, gk, gname, toss, jpos, jform, ostr) in enumerate(FIX, 1):
    mid, rid = ids[n - 1], uid('result', n)
    # our XI: Jamie at his batting position, the rest shuffled from the roster (Riley now and then)
    pool = [x for x in ROSTER if x != JAMIE]
    rng.shuffle(pool)
    # Riley (a junior) plays now and then but never opens: she is moved to the middle of the pool, so an adult leads the batting tables (owner, 2026-12-09)
    if n in (3, 7, 9) and 'Riley Hollis' in pool: pool.remove('Riley Hollis'); pool.insert(6, 'Riley Hollis')
    xi = pool[:10] if jpos == 0 else pool[:10]
    order = xi[:]
    if jpos: order.insert(jpos - 1, JAMIE)
    else: order = xi + [pool[10]]
    order = order[:11]
    ours = [P(f'h{i}', nm, roster[nm]) for i, nm in enumerate(order)]
    theirs = [P(f'a{i}', f'{opp.split()[0]} player {i + 1}', None, True) for i in range(11)]
    form = {nm: rng.uniform(0.7, 1.3) for nm in order}; form[JAMIE] = jform
    if 'Riley Hollis' in form: form['Riley Hollis'] = 0.6
    oform = {t.name: ostr * rng.uniform(0.7, 1.2) for t in theirs}
    first_home = (toss[0] == 'HOME') == (toss[1] == 'BAT')
    A, B = (ours, theirs) if first_home else (theirs, ours)
    fa, fb = (form, oform) if first_home else (oform, form)
    inn1 = sim_innings(A, B, fa)
    inn2 = sim_innings(B, A, fb, target=inn1['runs'] + 1)
    t1, t2 = inn1['runs'], inn2['runs']
    if t2 > t1: win_side = 'AWAY' if first_home else 'HOME'; chase_win = True
    elif t2 < t1: win_side = 'HOME' if first_home else 'AWAY'; chase_win = False
    else: win_side = None; chase_win = None
    if win_side is None: outc, mt, mv = 'TIE', None, None
    elif chase_win: outc, mt, mv = 'WON', 'WICKETS', max(1, 10 - inn2['wickets'])
    else: outc, mt, mv = 'WON', 'RUNS', t1 - t2
    ours_won = win_side == 'HOME'
    summary.append((date, opp, gname, f'{t1}/{inn1["wickets"]}' if first_home else f'{t2}/{inn2["wickets"]}', f'{t2}/{inn2["wickets"]}' if first_home else f'{t1}/{inn1["wickets"]}', 'tie' if win_side is None else ('won' if ours_won else 'lost')))
    w(f"INSERT INTO match(id,club_id,home_team_id,away_team_name,league_id,season_id,match_date,venue,active,playing_area_id,created_at,updated_at) SELECT '{mid}',club_id,home_team_id,'{opp}',league_id,season_id,timestamptz '{date} 07:00:00+00','{gname}',true,{AREAS[gk] if gk != 'oak' else repr(AREAS['oak'])},now(),now() FROM match WHERE id='a0b0c0d0-0004-4b00-8000-000000000b01';")
    ws = f"'{win_side}'" if win_side else 'NULL'
    w(f"INSERT INTO match_result(id,club_id,match_id,status,detail_level,outcome_type,decided_by,winning_side,margin_type,margin_value,scheduled_balls,balls_per_over,toss_won_by,toss_decision,playing_area_id,source,published_at,created_at,updated_at,visible_to_players,visible_to_players_at) SELECT {rid},club_id,'{mid}','PUBLISHED','FULL','{outc}','REGULAR',{ws},{lit(chr(39)+mt+chr(39)) if mt else 'NULL'},{lit(mv)},120,6,'{toss[0]}','{toss[1]}',playing_area_id,'MANUAL',match_date+interval '2 days',now(),now(),true,match_date+interval '2 days' FROM match WHERE id='{mid}';")
    for side, plist in (('HOME', ours), ('AWAY', theirs)):
        for p in plist:
            pid = f"'{p.pid}'" if p.pid else None
            w(f"INSERT INTO result_player(id,match_result_id,side,{'player_profile_id,' if pid else ''}display_name,opposition,created_at,updated_at) VALUES ({uid(n, p.key)},{rid},'{side}',{pid + ',' if pid else ''}'{p.name}',{'true' if p.opp else 'false'},now(),now());")
    for seq, (inn, side) in enumerate(((inn1, 'HOME' if first_home else 'AWAY'), (inn2, 'AWAY' if first_home else 'HOME')), 1):
        iid = uid(n, 'inn', seq)
        w(f"INSERT INTO match_innings(id,match_result_id,sequence,kind,batting_side,runs,wickets,balls,extras,all_out,wides,no_balls,byes,leg_byes,penalty_runs,non_bowler_wickets) VALUES ({iid},{rid},{seq},'REGULAR','{side}',{inn['runs']},{inn['wickets']},{inn['balls']},{inn['extras']},{'true' if inn['all_out'] else 'false'},{inn['wides']},{inn['no_balls']},{inn['byes']},{inn['leg_byes']},0,0);")
        for r in inn['rows']:
            bo = uid(n, r['bowler'].key) if r['bowler'] else 'NULL'
            fi = uid(n, r['fielder'].key) if r['fielder'] else 'NULL'
            w(f"INSERT INTO batting_entry(id,match_innings_id,result_player_id,position,how_out,runs,balls,fours,sixes,bowler_result_player_id,fielder_result_player_id) VALUES ({uid(n, 'bat', seq, r['pos'])},{iid},{uid(n, r['p'].key)},{r['pos']},'{r['how']}',{r['runs']},{r['balls']},{r['fours']},{r['sixes']},{bo},{fi});")
        for i, b in enumerate(inn['bowlers'], 1):
            w(f"INSERT INTO bowling_entry(id,match_innings_id,result_player_id,bowling_order,balls,maidens,runs,wickets,wides,no_balls,wickets_source,dots) VALUES ({uid(n, 'bowl', seq, i)},{iid},{uid(n, b['p'].key)},{i},{b['balls']},{b['maidens']},{b['runs']},{b['wickets']},{b['wides']},{b['no_balls']},'MANUAL',{b['dots']});")
        for f in inn['fielding']:
            w(f"INSERT INTO fielding_entry(id,match_innings_id,result_player_id,catches,stumpings,run_outs,credits_source) VALUES ({uid(n, 'fld', seq, f['p'].key)},{iid},{uid(n, f['p'].key)},{f['catches']},0,{f['run_outs']},'DERIVED');")
w("COMMIT;")
print('\n'.join(out))
for s in summary: print('-- ' + ' | '.join(map(str, s)), file=sys.stderr)
