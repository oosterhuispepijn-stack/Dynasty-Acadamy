//! The board (Priority 1, Phase G): season objectives scaled to the club, one multi-year
//! objective, reviews at weeks 12, 24 and 34, warnings below 35 and 20, and what low confidence
//! costs. Dismissal stays Legend Mode only (confidence 5 or lower after a final warning; the
//! difficulties are listed in `rules::BOARD_DISMISSAL_DIFFICULTIES`); everywhere else low
//! confidence limits transfer and upgrade spending until it recovers.
//!
//! State: `world.board = { season, startDebt, startFacilities, objectives: [...],
//! multi: {...}, warning: "none" | "warning" | "final", reviews: [...] }`.

use crate::constants::CUPS;
use crate::constants::rules::*;
use crate::session::Session;
use jsv::{Value, get, items, json, nn, num, number, path, same, spread, to_str, truthy};

fn confidence(s: &Session) -> f64 {
    nn(get(&s.world, "boardConfidence"), 60.0)
}

fn set_confidence(s: &mut Session, c: f64) {
    jsv::set(&mut s.world, "boardConfidence", number(c.clamp(0.0, 100.0)));
}

fn facilities_total(club: &Value) -> f64 {
    jsv::values(get(club, "facilities")).map(num).sum::<f64>()
        + nn(get(club, "academyLevel"), 1.0)
        + nn(path(club, &["stadium", "capacity"]), 0.0) / 1000.0
}

fn tier(s: &Session) -> f64 {
    nn(get(&s.world, "playerTier"), 2.0)
}

/// The club's league table position now (1-based).
pub fn league_position(s: &Session) -> f64 {
    let t = tier(s);
    let teams = crate::league::native::teams_for_tier(
        get(&s.world, "aiClubs"),
        &number(t),
        get(&s.club, "name"),
        &number(t),
    );
    let table = crate::league::native::table_from_schedule(&s.schedule, &Value::from(teams));
    let sorted = crate::finance::apply_deduction(
        crate::league::native::sort_table(&Value::from(table)),
        &s.world,
        get(&s.club, "name"),
        s.season,
    );
    sorted
        .iter()
        .position(|r| same(get(r, "name"), get(&s.club, "name")))
        .map_or(18.0, |i| i as f64 + 1.0)
}

/// Where the squad's strength ranks among the league's clubs (1 = strongest).
fn predicted_position(s: &Session) -> f64 {
    let squad = get(&s.club, "squad");
    let xi = crate::r#match::native::match_engine::get_best_eleven(
        squad,
        path(&s.club, &["tactics", "formation"]),
        &Value::Null,
    );
    let ours = crate::r#match::native::match_engine::calculate_strength(&xi);
    let t = tier(s);
    let better = items(get(&s.world, "aiClubs"))
        .iter()
        .filter(|c| num(get(c, "tier")) == t && num(get(c, "strength")) > ours)
        .count();
    better as f64 + 1.0
}

fn graduates_with_debut(s: &Session) -> f64 {
    items(get(&s.club, "squad"))
        .iter()
        .filter(|p| truthy(get(p, "homegrown")) && num(path(p, &["stats", "appearances"])) > 0.0)
        .count() as f64
}

fn youth_share(s: &Session) -> f64 {
    let (mut young, mut all) = (0.0, 0.0);
    for p in items(get(&s.club, "squad")) {
        let apps = num(path(p, &["stats", "appearances"]));
        all += apps;
        if num(get(p, "age")) <= 21.0 {
            young += apps;
        }
    }
    if all > 0.0 { young / all } else { 0.0 }
}

fn cup_rounds_won(s: &Session) -> f64 {
    let cup = path(&s.world, &["cups", "nationalCup"]);
    items(get(cup, "playerResults"))
        .iter()
        .filter(|r| truthy(get(r, "won")))
        .count() as f64
}

fn cup_round_name(index: f64) -> String {
    to_str(
        &items(path(&CUPS, &["nationalCup", "rounds"]))
            .get(index as usize)
            .cloned()
            .unwrap_or(Value::Null),
    )
}

/// Board confidence after a league match, judged against expectation (Follow-up to Phase G):
/// the result against the opponent's strength, and the table position against the board's
/// target. `opponent`: the rival team as the match engine got it; `letter`: W, D or L.
pub fn match_confidence_delta(
    world: &Value,
    club: &Value,
    opponent: &Value,
    letter: &str,
    position: f64,
) -> f64 {
    let xi = crate::r#match::native::match_engine::get_best_eleven(
        get(club, "squad"),
        path(club, &["tactics", "formation"]),
        path(club, &["tactics", "lineup"]),
    );
    let ours = crate::r#match::native::match_engine::calculate_strength(&xi);
    let theirs = nn(get(opponent, "strength"), ours);
    let row = if theirs > ours + BOARD_EVEN_MARGIN {
        BOARD_RESULT_VS_STRONGER
    } else if theirs < ours - BOARD_EVEN_MARGIN {
        BOARD_RESULT_VS_WEAKER
    } else {
        BOARD_RESULT_VS_EVEN
    };
    let result = match letter {
        "W" => row[0],
        "D" => row[1],
        _ => row[2],
    };
    let target = items(path(world, &["board", "objectives"]))
        .iter()
        .find(|o| get(o, "id") == "league")
        .map_or(10.0, |o| num(get(o, "target")));
    let place = if position <= target - BOARD_POSITION_MARGIN {
        1.0
    } else if position > target + BOARD_POSITION_MARGIN {
        -1.0
    } else {
        0.0
    };
    result + place
}

/// This season's objectives, scaled to the club's tier, squad and academy.
pub fn season_objectives(s: &Session) -> Value {
    let t = tier(s).clamp(1.0, 4.0);
    let ti = (t - 1.0) as usize;
    let target_position = (predicted_position(s) + 2.0).clamp(1.0, 17.0);
    let level = nn(get(&s.club, "academyLevel"), 1.0).clamp(1.0, 5.0);
    let debuts = BOARD_DEBUTS_BY_LEVEL[(level - 1.0) as usize];
    let share = BOARD_YOUTH_SHARE_BY_TIER[ti];
    let cup_round = BOARD_CUP_ROUND_BY_TIER[ti];
    let debt = nn(get(&s.club, "debt"), 0.0);
    let finance_label = if debt > 0.0 {
        format!(
            "Finish the season with no more than {} of debt",
            crate::constants::native::format_money(debt)
        )
    } else {
        "Finish the season out of debt".to_string()
    };
    json!([
        { "id": "league", "label": format!("Finish {} or higher in the league", ordinal(target_position)), "target": number(target_position) },
        { "id": "cup", "label": format!("Reach the National Cup {}", cup_round_name(cup_round)), "target": number(cup_round) },
        { "id": "finances", "label": finance_label, "target": number(debt) },
        { "id": "debuts", "label": format!("Give {} academy graduate(s) senior minutes", jsv::number_to_string(debuts)), "target": number(debuts) },
        { "id": "youth", "label": format!("Players 21 or younger make {}% of senior appearances", jsv::number_to_string((share * 100.0).round())), "target": number(share) },
        { "id": "infrastructure", "label": "Improve a facility, the academy or the stadium", "target": number(facilities_total(&s.club)) }
    ])
}

fn ordinal(n: f64) -> String {
    let n = n as i64;
    let suffix = match (n % 10, n % 100) {
        (1, x) if x != 11 => "st",
        (2, x) if x != 12 => "nd",
        (3, x) if x != 13 => "rd",
        _ => "th",
    };
    format!("{n}{suffix}")
}

/// An objective's state now: (met, on track, progress text). `final_review`: the season is over.
pub fn objective_state(s: &Session, o: &Value, final_review: bool) -> (bool, bool, String) {
    let target = num(get(o, "target"));
    let share_of_season = (s.week / 34.0).clamp(0.0, 1.0);
    match get(o, "id").as_str() {
        Some("league") => {
            let p = league_position(s);
            (p <= target, p <= target, format!("{} now", ordinal(p)))
        }
        Some("cup") => {
            let won = cup_rounds_won(s);
            let alive = truthy(path(&s.world, &["cups", "nationalCup", "playerAlive"]));
            let met = won >= target;
            (
                met,
                met || alive,
                if alive {
                    format!("{} round(s) won, still in", jsv::number_to_string(won))
                } else {
                    format!("out after {} round(s) won", jsv::number_to_string(won))
                },
            )
        }
        Some("finances") => {
            let debt = nn(get(&s.club, "debt"), 0.0);
            let met = debt <= target + 1.0;
            (
                met,
                met,
                format!("debt {}", crate::constants::native::format_money(debt)),
            )
        }
        Some("debuts") => {
            let n = graduates_with_debut(s);
            let pace = (target * share_of_season).floor();
            (
                n >= target,
                n >= target || n >= pace,
                format!("{} so far", jsv::number_to_string(n)),
            )
        }
        Some("youth") => {
            let share = youth_share(s);
            (
                share >= target,
                share >= target * 0.8,
                format!("{}% so far", jsv::number_to_string((share * 100.0).round())),
            )
        }
        Some("infrastructure") => {
            let done = facilities_total(&s.club) > target;
            (
                done,
                done || !final_review,
                if done {
                    "done".to_string()
                } else {
                    "not yet".to_string()
                },
            )
        }
        _ => (false, false, String::new()),
    }
}

fn multi_objective(s: &Session) -> Value {
    let t = tier(s);
    let deadline = s.season + BOARD_MULTI_SEASONS - 1.0;
    if t > 1.0 {
        json!({ "id": "promotion", "label": format!("Win promotion by the end of season {}", jsv::number_to_string(deadline)), "startTier": number(t), "startSeason": number(s.season), "deadlineSeason": number(deadline) })
    } else {
        json!({ "id": "europe", "label": format!("Qualify for Europe by the end of season {}", jsv::number_to_string(deadline)), "startTier": number(t), "startSeason": number(s.season), "deadlineSeason": number(deadline) })
    }
}

fn inbox(s: &mut Session, title: &str, body: String) {
    let item = crate::events::native::inbox_item(
        number(s.week),
        number(s.season),
        json!("board"),
        Value::from(title),
        Value::from(body),
        &json!({}),
    );
    let mut all = vec![item];
    all.extend(items(get(&s.world, "inbox")).iter().cloned());
    all.truncate(120);
    jsv::set(&mut s.world, "inbox", Value::from(all));
}

impl Session {
    /// A board for a save without one, or a new season's objectives. Safe to call any time.
    pub fn ensure_board(&mut self) {
        let board = get(&self.world, "board");
        if truthy(board) && num(get(board, "season")) == self.season {
            return;
        }
        let mut b = spread(board);
        b.insert("season", number(self.season));
        b.insert("startDebt", number(nn(get(&self.club, "debt"), 0.0)));
        b.insert("objectives", season_objectives(self));
        if !truthy(b.get("multi").unwrap_or(&jsv::UNDEFINED)) {
            b.insert("multi", multi_objective(self));
        }
        if !truthy(b.get("warning").unwrap_or(&jsv::UNDEFINED)) {
            b.insert("warning", json!("none"));
        }
        if !b.contains_key("reviews") {
            b.insert("reviews", json!([]));
        }
        jsv::set(&mut self.world, "board", Value::from(b));
    }

    /// The board's weekly part, after the tick: a review in weeks 12, 24 and 34.
    pub fn board_week(&mut self, week: f64) {
        self.ensure_board();
        if !BOARD_REVIEW_WEEKS.contains(&week) {
            return;
        }
        let final_review = week == *BOARD_REVIEW_WEEKS.last().unwrap_or(&34.0);
        let objectives = items(path(&self.world, &["board", "objectives"])).to_vec();
        let mut delta = 0.0;
        let mut lines = Vec::new();
        let mut states = Vec::new();
        for o in &objectives {
            let (met, on_track, progress) = objective_state(self, o, final_review);
            let d = if final_review {
                if met {
                    BOARD_FINAL_MET
                } else {
                    BOARD_FINAL_MISSED
                }
            } else if on_track {
                BOARD_MID_ON_TRACK
            } else {
                BOARD_MID_BEHIND
            };
            delta += d;
            let verdict = if final_review {
                if met { "met" } else { "missed" }
            } else if on_track {
                "on track"
            } else {
                "behind"
            };
            lines.push(format!(
                "{}: {verdict} ({progress})",
                to_str(get(o, "label"))
            ));
            states.push(json!({ "id": get(o, "id"), "verdict": verdict, "progress": progress }));
        }
        let before = confidence(self);
        set_confidence(self, before + delta);
        let after = confidence(self);
        let review = json!({ "season": number(self.season), "week": number(week), "change": number(after - before), "confidence": number(after), "objectives": states });
        let mut reviews = items(path(&self.world, &["board", "reviews"])).to_vec();
        reviews.push(review);
        let start = reviews.len().saturating_sub(9);
        let mut b = spread(get(&self.world, "board"));
        b.insert("reviews", Value::from(reviews[start..].to_vec()));
        jsv::set(&mut self.world, "board", Value::from(b));
        let title = if final_review {
            "Board: season review"
        } else {
            "Board review"
        };
        inbox(
            self,
            title,
            format!(
                "Confidence {} -> {}. {}",
                jsv::number_to_string(before.round()),
                jsv::number_to_string(after.round()),
                lines.join(" ")
            ),
        );
        self.board_warnings();
    }

    /// Warnings below 35 and 20; dismissal (Legend Mode only) at 5 or lower after a final
    /// warning given at an earlier review.
    fn board_warnings(&mut self) {
        let c = confidence(self);
        let warning = to_str(path(&self.world, &["board", "warning"]));
        let difficulty = get(&self.world, "difficulty")
            .as_str()
            .unwrap_or("academy-director")
            .to_string();
        let can_dismiss = BOARD_DISMISSAL_DIFFICULTIES.contains(&difficulty.as_str());
        if can_dismiss && warning == "final" && c <= BOARD_DISMISSAL_CONFIDENCE {
            let score = crate::legacy::native::score(get(&self.world, "legacy"), &self.club);
            let text = format!(
                "SACKED. In Legend Mode there are no second chances. Your final legacy score: {}",
                jsv::number_to_string(score)
            );
            jsv::set(&mut self.world, "gameOver", Value::from(text.clone()));
            inbox(self, "SACKED", text);
            return;
        }
        let next = if c < BOARD_FINAL_WARNING {
            "final"
        } else if c < BOARD_WARNING {
            "warning"
        } else {
            "none"
        };
        if next != warning {
            let body = match next {
                "final" if can_dismiss => format!(
                    "Final warning: confidence is {}. In Legend Mode the board will dismiss you if it falls to {} or lower at a review. No transfer fees or upgrades until it recovers.",
                    jsv::number_to_string(c.round()),
                    jsv::number_to_string(BOARD_DISMISSAL_CONFIDENCE)
                ),
                "final" => format!(
                    "Final warning: confidence is {}. No transfer fees or upgrades until it recovers above {}.",
                    jsv::number_to_string(c.round()),
                    jsv::number_to_string(BOARD_FINAL_WARNING)
                ),
                "warning" => format!(
                    "Warning: confidence is {}. Transfer fees are capped and upgrades frozen until it recovers to {}.",
                    jsv::number_to_string(c.round()),
                    jsv::number_to_string(BOARD_WARNING)
                ),
                _ => {
                    "The board's confidence has recovered. Spending limits are lifted.".to_string()
                }
            };
            let mut b = spread(get(&self.world, "board"));
            b.insert("warning", Value::from(next));
            jsv::set(&mut self.world, "board", Value::from(b));
            inbox(self, "Board", body);
        }
    }

    /// After the rollover: the multi-year objective is judged, then a new season's board.
    pub fn board_new_season(&mut self) {
        let multi = path(&self.world, &["board", "multi"]).clone();
        if truthy(&multi) {
            let met = match get(&multi, "id").as_str() {
                Some("promotion") => tier(self) < num(get(&multi, "startTier")),
                _ => truthy(get(&self.world, "continental")),
            };
            let finished_season = self.season - 1.0;
            let expired = finished_season >= num(get(&multi, "deadlineSeason"));
            if met || expired {
                let change = if met {
                    BOARD_MULTI_MET
                } else {
                    BOARD_MULTI_MISSED
                };
                let c = confidence(self);
                set_confidence(self, c + change);
                inbox(
                    self,
                    "Board: long-term objective",
                    format!(
                        "{}: {}. Confidence {}.",
                        to_str(get(&multi, "label")),
                        if met { "achieved" } else { "missed" },
                        if met { "rises" } else { "falls" }
                    ),
                );
                let mut b = spread(get(&self.world, "board"));
                b.insert("multi", multi_objective(self));
                jsv::set(&mut self.world, "board", Value::from(b));
            }
        }
        self.ensure_board();
        self.board_warnings();
    }

    /// A cup tie's result moves confidence (league results already do).
    pub fn board_cup_result(&mut self, won: bool) {
        let c = confidence(self);
        set_confidence(self, c + if won { BOARD_CUP_WIN } else { BOARD_CUP_LOSS });
    }

    /// Why the board would refuse this spending now, if it would. `kind`: "transfer" (a fee of
    /// `amount`) or "upgrade".
    pub fn spending_block(&self, kind: &str, amount: f64) -> Option<String> {
        // The financial regulations come first (Phase I).
        if let Some(reason) = self.finance_block(kind, amount) {
            return Some(reason);
        }
        let c = confidence(self);
        if c >= BOARD_WARNING {
            return None;
        }
        if kind == "upgrade" {
            return Some(format!(
                "The board has frozen upgrades until its confidence recovers to {} (now {}).",
                jsv::number_to_string(BOARD_WARNING),
                jsv::number_to_string(c.round())
            ));
        }
        if amount <= 0.0 {
            return None;
        }
        if c < BOARD_FINAL_WARNING {
            return Some(format!(
                "The board allows no transfer fees until its confidence recovers above {} (now {}).",
                jsv::number_to_string(BOARD_FINAL_WARNING),
                jsv::number_to_string(c.round())
            ));
        }
        let cap = (nn(get(&self.club, "balance"), 0.0) * BOARD_RESTRICTED_FEE_SHARE).max(0.0);
        if amount > cap {
            return Some(format!(
                "With confidence at {}, the board caps a transfer fee at {}.",
                jsv::number_to_string(c.round()),
                crate::constants::native::format_money(cap)
            ));
        }
        None
    }
}
