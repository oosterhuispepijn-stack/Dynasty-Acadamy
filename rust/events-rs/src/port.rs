//! The Rust port of `src/logic/events.js`: inbox items, private-life events (GDD #11), the
//! wonderkid story engine (GDD #12), golden-generation news (GDD #13) and press conferences.

#![forbid(unsafe_code)]

#[path = "port/pinned.rs"]
mod pinned;

use engine::constants::{DNA_TYPES, STORY_ARCHETYPES};
use engine::rng::native::{chance, pick};
use jsv::{Map, Value, json};
use jsv::{get, items, nn, num, number, or, path, spread, to_str, truthy};
use std::cell::Cell;
use std::sync::LazyLock;

thread_local! {
    /// `inboxCounter`: module state, starting at 1.
    static INBOX_COUNTER: Cell<u64> = const { Cell::new(1) };
}

/// `PRIVATE_LIFE_EVENTS` without the body and weight functions (see `body` and `weight`).
static PRIVATE_LIFE_EVENTS: LazyLock<Value> = LazyLock::new(|| {
    json!([
        { "id": "homesick", "title": "Homesickness", "actions": [
            { "id": "psychologist", "label": "Club psychologist sessions", "effect": { "morale": 12, "needsPsychologist": true } },
            { "id": "family-contact", "label": "Arrange family visits", "effect": { "morale": 8, "attachment": 5 } },
            { "id": "ignore", "label": "He needs to toughen up", "effect": { "morale": -8, "potential": -1 } }
        ] },
        { "id": "academics", "title": "Failing at school", "actions": [
            { "id": "study-leave", "label": "Grant study leave (misses a week)", "effect": { "academics": 20, "skipTraining": true } },
            { "id": "tutor", "label": "Hire a private tutor ($3,000)", "effect": { "academics": 25, "cost": 3000 } },
            { "id": "ignore", "label": "Football comes first", "effect": { "academics": -10, "morale": -5 } }
        ] },
        { "id": "social-media", "title": "Social media controversy", "actions": [
            { "id": "discipline", "label": "Disciplinary action + media training", "effect": { "morale": -5, "professionalism": 2 } },
            { "id": "defend", "label": "Defend him publicly", "effect": { "morale": 10, "reputation": -2 } },
            { "id": "ignore", "label": "Let it blow over", "effect": { "reputation": -1 } }
        ] },
        { "id": "family-dispute", "title": "Family dispute", "actions": [
            { "id": "meeting", "label": "Personal manager meeting", "effect": { "morale": 8, "attachment": 8 } },
            { "id": "promise", "label": "Promise more opportunities", "effect": { "attachment": 12, "promise": true } },
            { "id": "ignore", "label": "The team comes first", "effect": { "attachment": -10 } }
        ] },
        { "id": "burnout", "title": "Burnout warning", "actions": [
            { "id": "rest", "label": "Full week of rest", "effect": { "fitness": 25, "skipTraining": true } },
            { "id": "psychologist", "label": "Psychologist support", "effect": { "morale": 10, "fitness": 10, "needsPsychologist": true } },
            { "id": "push", "label": "Push through it", "effect": { "fitness": -10, "injuryRisk": true } }
        ] }
    ])
});

/// The event's `body(p)` text.
fn body(event_id: &str, p: &Value) -> String {
    let name = to_str(get(p, "name"));
    match event_id {
        "homesick" => {
            format!("{name} is struggling being away from home. His focus in training has dipped.")
        }
        "academics" => format!(
            "{name}'s academic results have collapsed. His school is threatening to pull him from training."
        ),
        "social-media" => {
            format!("{name} posted something he shouldn't have. The local press has picked it up.")
        }
        "family-dispute" => format!(
            "{name}'s family is unhappy about his playing time and hinting at a move elsewhere."
        ),
        _ => {
            format!("The sports science team reports {name} is mentally and physically exhausted.")
        }
    }
}

/// The event's `weight(p)`.
fn weight(event_id: &str, p: &Value) -> f64 {
    let age = num(get(p, "age"));
    match event_id {
        "homesick" => {
            let arch = get(p, "archetype")
                .as_str()
                .and_then(|a| STORY_ARCHETYPES.get(a));
            or(arch.map_or(&jsv::UNDEFINED, |a| get(a, "homesick")), 1.0)
                * if age <= 16.0 { 2.0 } else { 1.0 }
        }
        "academics" => {
            if age <= 16.0 && num(get(p, "academics")) < 50.0 {
                3.0
            } else {
                0.3
            }
        }
        "social-media" => {
            let base = if nn(path(p, &["personality", "professionalism"]), 10.0) < 8.0 {
                2.5
            } else {
                0.5
            };
            base * (1.0
                + jsv::max(0.0, nn(path(p, &["hidden", "controversy"]), 20.0) - 20.0) / 40.0)
        }
        "family-dispute" => {
            let none = or(path(p, &["stats", "appearances"]), 0.0) == 0.0;
            if none && age >= 16.0 { 2.0 } else { 0.6 }
        }
        _ => {
            if nn(get(p, "fitness"), 100.0) < 60.0 {
                3.0
            } else {
                0.4
            }
        }
    }
}

/// `STORY_EVENTS` by archetype.
static STORY_EVENTS: LazyLock<Value> = LazyLock::new(|| {
    json!({
        "son-of-legend": [
            { "text": "The press compares him to his father after every match. The pressure is visible.", "morale": -6 },
            { "text": "His father visited training and gave him priceless advice.", "potential": 2, "morale": 6 }
        ],
        "refugee": [
            { "text": "His family was finally granted permanent residence. A weight lifts off his shoulders.", "morale": 12, "potential": 1 },
            { "text": "News from his home country has left him distracted.", "morale": -8 }
        ],
        "street-footballer": [
            { "text": "He nutmegged three seniors in training. The academy is buzzing.", "morale": 8, "form": 8 },
            { "text": "He clashed with a coach over tactical discipline.", "morale": -5 }
        ],
        "village-prodigy": [
            { "text": "His whole village travelled to watch him play. He was immense.", "morale": 10, "form": 6 },
            { "text": "He is desperately homesick for village life.", "morale": -8 }
        ],
        "late-developer": [
            { "text": "A growth spurt! The sports scientists are stunned by his new physical data.", "potential": 4 },
            { "text": "He worries he has permanently fallen behind his age group.", "morale": -6 }
        ],
        "sibling-of-pro": [
            { "text": "His professional sibling trained with the academy this week. Everyone raised their level.", "morale": 6, "potential": 1 },
            { "text": "His sibling just signed a huge contract. He feels the gap growing.", "morale": -5, "ambition": 1 }
        ]
    })
});

/// `PRESS_QUESTIONS`.
static PRESS_QUESTIONS: LazyLock<Value> = LazyLock::new(|| {
    json!([
        { "question": "Your youth policy is getting attention. Is the academy your real project here?", "options": [
            { "id": "yes", "label": "Absolutely - we build from within.", "effect": { "prestige": 1, "squadMorale": 0 } },
            { "id": "balanced", "label": "We balance youth with experience.", "effect": { "squadMorale": 2 } },
            { "id": "deflect", "label": "I only care about the next match.", "effect": {} }
        ] },
        { "question": "Rival clubs are circling your best prospects. Are you worried?", "options": [
            { "id": "defiant", "label": "Nobody leaves unless we say so.", "effect": { "attachmentAll": 3, "reputation": 1 } },
            { "id": "realistic", "label": "Football is a market; we are prepared.", "effect": {} },
            { "id": "nervous", "label": "We cannot compete with the big clubs financially.", "effect": { "attachmentAll": -3 } }
        ] },
        { "question": "How do you rate the team's form right now?", "options": [
            { "id": "praise", "label": "The players have been magnificent.", "effect": { "squadMorale": 3 } },
            { "id": "demand", "label": "We must demand more from everyone.", "effect": { "squadMorale": -2, "form": 2 } },
            { "id": "calm", "label": "Form is temporary; the project is long-term.", "effect": { "squadMorale": 1 } }
        ] }
    ])
});

/// Typed versions for the other engine crates.
pub mod native {
    use super::*;

    /// `resolvePrivateLifeAction`: the chosen action's effect.
    pub fn private_life_effect(item: &Value, action_id: &Value) -> Value {
        super::resolve_private_life_action_impl(item.clone(), action_id.clone()).unwrap_or_default()
    }

    /// `maybeGenerateStoryEvent`: `{ item, playerId, effect }` or `null`.
    pub fn story_event(academy: &Value, week: Value, season: Value) -> Value {
        super::maybe_generate_story_event_impl(academy.clone(), week, season).unwrap_or_default()
    }

    /// `resolvePressAction`: the chosen answer's effect.
    pub fn press_effect(item: &Value, action_id: &Value) -> Value {
        effect_of(get(item, "pressOptions"), action_id)
    }

    /// `makeInboxItem`: a fresh id from the clock and the module counter.
    pub fn inbox_item(
        week: Value,
        season: Value,
        kind: Value,
        title: Value,
        body: Value,
        extra: &Value,
    ) -> Value {
        let counter = INBOX_COUNTER.with(|c| {
            let n = c.get();
            c.set(n + 1);
            n
        });
        let id = format!("msg-{}-{counter}", jsv::number_to_string(pinned::now_ms()));
        let mut item = Map::new();
        item.insert("id", json!(id));
        item.insert("week", week);
        item.insert("season", season);
        item.insert("type", kind);
        item.insert("title", title);
        item.insert("body", body);
        item.insert("read", json!(false));
        item.insert("resolved", json!(!truthy(get(extra, "actions"))));
        item.extend(spread(extra));
        Value::from(item)
    }

    /// `maybeGeneratePrivateLifeEvent`: 35% a week, weighted by the player's situation.
    pub fn private_life_event(academy: &Value, week: Value, season: Value) -> Value {
        let list = items(academy);
        if !chance(0.35) || list.is_empty() {
            return Value::Null;
        }
        let Some(player) = pick(list) else {
            return jsv::undefined();
        };
        let events = items(&PRIVATE_LIFE_EVENTS);
        let weighted: Vec<&Value> = events
            .iter()
            .flat_map(|e| {
                let w = (weight(get(e, "id").as_str().unwrap_or_default(), player) * 10.0).ceil();
                std::iter::repeat_n(e, jsv::max(0.0, w) as usize)
            })
            .collect();
        let Some(event) = pick(&weighted) else {
            return Value::Null;
        };
        let id = get(event, "id").as_str().unwrap_or_default();
        let title = format!(
            "{}: {}",
            to_str(get(event, "title")),
            to_str(get(player, "name"))
        );
        let actions: Vec<Value> = items(get(event, "actions"))
            .iter()
            .map(|a| json!({ "id": get(a, "id"), "label": get(a, "label") }))
            .collect();
        let extra = json!({ "playerId": get(player, "id"), "eventId": id, "actions": actions });
        inbox_item(
            week,
            season,
            json!("private-life"),
            json!(title),
            json!(body(id, player)),
            &extra,
        )
    }

    /// `applyStoryEffect`.
    pub fn apply_story(player: &Value, effect: &Value, story_text: &str) -> Value {
        let clamp = |value: f64, min: f64, max: f64| jsv::max(min, jsv::min(max, value));
        let mut out = spread(player);
        let morale = clamp(
            nn(get(player, "morale"), 75.0) + or(get(effect, "morale"), 0.0),
            5.0,
            100.0,
        );
        out.insert("morale", number(morale));
        let form = clamp(
            nn(get(player, "form"), 50.0) + or(get(effect, "form"), 0.0),
            1.0,
            100.0,
        );
        out.insert("form", number(form));
        let potential = num(jsv::nn_v(
            get(player, "dynamicPotential"),
            get(player, "potential"),
        ));
        let dynamic = clamp(
            potential + or(get(effect, "potential"), 0.0),
            num(get(player, "skill")),
            99.0,
        );
        out.insert("dynamicPotential", number(dynamic));
        let personality = get(player, "personality");
        let ambition = get(effect, "ambition");
        let personality = if truthy(ambition) {
            let mut p = spread(personality);
            let value = clamp(
                nn(get(personality, "ambition"), 10.0) + num(ambition),
                1.0,
                20.0,
            );
            p.insert("ambition", number(value));
            Value::from(p)
        } else {
            personality.clone()
        };
        out.insert("personality", personality);
        let mut log: Vec<Value> = items(get(player, "storyLog")).to_vec();
        if !story_text.is_empty() {
            log.push(json!(story_text));
        }
        out.insert("storyLog", Value::from(log));
        Value::from(out)
    }

    /// `dnaReputationLine`.
    fn reputation_line(dna_types: &Value) -> String {
        let labels: Vec<String> = items(dna_types)
            .iter()
            .filter_map(|id| id.as_str().and_then(|i| DNA_TYPES.get(i)))
            .map(|d| get(d, "mediaLine"))
            .filter(|l| truthy(l))
            .map(to_str)
            .collect();
        match labels.as_slice() {
            [] => String::new(),
            [one] => format!(" Reporters now describe the academy as {one}."),
            [head @ .., last] => format!(
                " Reporters now describe the academy as {} and {last}.",
                head.join(", ")
            ),
        }
    }

    /// `goldenGenerationNews`.
    pub fn golden_news(
        classification: &Value,
        season: Value,
        week: Value,
        intake_names: &Value,
        dna_types: &Value,
    ) -> Value {
        let line = reputation_line(dna_types);
        let names = items(intake_names)
            .iter()
            .map(|n| {
                if jsv::is_nullish(n) {
                    String::new()
                } else {
                    to_str(n)
                }
            })
            .collect::<Vec<_>>()
            .join(", ");
        let (title, body) = match classification.as_str() {
            Some("golden") => (
                "🌟 GOLDEN GENERATION!",
                format!(
                    "The football world is talking about your academy intake: {names}. Scouts from every major club are booking flights. Protect these boys.{line} (+6 prestige)"
                ),
            ),
            Some("strong") => (
                "Strong intake year",
                format!(
                    "The head of youth is pleased: {names} look above average.{line} (+2 prestige)"
                ),
            ),
            _ => (
                "Standard intake year",
                format!("A steady group of prospects joined the academy: {names}.{line}"),
            ),
        };
        inbox_item(
            week,
            season,
            json!("media"),
            json!(title),
            json!(body),
            &json!({}),
        )
    }

    /// `generatePressConference`.
    pub fn press_conference(week: Value, season: Value) -> Value {
        let Some(q) = pick(items(&PRESS_QUESTIONS)) else {
            return Value::Null;
        };
        let options = get(q, "options");
        let actions: Vec<Value> = items(options)
            .iter()
            .map(|o| json!({ "id": get(o, "id"), "label": get(o, "label") }))
            .collect();
        let extra = json!({ "actions": actions, "pressOptions": options });
        inbox_item(
            week,
            season,
            json!("press"),
            json!("Press Conference"),
            get(q, "question").clone(),
            &extra,
        )
    }

    /// `effect || {}` of the entry in `list` whose `key` matches.
    pub(crate) fn effect_of(list: &Value, id: &Value) -> Value {
        let found = items(list).iter().find(|e| get(e, "id") == id);
        let effect = found.map_or(&jsv::UNDEFINED, |e| get(e, "effect"));
        if truthy(effect) {
            effect.clone()
        } else {
            json!({})
        }
    }
}

use native::*;

/// Port of `makeInboxItem` (`src/logic/events.js:6`).
pub fn make_inbox_item(
    week: serde_json::Value,
    season: serde_json::Value,
    r#type: serde_json::Value,
    title: serde_json::Value,
    body: serde_json::Value,
    extra: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    make_inbox_item_impl(
        week.into(),
        season.into(),
        r#type.into(),
        title.into(),
        body.into(),
        extra.map(Value::from),
    )
    .map(serde_json::Value::from)
}

fn make_inbox_item_impl(
    week: Value,
    season: Value,
    r#type: Value,
    title: Value,
    body: Value,
    extra: Option<Value>,
) -> Result<Value, String> {
    let extra = extra.unwrap_or_else(|| json!({}));
    Ok(inbox_item(week, season, r#type, title, body, &extra))
}

/// Port of `maybeGeneratePrivateLifeEvent` (`src/logic/events.js:85`).
pub fn maybe_generate_private_life_event(
    academy: serde_json::Value,
    week: serde_json::Value,
    season: serde_json::Value,
) -> Result<serde_json::Value, String> {
    maybe_generate_private_life_event_impl(academy.into(), week.into(), season.into())
        .map(serde_json::Value::from)
}

fn maybe_generate_private_life_event_impl(
    academy: Value,
    week: Value,
    season: Value,
) -> Result<Value, String> {
    Ok(private_life_event(&academy, week, season))
}

/// Port of `resolvePrivateLifeAction` (`src/logic/events.js:101`).
pub fn resolve_private_life_action(
    item: serde_json::Value,
    action_id: serde_json::Value,
) -> Result<serde_json::Value, String> {
    resolve_private_life_action_impl(item.into(), action_id.into()).map(serde_json::Value::from)
}

fn resolve_private_life_action_impl(item: Value, action_id: Value) -> Result<Value, String> {
    let event = items(&PRIVATE_LIFE_EVENTS)
        .iter()
        .find(|e| get(e, "id") == get(&item, "eventId"));
    Ok(event.map_or_else(|| json!({}), |e| effect_of(get(e, "actions"), &action_id)))
}

/// Port of `maybeGenerateStoryEvent` (`src/logic/events.js:139`).
pub fn maybe_generate_story_event(
    academy: serde_json::Value,
    week: serde_json::Value,
    season: serde_json::Value,
) -> Result<serde_json::Value, String> {
    maybe_generate_story_event_impl(academy.into(), week.into(), season.into())
        .map(serde_json::Value::from)
}

fn maybe_generate_story_event_impl(
    academy: Value,
    week: Value,
    season: Value,
) -> Result<Value, String> {
    let events_for = |p: &Value| {
        get(p, "archetype")
            .as_str()
            .and_then(|a| STORY_EVENTS.get(a))
    };
    let candidates: Vec<&Value> = items(&academy)
        .iter()
        .filter(|p| truthy(get(p, "archetype")) && events_for(p).is_some())
        .collect();
    if candidates.is_empty() || !chance(0.25) {
        return Ok(Value::Null);
    }
    let Some(player) = pick(&candidates) else {
        return Ok(Value::Null);
    };
    let Some(event) = events_for(player).and_then(|e| pick(items(e))) else {
        return Ok(Value::Null);
    };
    let archetype = &STORY_ARCHETYPES[get(player, "archetype").as_str().unwrap_or_default()];
    let title = format!(
        "{}: {}",
        to_str(get(archetype, "name")),
        to_str(get(player, "name"))
    );
    let item = inbox_item(
        week,
        season,
        json!("story"),
        json!(title),
        get(event, "text").clone(),
        &json!({}),
    );
    Ok(json!({ "item": item, "playerId": get(player, "id"), "effect": event }))
}

/// Port of `applyStoryEffect` (`src/logic/events.js:151`).
pub fn apply_story_effect(
    player: serde_json::Value,
    effect: Option<serde_json::Value>,
    story_text: Option<String>,
) -> Result<serde_json::Value, String> {
    apply_story_effect_impl(player.into(), effect.map(Value::from), story_text)
        .map(serde_json::Value::from)
}

fn apply_story_effect_impl(
    player: Value,
    effect: Option<Value>,
    story_text: Option<String>,
) -> Result<Value, String> {
    let effect = effect.unwrap_or_else(|| json!({}));
    Ok(apply_story(
        &player,
        &effect,
        &story_text.unwrap_or_default(),
    ))
}

/// Port of `goldenGenerationNews` (`src/logic/events.js:177`).
pub fn golden_generation_news(
    classification: serde_json::Value,
    season: serde_json::Value,
    week: serde_json::Value,
    intake_names: serde_json::Value,
    dna_types: Option<serde_json::Value>,
) -> Result<serde_json::Value, String> {
    golden_generation_news_impl(
        classification.into(),
        season.into(),
        week.into(),
        intake_names.into(),
        dna_types.map(Value::from),
    )
    .map(serde_json::Value::from)
}

fn golden_generation_news_impl(
    classification: Value,
    season: Value,
    week: Value,
    intake_names: Value,
    dna_types: Option<Value>,
) -> Result<Value, String> {
    let dna_types = dna_types.unwrap_or_else(|| json!([]));
    Ok(golden_news(
        &classification,
        season,
        week,
        &intake_names,
        &dna_types,
    ))
}

/// Port of `generatePressConference` (`src/logic/events.js:221`).
pub fn generate_press_conference(
    week: serde_json::Value,
    season: serde_json::Value,
) -> Result<serde_json::Value, String> {
    generate_press_conference_impl(week.into(), season.into()).map(serde_json::Value::from)
}

fn generate_press_conference_impl(week: Value, season: Value) -> Result<Value, String> {
    Ok(press_conference(week, season))
}

/// Port of `resolvePressAction` (`src/logic/events.js:229`).
pub fn resolve_press_action(
    item: serde_json::Value,
    action_id: serde_json::Value,
) -> Result<serde_json::Value, String> {
    resolve_press_action_impl(item.into(), action_id.into()).map(serde_json::Value::from)
}

fn resolve_press_action_impl(item: Value, action_id: Value) -> Result<Value, String> {
    Ok(effect_of(get(&item, "pressOptions"), &action_id))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn inbox_items_count_up_and_resolve_without_actions() {
        let a = inbox_item(
            json!(1),
            json!(1),
            json!("board"),
            json!("t"),
            json!("b"),
            &json!({}),
        );
        let b = inbox_item(
            json!(1),
            json!(1),
            json!("press"),
            json!("t"),
            json!("b"),
            &json!({ "actions": [] }),
        );
        assert_eq!(a["resolved"], json!(true));
        assert_eq!(b["resolved"], json!(false));
        assert_ne!(a["id"], b["id"]);
    }

    #[test]
    fn weights_follow_the_player() {
        let young = json!({ "age": 15, "academics": 40, "fitness": 50 });
        assert_eq!(weight("academics", &young), 3.0);
        assert_eq!(weight("burnout", &young), 3.0);
        assert_eq!(weight("homesick", &young), 2.0);
    }

    #[test]
    fn story_effect_clamps_and_logs() {
        let p = json!({ "morale": 98, "form": 50, "dynamicPotential": 70, "skill": 60, "storyLog": [] });
        let out = apply_story(&p, &json!({ "morale": 12, "potential": 40 }), "x");
        assert_eq!(out["morale"], json!(100));
        assert_eq!(out["dynamicPotential"], json!(99));
        assert_eq!(out["storyLog"], json!(["x"]));
    }

    #[test]
    fn unknown_actions_resolve_to_nothing() {
        assert_eq!(effect_of(&json!([]), &json!("x")), json!({}));
    }
}
