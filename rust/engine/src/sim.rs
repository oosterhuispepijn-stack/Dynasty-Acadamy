//! Headless simulation (Priority 1, Phase A): many seasons on many seeds with an autopilot that
//! makes ordinary manager decisions, and the numbers the balance work is checked against.
//!
//! `cargo run --release --example sim -- --seasons 20 --seeds 1-8 --mode dynasty`

use crate::session::{Session, find_by_id};
use jsv::{Value, get, items, json, num, number, path, to_str, truthy};
use std::collections::BTreeMap;

/// A run's settings.
#[derive(Clone, Debug)]
pub struct RunConfig {
    pub seed: u32,
    pub seasons: u32,
    pub mode: String,
    pub difficulty: String,
}

/// One academy-origin player followed through his career.
#[derive(Clone, Debug, Default)]
pub struct Tracked {
    pub intake_season: f64,
    pub intake_potential: f64,
    /// Best skill seen while he was 23 or younger.
    pub best_by_23: f64,
    /// He was seen at 23 (still at the club, so the record is complete).
    pub seen_at_23: bool,
}

/// One season's figures.
#[derive(Clone, Debug, Default)]
pub struct SeasonStats {
    pub season: f64,
    pub tier: f64,
    pub position: f64,
    pub squad: usize,
    pub academy: usize,
    pub ai_squad_min: usize,
    pub ai_squad_max: usize,
    pub income: f64,
    pub squad_wages: f64,
    pub all_expenses: f64,
    pub balance: f64,
    pub debt: f64,
    pub league_fixtures: usize,
    pub league_played: usize,
    pub cup_ties: usize,
    /// Pairs of the club's matches with no rest day between them.
    pub same_day_clashes: usize,
    pub clash_keys: Vec<(String, String)>,
    /// Fixture-days a match stayed unplayed after its day had passed.
    pub overdue_days: usize,
    pub continental_played: usize,
    pub no_legal_xi_days: usize,
    pub administration: bool,
}

/// A whole run's figures.
#[derive(Clone, Debug, Default)]
pub struct RunStats {
    pub seasons: Vec<SeasonStats>,
    pub intake: BTreeMap<String, Tracked>,
    pub sacked: bool,
    pub panicked: Option<String>,
}

/// Plays one save from a new game for `seasons` seasons.
pub fn run(cfg: &RunConfig) -> RunStats {
    let form = json!({
        "clubName": "Sim FC", "gameMode": cfg.mode.clone(), "difficulty": cfg.difficulty.clone(),
        "seed": number(f64::from(cfg.seed)), "dnaType": "technique"
    });
    let mut s = Session::new_save(&form);
    let mut stats = RunStats::default();
    let mut seen: std::collections::HashSet<String> = std::collections::HashSet::new();
    for p in all_players(&s) {
        seen.insert(to_str(get(&p, "id")));
    }
    let mut current = SeasonStats {
        season: 1.0,
        ..SeasonStats::default()
    };
    count_fixtures(&s, &mut current);
    let start_season = s.season;
    while s.season < start_season + f64::from(cfg.seasons) {
        // Play everything due today, then make the day's decisions.
        for _ in 0..3 {
            let due = s.due_unplayed_fixture();
            if truthy(&due) {
                let r = s.play_instant();
                if !truthy(get(&r, "ok")) {
                    break;
                }
                if truthy(get(&due, "isContinental")) {
                    current.continental_played += 1;
                } else if truthy(get(&due, "isCup")) {
                    current.cup_ties += 1;
                } else {
                    current.league_played += 1;
                }
            } else {
                break;
            }
        }
        // The calendar: no two matches without a rest day, nothing from an earlier day unplayed.
        let fixtures = s.player_fixtures();
        for pair in crate::calendar::clashes(&fixtures) {
            if !current.clash_keys.contains(&pair) {
                current.clash_keys.push(pair);
                current.same_day_clashes += 1;
            }
        }
        let now = crate::calendar::abs_day(s.week, s.day);
        current.overdue_days += fixtures
            .iter()
            .filter(|f| {
                !truthy(get(f, "played"))
                    && crate::calendar::abs_day(num(get(f, "week")), num(get(f, "day"))) < now
            })
            .count();
        if available_seniors(&s) < 11 {
            current.no_legal_xi_days += 1;
        }
        autopilot(&mut s);
        let before_season = s.season;
        let report = s.advance_day();
        if truthy(&report) {
            let fin = path(&s.world, &["weeklyReport", "finance"]);
            current.income += num(path(fin, &["income", "total"]));
            current.squad_wages += num(path(fin, &["expenses", "squadWages"]));
            current.all_expenses += num(path(fin, &["expenses", "total"]));
            track_players(&s, &mut stats);
        }
        if s.season != before_season {
            let rollover = get(&report, "rollover");
            current.position = num(path(rollover, &["summary", "position"]));
            close_season(&s, &mut current);
            stats.seasons.push(current.clone());
            // New players this rollover: the intake.
            for p in items(get(&s.club, "academy")) {
                let id = to_str(get(p, "id"));
                // Only the season's intake (other arrivals, such as self-applications, are not).
                if seen.insert(id.clone()) && jsv::truthy(get(p, "intakeClass")) {
                    stats.intake.insert(
                        id,
                        Tracked {
                            intake_season: s.season,
                            intake_potential: num(get(p, "potential")),
                            best_by_23: num(get(p, "skill")),
                            seen_at_23: false,
                        },
                    );
                }
            }
            current = SeasonStats {
                season: s.season,
                ..SeasonStats::default()
            };
            count_fixtures(&s, &mut current);
        }
        if truthy(get(&s.world, "gameOver")) {
            stats.sacked = true;
            break;
        }
    }
    stats
}

/// Seniors who could start today: not injured, suspended or out on loan.
pub fn available_seniors(s: &Session) -> usize {
    items(get(&s.club, "squad"))
        .iter()
        .filter(|p| {
            let injury = get(p, "injury");
            !(truthy(injury) && num(get(injury, "weeksOut")) > 0.0)
                && num(get(p, "suspension")) <= 0.0
                && !truthy(get(p, "loanedTo"))
        })
        .count()
}

fn all_players(s: &Session) -> Vec<Value> {
    items(get(&s.club, "squad"))
        .iter()
        .chain(items(get(&s.club, "academy")))
        .cloned()
        .collect()
}

fn track_players(s: &Session, stats: &mut RunStats) {
    for p in all_players(s) {
        if let Some(t) = stats.intake.get_mut(&to_str(get(&p, "id"))) {
            let age = num(get(&p, "age"));
            if age <= 23.0 {
                t.best_by_23 = t.best_by_23.max(num(get(&p, "skill")));
            }
            if age >= 23.0 {
                t.seen_at_23 = true;
            }
        }
    }
}

fn count_fixtures(s: &Session, current: &mut SeasonStats) {
    let club = &s.club;
    for week in items(&s.schedule) {
        for m in items(get(week, "matches")) {
            let ours =
                crate::save_compatibility::native::is_player_fixture_team(m, &json!("home"), club)
                    || crate::save_compatibility::native::is_player_fixture_team(
                        m,
                        &json!("away"),
                        club,
                    );
            if ours {
                current.league_fixtures += 1;
            }
        }
    }
}

fn close_season(s: &Session, current: &mut SeasonStats) {
    current.tier = num(get(&s.world, "playerTier"));
    current.squad = items(get(&s.club, "squad")).len();
    current.academy = items(get(&s.club, "academy")).len();
    let sizes: Vec<usize> = items(get(&s.world, "aiClubs"))
        .iter()
        .map(|c| items(get(c, "squad")).len())
        .collect();
    current.ai_squad_min = sizes.iter().copied().min().unwrap_or(0);
    current.ai_squad_max = sizes.iter().copied().max().unwrap_or(0);
    current.balance = num(get(&s.club, "balance"));
    current.debt = num(get(&s.club, "debt"));
    current.administration = jsv::truthy(path(&s.world, &["finance", "administration"]));
}

/// The autopilot's decisions for one day, the way an ordinary careful manager plays: answer
/// offers, keep the useful players under contract, promote the ready, sign when short.
pub fn autopilot(s: &mut Session) {
    let squad_len = |s: &Session| items(get(&s.club, "squad")).len();
    let weekly_wages = |s: &Session| s.wage_bill();
    // Money trouble (in debt and losing money each week): sell at a fair price and list the
    // highest earners, as a careful manager would.
    let config = crate::difficulty::native::config(&s.world);
    let week_net = num(get(
        &crate::economy::native::weekly_finances(
            &s.club,
            &s.world,
            &json!({ "incomeMultiplier": crate::difficulty::native::factor(config, "income") }),
        ),
        "net",
    ));
    let trouble = num(get(&s.club, "debt")) > 0.0 && week_net < 0.0;
    if trouble && squad_len(s) > 16 {
        let mut earners: Vec<Value> = items(get(&s.club, "squad")).to_vec();
        earners.sort_by(|a, b| {
            num(path(b, &["contract", "wage"])).total_cmp(&num(path(a, &["contract", "wage"])))
        });
        let mut list = items(get(&s.club, "transferList")).to_vec();
        for p in earners.iter().take(2) {
            if !list.iter().any(|x| jsv::same(x, get(p, "id"))) {
                list.push(get(p, "id").clone());
            }
        }
        jsv::set(&mut s.club, "transferList", Value::from(list));
    }
    // Offers: sell only for a clear profit and never below 20 seniors (in money trouble: at a
    // fair price, keeping 16).
    let offers: Vec<Value> = items(get(&s.world, "incomingOffers")).to_vec();
    for offer in offers {
        let player = find_by_id(get(&s.club, "squad"), get(&offer, "playerId")).cloned();
        let accept = match &player {
            Some(p) => {
                let value = crate::player::native::market_value(p);
                (num(get(&offer, "amount")) >= value * 1.3 && squad_len(s) > 20)
                    || (trouble && num(get(&offer, "amount")) >= value * 0.9 && squad_len(s) > 16)
            }
            None => false,
        };
        s.respond_to_offer(get(&offer, "id"), accept);
    }
    let window = crate::constants::native::transfer_window_open(s.week);
    // An agent's player when the squad is short and the club can afford him twice over.
    if truthy(get(&s.world, "agentOffer")) {
        let price = num(path(&s.world, &["agentOffer", "askingPrice"]));
        let accept = window && squad_len(s) < 20 && num(get(&s.club, "balance")) > price * 2.0;
        s.respond_to_agent_offer(accept);
    }
    // Tuesdays in a window: a free agent when short, if his wage fits the week (or the squad is
    // very thin).
    if window && s.day == 2.0 && squad_len(s) < 18 {
        let mut pool: Vec<Value> = items(get(&s.world, "freeAgents")).to_vec();
        pool.sort_by(|a, b| num(get(b, "skill")).total_cmp(&num(get(a, "skill"))));
        if let Some(p) = pool
            .into_iter()
            .find(|p| week_net - num(get(p, "askingWage")) >= 0.0 || squad_len(s) < 15)
        {
            let _ = s.sign_free_agent(get(&p, "id"));
        }
    }
    // Tuesdays in a window: scout, and buy the best affordable senior-age report when short.
    if window && s.day == 2.0 && squad_len(s) < 20 {
        s.generate_scout_reports();
        let reserve = weekly_wages(s) * 8.0;
        let mut reports: Vec<Value> = items(&s.scout_reports)
            .iter()
            .filter(|p| num(get(p, "age")) >= 18.0)
            .cloned()
            .collect();
        reports.sort_by(|a, b| num(get(b, "skill")).total_cmp(&num(get(a, "skill"))));
        if let Some(best) = reports.first() {
            let price = num(get(best, "askingPrice"));
            if num(get(&s.club, "balance")) - price > reserve {
                s.add_scout_target(get(best, "id"));
                let (signed, _) = s.bid_on_target(get(best, "id"), price);
                if !signed {
                    let counter = find_by_id(&s.transfer_targets, get(best, "id"))
                        .map(|t| num(get(t, "askingPrice")))
                        .unwrap_or(price);
                    if num(get(&s.club, "balance")) - counter > reserve {
                        let _ = s.bid_on_target(get(best, "id"), counter);
                    }
                }
                s.transfer_targets =
                    crate::session::without_id(&s.transfer_targets, get(best, "id"));
            }
        }
    }
    // In money trouble, release expiring academy players below potential 80 before the
    // deadline instead of retaining them on professional wages.
    if trouble && s.day == 5.0 && s.week == 28.0 {
        for p in s.pending_youth_decisions() {
            if num(get(&p, "potential")) < 80.0 && num(get(&p, "age")) >= 16.0 {
                s.decide_youth(get(&p, "id"), false);
            }
        }
    }
    // Friday of week 28: renew expiring seniors worth keeping (two tries).
    if s.day == 5.0 && s.week == 28.0 {
        let squad: Vec<Value> = items(get(&s.club, "squad")).to_vec();
        let mut skills: Vec<f64> = squad.iter().map(|p| num(get(p, "skill"))).collect();
        skills.sort_by(f64::total_cmp);
        let bar = skills.get(skills.len() * 3 / 10).copied().unwrap_or(0.0);
        // Keep a squad of 22: renew the best expiring players first until there are enough,
        // and anyone above the 30th skill percentile, while wages stay under the cost limit.
        let staying = squad
            .iter()
            .filter(|p| num(path(p, &["contract", "years"])) > 1.0)
            .count();
        let mut expiring: Vec<Value> = squad
            .iter()
            .filter(|p| num(path(p, &["contract", "years"])) <= 1.0 && num(get(p, "age")) <= 32.0)
            .cloned()
            .collect();
        expiring.sort_by(|a, b| num(get(b, "skill")).total_cmp(&num(get(a, "skill"))));
        let mut kept = staying;
        for p in expiring {
            let (_, wage_ratio, limit) = s.cost_ratios();
            let wanted = kept < 22 || num(get(&p, "skill")) >= bar;
            // Break-even: the raise must fit this week's net, unless the squad would get thin.
            let config = crate::difficulty::native::config(&s.world);
            let week = crate::economy::native::weekly_finances(
                &s.club,
                &s.world,
                &json!({ "incomeMultiplier": crate::difficulty::native::factor(config, "income") }),
            );
            let raise = crate::finance::market_wage(&p, &s.club, &s.world) * 1.15
                - num(path(&p, &["contract", "wage"]));
            let affordable = num(get(&week, "net")) - raise.max(0.0) >= 0.0 || kept < 16;
            if wanted && affordable && wage_ratio < limit - 0.1 {
                let in_admin = jsv::truthy(path(&s.world, &["finance", "administration"]));
                let demand = if in_admin {
                    num(path(&p, &["contract", "wage"]))
                } else {
                    crate::finance::market_wage(&p, &s.club, &s.world)
                };
                let (signed, _) = s.offer_contract(get(&p, "id"), demand.round(), 3.0, false);
                let signed = signed
                    || s.offer_contract(get(&p, "id"), (demand * 1.15).round(), 3.0, false)
                        .0;
                if signed {
                    kept += 1;
                }
            }
        }
    }
    // Mondays of weeks 2 and 19: promote the best academy players aged 18+ while the senior
    // squad is under 22, and anyone 17+ already better than the squad's median.
    if s.day == 1.0 && (s.week == 2.0 || s.week == 19.0 || items(get(&s.club, "squad")).len() < 16)
    {
        let mut skills: Vec<f64> = items(get(&s.club, "squad"))
            .iter()
            .map(|p| num(get(p, "skill")))
            .collect();
        skills.sort_by(f64::total_cmp);
        let median = skills.get(skills.len() / 2).copied().unwrap_or(0.0);
        let mut ready: Vec<Value> = items(get(&s.club, "academy"))
            .iter()
            .filter(|p| num(get(p, "age")) >= 17.0 && !truthy(get(p, "loanedTo")))
            .cloned()
            .collect();
        ready.sort_by(|a, b| num(get(b, "skill")).total_cmp(&num(get(a, "skill"))));
        for p in ready {
            let skill = num(get(&p, "skill"));
            let adult = num(get(&p, "age")) >= 18.0;
            if skill >= median || (adult && squad_len(s) < 22 && skill >= 40.0) || squad_len(s) < 18
            {
                s.promote_player(get(&p, "id"));
            }
        }
    }
}

/// The share of `xs` for which `f` holds, in percent.
pub fn pct<T>(xs: &[T], f: impl Fn(&T) -> bool) -> f64 {
    if xs.is_empty() {
        return 0.0;
    }
    xs.iter().filter(|x| f(x)).count() as f64 * 100.0 / xs.len() as f64
}
