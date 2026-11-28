//! `StaffScreen.jsx`: your staff and the market, with ratings, personality, traits and fit.

use dioxus::prelude::*;
use engine::constants::STAFF_ROLES;
use jsv::{Value, get, items, nn, num, path, to_str, truthy};

use super::common::ns;
use super::{Face, age_of, seed_of};
use crate::data::STAFF_ATTRIBUTES;
use crate::js;
use crate::state::Game;

fn key_attributes(role: &str) -> Vec<String> {
    let list: &[&str] = match role {
        "coach" => &["coaching", "tacticalKnowledge", "motivation"],
        "headOfYouth" => &["youthDevelopment", "judgingPotential", "manManagement"],
        "recruiter" => &["negotiation", "judgingPotential", "manManagement"],
        "youthScout" => &["judgingPotential", "judgingAbility", "tacticalKnowledge"],
        "talentAnalyst" => &["judgingAbility", "judgingPotential", "tacticalKnowledge"],
        "sportsScientist" => &["sportsScience", "discipline", "manManagement"],
        "psychologist" => &["manManagement", "motivation", "discipline"],
        "mentor" => &["manManagement", "motivation", "youthDevelopment"],
        _ => {
            return STAFF_ATTRIBUTES
                .as_object()
                .map(|o| o.keys().take(3).map(|k| k.to_string()).collect())
                .unwrap_or_default();
        }
    };
    list.iter().map(|s| s.to_string()).collect()
}

fn rating_band(rating: f64) -> &'static str {
    if rating >= 85.0 {
        "Elite"
    } else if rating >= 72.0 {
        "Excellent"
    } else if rating >= 60.0 {
        "Good"
    } else if rating >= 48.0 {
        "Average"
    } else {
        "Raw"
    }
}

fn personality_risk(staff: &Value) -> &'static str {
    let p = get(staff, "personality");
    let or = |k: &str, d: f64| jsv::or(get(p, k), d);
    if or("ambition", 0.0) >= 78.0 && or("loyalty", 50.0) < 45.0 {
        "Likely to chase bigger jobs"
    } else if or("professionalism", 50.0) < 45.0 {
        "Needs strong oversight"
    } else if or("adaptability", 50.0) < 40.0 {
        "May resist tactical changes"
    } else {
        "Stable"
    }
}

#[component]
fn TraitList(title: String, traits: Value, positive: bool) -> Element {
    let (bg, color) = if positive {
        ("rgba(16,185,129,0.12)", "var(--success-color)")
    } else {
        ("rgba(239,68,68,0.12)", "var(--danger-color)")
    };
    rsx! {
        div {
            p { style: "margin: 0 0 6px; font-size: 0.68rem; color: var(--text-secondary); text-transform: uppercase; font-weight: 800;", "{title}" }
            div { style: "display: flex; flex-wrap: wrap; gap: 6px;",
                if items(&traits).is_empty() {
                    span { style: "color: var(--text-secondary); font-size: 0.72rem;", "None known" }
                }
                for t in items(&traits).iter() {
                    {
                        let key = to_str(if truthy(get(t, "id")) { get(t, "id") } else { get(t, "name") });
                        rsx! {
                            span { key: "{key}", class: "stat-badge", title: "{to_str(get(t, \"effect\"))}",
                                style: "font-size: 0.65rem; background: {bg}; color: {color};", "{to_str(get(t, \"name\"))}" }
                        }
                    }
                }
            }
        }
    }
}

/// A staff member's rating (`rating ?? calculateStaffRating`).
fn rating_of(s: &Value) -> f64 {
    let r = get(s, "rating");
    if jsv::is_nullish(r) {
        engine::staff::native::rating(s)
    } else {
        num(r)
    }
}

#[component]
fn StaffCard(staff: Value, action: Option<&'static str>, #[props(default)] muted: bool) -> Element {
    let mut g = use_context::<Game>();
    let club = g.club.read().clone();
    let s = engine::staff::native::migrate(&staff);
    let rating = rating_of(&s);
    let (fit_score, verdict) = engine::staff::native::fit_for_club(&s, &club);
    let role = to_str(get(&s, "role"));
    let role_name = [
        get(&s, "roleName").clone(),
        path(&STAFF_ROLES, &[&role, "name"]).clone(),
        get(&s, "role").clone(),
    ]
    .into_iter()
    .find(truthy)
    .map_or_else(|| "undefined".into(), |v| to_str(&v));
    let p = get(&s, "personality").clone();
    let kind = get(&p, "type");
    let kind = if truthy(kind) {
        to_str(kind)
    } else {
        "Professional".into()
    };
    let fit_color = if fit_score >= 70.0 {
        "var(--success-color)"
    } else if fit_score < 45.0 {
        "var(--danger-color)"
    } else {
        "var(--accent-color)"
    };
    let id = get(&s, "id").clone();
    let opacity = if muted { "0.72" } else { "1" };
    rsx! {
        div { class: "card", style: "display: grid; gap: 16px; opacity: {opacity};",
            div { style: "display: flex; justify-content: space-between; gap: 16px; align-items: flex-start;",
                div { style: "display: flex; align-items: center; gap: 12px; min-width: 0;",
                    Face { seed: seed_of(&s), age: age_of(&s), size: 44.0, title: to_str(get(&s, "name")) }
                    div { style: "min-width: 0;",
                        h3 { style: "color: var(--text-color); font-size: 1rem; margin-bottom: 4px;", "{to_str(get(&s, \"name\"))}" }
                        p { style: "margin: 0; color: var(--text-secondary); font-size: 0.78rem;", "{role_name} - {to_str(get(&s, \"age\"))}y - {js::money(num(get(&s, \"wage\")))}/w" }
                    }
                }
                div { style: "text-align: right;",
                    p { class: "stat-value", style: "margin: 0; font-size: 1.6rem;", "{ns(rating)}" }
                    p { style: "margin: 0; color: var(--accent-color); font-size: 0.68rem; font-weight: 900; text-transform: uppercase;", "{rating_band(rating)}" }
                }
            }
            div { style: "display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px;",
                for key in key_attributes(&role) {
                    {
                        let v = path(&s, &["attributes", &key]);
                        let value = if truthy(v) { to_str(v) } else { ns(rating) };
                        rsx! {
                            div { key: "{key}", style: "display: grid; gap: 4px;",
                                div { style: "display: flex; justify-content: space-between; gap: 8px; font-size: 0.72rem;",
                                    span { style: "color: var(--text-secondary);", "{to_str(get(&STAFF_ATTRIBUTES, &key))}" }
                                    strong { "{value}" }
                                }
                                div { class: "progress-bar", style: "height: 5px;", div { class: "progress-fill", style: "width: {value}%;" } }
                            }
                        }
                    }
                }
            }
            div { style: "display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px;",
                for (label, value, color) in [
                    ("Personality", kind.clone(), "inherit"),
                    ("Ambition", ns(nn(get(&p, "ambition"), 50.0)), "inherit"),
                    ("Loyalty", ns(nn(get(&p, "loyalty"), 50.0)), "inherit"),
                    ("Fit", verdict.to_string(), fit_color),
                ] {
                    div {
                        p { style: "margin: 0; color: var(--text-secondary); font-size: 0.62rem; text-transform: uppercase; font-weight: 800;", "{label}" }
                        strong { style: "font-size: 0.78rem; color: {color};", "{value}" }
                    }
                }
            }
            div { style: "display: grid; grid-template-columns: 1fr 1fr; gap: 12px;",
                TraitList { title: "Positive traits", traits: get(&s, "positiveTraits").clone(), positive: true }
                TraitList { title: "Negative traits", traits: get(&s, "negativeTraits").clone(), positive: false }
            }
            div { style: "display: flex; justify-content: space-between; gap: 12px; align-items: center;",
                p { style: "margin: 0; color: var(--text-secondary); font-size: 0.75rem;", "Market read: {personality_risk(&s)}. Fit score {ns(fit_score)}/99." }
                if let Some(label) = action {
                    button { class: "table-action", onclick: move |_| if label == "Hire" { g.hire_staff(&id) } else { g.fire_staff(&id) }, "{label}" }
                }
            }
        }
    }
}

/// `Math.max(0, ...values)` (NaN when any value is NaN).
fn js_max(values: impl Iterator<Item = f64>) -> f64 {
    values.fold(0.0, jsv::max)
}

#[component]
pub fn StaffScreen() -> Element {
    let g = use_context::<Game>();
    let mut role_filter = use_signal(|| "all".to_string());
    let club = g.club.read().clone();
    let legacy: Vec<Value> = get(&club, "staff")
        .as_object()
        .into_iter()
        .flat_map(|o| o.iter())
        .filter(|(_, s)| truthy(s) && truthy(get(s, "name")))
        .map(|(role, s)| {
            let mut m = jsv::spread(s);
            m.insert("role", Value::from(role.to_string()));
            m.insert("id", Value::from(format!("legacy-{role}")));
            engine::staff::native::migrate(&Value::from(m))
        })
        .collect();
    let hired: Vec<Value> = items(get(&club, "staffList"))
        .iter()
        .map(engine::staff::native::migrate)
        .collect();
    let market: Vec<Value> = items(get(&g.world.read(), "staffMarket"))
        .iter()
        .map(engine::staff::native::migrate)
        .collect();
    let filter = role_filter.read().clone();
    let visible: Vec<Value> = market
        .iter()
        .filter(|s| filter == "all" || get(s, "role") == filter.as_str())
        .cloned()
        .collect();
    let everyone: Vec<&Value> = legacy.iter().chain(hired.iter()).collect();
    let best_coach = js_max(
        everyone
            .iter()
            .filter(|s| get(s, "role") == "coach")
            .map(|s| num(get(s, "rating"))),
    );
    let best_eye = js_max(
        everyone
            .iter()
            .filter(|s| {
                matches!(
                    get(s, "role").as_str(),
                    Some("headOfYouth" | "youthScout" | "talentAnalyst")
                )
            })
            .map(|s| num(get(s, "rating"))),
    );
    let wages: f64 = everyone.iter().map(|s| jsv::or(get(s, "wage"), 0.0)).sum();
    rsx! {
        div {
            h2 { style: "margin-bottom: 8px;", "Staff Market" }
            p { style: "color: var(--text-secondary); margin-bottom: 24px;", "Staff now have role attributes, personality, ambition, loyalty, positive traits, and negative traits. Ratings are calculated from the attributes that matter most for their role." }
            div { class: "grid-container", style: "margin-bottom: 32px;",
                div { class: "card", h3 { "Best Coach" } p { class: "stat-value", "{ns(best_coach)}" } p { style: "color: var(--text-secondary); font-size: 0.75rem;", "Improves senior training and match preparation." } }
                div { class: "card", h3 { "Best Youth Eye" } p { class: "stat-value", "{ns(best_eye)}" } p { style: "color: var(--text-secondary); font-size: 0.75rem;", "Affects intake quality, scouting reveals, and potential judgement." } }
                div { class: "card", h3 { "Staff Wages" } p { class: "stat-value", "{js::money(wages)}" } p { style: "color: var(--text-secondary); font-size: 0.75rem;", "Weekly cost before facilities and scouting network expenses." } }
            }
            h3 { style: "margin-bottom: 16px;", "Your Staff" }
            div { style: "display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 16px; margin-bottom: 40px;",
                for s in legacy.iter().cloned() { StaffCard { key: "{to_str(get(&s, \"id\"))}", staff: s, muted: true } }
                for s in hired.iter().cloned() { StaffCard { key: "{to_str(get(&s, \"id\"))}", staff: s, action: "Fire" } }
                if legacy.is_empty() && hired.is_empty() {
                    div { class: "card", p { style: "color: var(--text-secondary); margin: 0;", "No staff hired." } }
                }
            }
            div { style: "display: flex; justify-content: space-between; gap: 16px; align-items: center; margin-bottom: 16px; flex-wrap: wrap;",
                h3 { style: "margin: 0;", "Manager Market " span { style: "font-size: 0.75rem; color: var(--text-secondary); font-weight: 400;", "(refreshes every 6 weeks)" } }
                select { class: "text-input", style: "max-width: 260px;", value: "{filter}", onchange: move |e| role_filter.set(e.value()),
                    option { value: "all", selected: filter == "all", "All roles" }
                    for (id, role) in STAFF_ROLES.as_object().into_iter().flat_map(|o| o.iter()).map(|(k, v)| (k.to_string(), v.clone())) {
                        option { key: "{id}", value: "{id}", selected: filter == id, "{to_str(get(&role, \"name\"))}" }
                    }
                }
            }
            div { style: "display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 16px;",
                for s in visible.iter().cloned() { StaffCard { key: "{to_str(get(&s, \"id\"))}", staff: s, action: "Hire" } }
                if visible.is_empty() {
                    div { class: "card", p { style: "color: var(--text-secondary); margin: 0;", "No candidates match this role filter." } }
                }
            }
        }
    }
}
