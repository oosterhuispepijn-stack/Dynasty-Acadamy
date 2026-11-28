//! `Transfers.jsx` and `Finances.jsx`.

use dioxus::prelude::*;
use engine::constants::TRANSFER_WINDOWS;
use engine::transfers::MAX_SELL_ON_PCT;
use jsv::{Value, get, items, json, nn, num, path, same, to_str, truthy};

use super::common::{display_position, ns};
use super::{Face, age_of, seed_of};
use crate::js::{self, iff};
use crate::state::Game;

const SELECTED: &str = "background: var(--accent-color); color: #0a0e17; font-weight: 800;";

#[component]
pub fn Transfers() -> Element {
    let mut g = use_context::<Game>();
    let mut sell_on = use_signal(|| 0.0_f64);
    let club = g.club.read().clone();
    let world = g.world.read().clone();
    let balance = num(get(&club, "balance"));
    let week = g.week.cloned();
    let message = g.transfer_message.read().clone();
    let window = TRANSFER_WINDOWS
        .iter()
        .find(|(_, from, to)| week >= *from && week <= *to)
        .copied();
    let listed: Vec<Value> = items(get(&club, "transferList")).to_vec();
    let academy = items(get(&club, "academy")).to_vec();
    let loanable: Vec<Value> = academy
        .iter()
        .filter(|p| num(get(p, "age")) >= 17.0 && !truthy(get(p, "loanedTo")))
        .cloned()
        .collect();
    let on_loan: Vec<Value> = academy
        .iter()
        .filter(|p| truthy(get(p, "loanedTo")))
        .cloned()
        .collect();
    let can_sell = items(get(&club, "squad")).len() > 11;
    let clauses = items(get(&world, "sellOnClauses")).to_vec();
    let agent = get(&world, "agentOffer").clone();
    let offers = items(get(&world, "incomingOffers")).to_vec();
    let mut squad = items(get(&club, "squad")).to_vec();
    squad.sort_by(|a, b| {
        (num(get(b, "skill")) - num(get(a, "skill")))
            .partial_cmp(&0.0)
            .unwrap_or(std::cmp::Ordering::Equal)
    });
    let pct = sell_on.cloned();
    let window_open = window.is_some();
    rsx! {
        div {
            div { style: "margin-bottom: 16px;",
                h2 { style: "margin-bottom: 8px;", "Transfers" }
                p { style: "color: var(--text-secondary); margin: 0;",
                    "Budget: {js::money(balance)} • "
                    if let Some((name, from, to)) = window {
                        strong { style: "color: var(--success-color);", "{name} OPEN (weeks {ns(from)}-{ns(to)})" }
                    } else {
                        strong { style: "color: var(--danger-color);", "Window closed" }
                    }
                }
            }
            if !message.is_empty() { p { style: "color: var(--accent-color); font-weight: 700; margin-bottom: 16px;", "{message}" } }
            if truthy(&agent) {
                {
                    let player = get(&agent, "player").clone();
                    let price = num(get(&agent, "askingPrice"));
                    let open = player.clone();
                    rsx! {
                        div { class: "card", style: "margin-bottom: 24px; border-color: var(--accent-color);",
                            h3 { "Agent Proposal" }
                            p { style: "color: var(--text-secondary);", "{to_str(get(&agent, \"message\"))}" }
                            p { style: "font-weight: 700; cursor: pointer;", onclick: move |_| g.selected_player.set(open.clone()),
                                "{to_str(get(&player, \"name\"))} — {display_position(&player)}, {to_str(get(&player, \"age\"))}, {to_str(get(&player, \"skill\"))} OVR → {to_str(get(&player, \"potential\"))} POT — asking {js::money(price)}"
                            }
                            div { style: "display: flex; gap: 12px;",
                                button { class: "table-action", disabled: !window_open || balance < price, onclick: move |_| g.respond_to_agent_offer(true), "Sign him" }
                                button { class: "table-action", onclick: move |_| g.respond_to_agent_offer(false), "Not interested" }
                            }
                        }
                    }
                }
            }
            if !offers.is_empty() {
                div { class: "card", style: "margin-bottom: 24px;",
                    h3 { "Incoming Offers" }
                    for offer in offers.iter().cloned() {
                        {
                            let sell = get(&offer, "sellOn");
                            let sell = if truthy(sell) { format!(" (+{}% sell-on)", to_str(sell)) } else { String::new() };
                            let (id1, id2) = (get(&offer, "id").clone(), get(&offer, "id").clone());
                            rsx! {
                                div { key: "{to_str(get(&offer, \"id\"))}", class: "control-row",
                                    span {
                                        strong { "{to_str(get(&offer, \"from\"))}" }
                                        " offer {js::money(num(get(&offer, \"amount\")))} for "
                                        strong { "{to_str(get(&offer, \"playerName\"))}" }
                                        "{sell} "
                                        small { style: "color: var(--text-secondary);", "expires wk {to_str(get(&offer, \"expiresWeek\"))}" }
                                    }
                                    span { style: "display: flex; gap: 8px;",
                                        button { class: "table-action", onclick: move |_| g.respond_to_offer(&id1, true), "Accept" }
                                        button { class: "table-action", onclick: move |_| g.respond_to_offer(&id2, false), "Reject" }
                                    }
                                }
                            }
                        }
                    }
                }
            }
            div { style: "display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 10px; margin-bottom: 12px;",
                h3 { style: "margin: 0;", "Your Squad — Transfer List & Direct Sale" }
                div { style: "display: flex; align-items: center; gap: 8px;", onclick: move |e| e.stop_propagation(),
                    span { style: "font-size: 0.75rem; color: var(--text-secondary);", "Sell-on clause on direct sales:" }
                    for option in [0.0, 10.0, 20.0, MAX_SELL_ON_PCT] {
                        button { key: "{option}", class: "table-action", style: if pct == option { SELECTED } else { "" }, onclick: move |_| sell_on.set(option), "{ns(option)}%" }
                    }
                }
            }
            p { style: "color: var(--text-secondary); font-size: 0.75rem; margin: 0 0 12px;",
                "\"Sell\" finds a buyer immediately at a small discount to market value. A higher sell-on % lowers the up-front fee but pays you that share of any future resale. Transfer-listing instead waits for AI bids. Minimum squad size is 11."
            }
            table { style: "margin-bottom: 32px;",
                thead { tr { th { "Player" } th { "Pos" } th { "Rating" } th { "Market Value" } th { "Status" } th { "List" } th { "Direct sale" } } }
                tbody {
                    for p in squad.iter().cloned() {
                        {
                            let valuation = engine::transfers::native::sale_valuation(&p, pct, &world);
                            let id = get(&p, "id").clone();
                            let is_listed = listed.iter().any(|x| same(x, &id));
                            let title = if !window_open { "Transfer window closed".to_string() } else if !can_sell { "Minimum squad of 11".into() } else { format!("Sell to {}", to_str(get(&valuation, "buyer"))) };
                            let (id1, id2, open) = (id.clone(), id.clone(), p.clone());
                            rsx! {
                                tr { key: "{to_str(&id)}", style: "cursor: pointer;", onclick: move |_| g.selected_player.set(open.clone()),
                                    td { div { style: "display: flex; align-items: center; gap: 10px;", Face { seed: seed_of(&p), age: age_of(&p), size: 28.0, title: to_str(get(&p, "name")) } strong { "{to_str(get(&p, \"name\"))}" } } }
                                    td { span { class: "stat-badge", "{display_position(&p)}" } }
                                    td { "{to_str(get(&p, \"skill\"))}" }
                                    td { "{js::money(engine::player::native::market_value(&p))}" }
                                    td {
                                        if is_listed { span { style: "color: var(--accent-color); font-weight: 700; font-size: 0.75rem;", "LISTED" } } else { span { style: "font-size: 0.75rem; color: var(--text-secondary);", "—" } }
                                    }
                                    td { onclick: move |e| e.stop_propagation(),
                                        button { class: "table-action", onclick: move |_| g.toggle_transfer_list(&id1), if is_listed { "Unlist" } else { "List" } }
                                    }
                                    td { onclick: move |e| e.stop_propagation(),
                                        button { class: "table-action", disabled: !window_open || !can_sell, title: "{title}", onclick: move |_| g.sell_player(&id2, pct), "Sell {js::money(num(get(&valuation, \"fee\")))}" }
                                    }
                                }
                            }
                        }
                    }
                }
            }
            if !clauses.is_empty() {
                div { class: "card", style: "margin-bottom: 32px;",
                    h3 { style: "margin-bottom: 8px;", "Outstanding Sell-on Clauses" }
                    p { style: "color: var(--text-secondary); font-size: 0.75rem; margin: 0 0 10px;", "If a buying club resells one of these players, you receive your percentage. Resolved at season end." }
                    for c in clauses.iter() {
                        div { key: "{to_str(get(c, \"id\"))}", class: "control-row",
                            span { strong { "{to_str(get(c, \"playerName\"))}" } " → {to_str(get(c, \"buyer\"))} " small { style: "color: var(--text-secondary);", "(sold S{to_str(get(c, \"season\"))} for {js::money(num(get(c, \"originalFee\")))})" } }
                            strong { style: "color: var(--accent-color);", "{to_str(get(c, \"sellOnPct\"))}% sell-on" }
                        }
                    }
                }
            }
            h3 { style: "margin-bottom: 12px;", "Loans (17+ academy players)" }
            div { class: "card",
                for p in on_loan.iter().cloned() {
                    {
                        let open = p.clone();
                        rsx! {
                            div { key: "{to_str(get(&p, \"id\"))}", class: "control-row",
                                span { style: "cursor: pointer; display: flex; align-items: center; gap: 10px;", onclick: move |_| g.selected_player.set(open.clone()),
                                    Face { seed: seed_of(&p), age: age_of(&p), size: 26.0, title: to_str(get(&p, "name")) }
                                    span { "{to_str(get(&p, \"name\"))} — on loan at " strong { "{to_str(get(&p, \"loanedTo\"))}" } " (returns at season end, +40% development)" }
                                }
                                span { style: "font-size: 0.75rem; color: var(--success-color); font-weight: 700;", "DEVELOPING" }
                            }
                        }
                    }
                }
                for p in loanable.iter().cloned() {
                    {
                        let (open, id) = (p.clone(), get(&p, "id").clone());
                        rsx! {
                            div { key: "{to_str(get(&p, \"id\"))}", class: "control-row",
                                span { style: "cursor: pointer; display: flex; align-items: center; gap: 10px;", onclick: move |_| g.selected_player.set(open.clone()),
                                    Face { seed: seed_of(&p), age: age_of(&p), size: 26.0, title: to_str(get(&p, "name")) }
                                    span { "{to_str(get(&p, \"name\"))} — {display_position(&p)}, {to_str(get(&p, \"age\"))}, {to_str(get(&p, \"skill\"))} OVR" }
                                }
                                button { class: "table-action", onclick: move |_| g.loan_out_player(&id), "Loan Out" }
                            }
                        }
                    }
                }
                if loanable.is_empty() && on_loan.is_empty() {
                    p { style: "color: var(--text-secondary); margin: 0;", "No academy players old enough for loans (17+)." }
                }
            }
        }
    }
}

#[component]
fn Row(label: String, value: Value, #[props(default)] negative: bool) -> Element {
    let color = iff(negative, "var(--danger-color)", "var(--success-color)");
    let sign = iff(negative, "-", "+");
    rsx! {
        div { style: "display: flex; justify-content: space-between; margin-bottom: 12px;",
            span { style: "color: var(--text-secondary);", "{label}" }
            span { style: "font-weight: 700; color: {color};", "{sign}{js::money(num(&value))}" }
        }
    }
}

#[component]
fn FinanceChart(income: Value, expenses: Value) -> Element {
    if !truthy(&income) || !truthy(&expenses) {
        return rsx! {};
    }
    let sum = |v: &Value, keys: &[&str]| keys.iter().map(|k| jsv::or(get(v, k), 0.0)).sum::<f64>();
    let total_income = sum(
        &income,
        &["tickets", "merchandise", "broadcast", "sponsorship"],
    );
    let total_expenses = sum(
        &expenses,
        &[
            "squadWages",
            "academyWages",
            "staffWages",
            "maintenance",
            "academyCosts",
            "scoutingCosts",
            "debtInterest",
        ],
    );
    let max = jsv::max(jsv::max(total_income, total_expenses), 1.0);
    let inc = jsv::max(10.0, total_income / max * 100.0);
    let exp = jsv::max(10.0, total_expenses / max * 100.0);
    rsx! {
        div { class: "card", style: "margin-bottom: 24px;",
            h3 { style: "margin-bottom: 16px;", "Weekly Cashflow Breakdown" }
            div { style: "display: flex; align-items: flex-end; justify-content: space-around; height: 120px; padding: 12px;",
                div { style: "display: flex; flex-direction: column; align-items: center; height: 100%; justify-content: flex-end; width: 100px;",
                    span { style: "font-size: 0.78rem; font-weight: 800; color: var(--success-color); margin-bottom: 4px;", "+{js::money(total_income)}" }
                    div { style: "width: 100%; height: {ns(inc)}%; background: var(--success-color); border-radius: 6px 6px 0 0;" }
                    span { style: "font-size: 0.7rem; color: var(--text-secondary); margin-top: 6px; font-weight: 700;", "INCOME" }
                }
                div { style: "display: flex; flex-direction: column; align-items: center; height: 100%; justify-content: flex-end; width: 100px;",
                    span { style: "font-size: 0.78rem; font-weight: 800; color: var(--danger-color); margin-bottom: 4px;", "-{js::money(total_expenses)}" }
                    div { style: "width: 100%; height: {ns(exp)}%; background: var(--danger-color); border-radius: 6px 6px 0 0;" }
                    span { style: "font-size: 0.7rem; color: var(--text-secondary); margin-top: 6px; font-weight: 700;", "EXPENSES" }
                }
            }
        }
    }
}

#[component]
pub fn Finances() -> Element {
    let mut g = use_context::<Game>();
    let club = g.club.read().clone();
    let world = g.world.read().clone();
    let report = path(&world, &["weeklyReport", "finance"]).clone();
    let finances = if truthy(&report) {
        report
    } else {
        let config = engine::difficulty::native::config(&world);
        engine::economy::native::weekly_finances(
            &club,
            &world,
            &json!({ "incomeMultiplier": jsv::number(engine::difficulty::native::factor(config, "income")) }),
        )
    };
    let capacity = num(path(&club, &["stadium", "capacity"]));
    let cost = engine::economy::native::expansion_cost(capacity);
    let seats = engine::economy::native::expansion_seats(capacity);
    let income = get(&finances, "income").clone();
    let expenses = get(&finances, "expenses").clone();
    let debt = jsv::or(get(&club, "debt"), 0.0);
    let net = nn(get(&finances, "net"), 0.0);
    let deal = get(&club, "sponsorDeal").clone();
    let upgrade = get(&world, "stadiumUpgrade").clone();
    let balance = num(get(&club, "balance"));
    let i = |k: &str| get(&income, k).clone();
    let e = |k: &str| get(&expenses, k).clone();
    rsx! {
        div {
            h2 { style: "margin-bottom: 24px;", "Finances" }
            div { class: "grid-container", style: "margin-bottom: 32px;",
                div { class: "card", h3 { "Balance" } p { class: "stat-value", style: "color: var(--success-color);", "{js::money(balance)}" } }
                div { class: "card",
                    h3 { "Debt" }
                    p { class: "stat-value", style: "color: {iff(debt > 0.0, \"var(--danger-color)\", \"var(--text-color)\")};", "{js::money(debt)}" }
                    p { style: "font-size: 0.75rem; color: var(--text-secondary);", "0.5% weekly interest" }
                }
                div { class: "card", h3 { "Weekly Net" } p { class: "stat-value", style: "color: {iff(net >= 0.0, \"var(--success-color)\", \"var(--danger-color)\")};", "{js::money(net)}" } }
                div { class: "card",
                    h3 { "Board Confidence" }
                    p { class: "stat-value", "{to_str(jsv::nn_v(get(&world, \"boardConfidence\"), &json!(60)))}" }
                    p { style: "font-size: 0.75rem; color: var(--text-secondary);", "Results, finances, and progress" }
                }
            }
            FinanceChart { income: income.clone(), expenses: expenses.clone() }
            div { style: "display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 24px;",
                div { class: "card",
                    h3 { style: "margin-bottom: 20px;", "Weekly Income" }
                    if truthy(&income) {
                        Row { label: "Ticket sales", value: i("tickets") }
                        Row { label: "Merchandise", value: i("merchandise") }
                        Row { label: "Broadcast / TV rights", value: i("broadcast") }
                        Row { label: "Sponsorship", value: i("sponsorship") }
                    } else {
                        p { style: "color: var(--text-secondary);", "Advance a week to generate a report." }
                    }
                }
                div { class: "card",
                    h3 { style: "margin-bottom: 20px;", "Weekly Expenses" }
                    if truthy(&expenses) {
                        Row { label: "Player wages", value: e("squadWages"), negative: true }
                        Row { label: "Academy wages", value: e("academyWages"), negative: true }
                        Row { label: "Staff wages", value: e("staffWages"), negative: true }
                        Row { label: "Stadium & facility maintenance", value: e("maintenance"), negative: true }
                        Row { label: "Academy running costs", value: e("academyCosts"), negative: true }
                        Row { label: "Scouting network", value: e("scoutingCosts"), negative: true }
                        if num(&e("debtInterest")) > 0.0 { Row { label: "Debt interest", value: e("debtInterest"), negative: true } }
                    } else {
                        p { style: "color: var(--text-secondary);", "Advance a week to generate a report." }
                    }
                }
                div { class: "card",
                    h3 { "Sponsorship" }
                    if truthy(&deal) {
                        p { style: "color: var(--text-secondary); line-height: 1.6;",
                            "Current deal: " strong { style: "color: var(--text-color);", "{to_str(get(&deal, \"name\"))}" }
                            " — {js::money(num(get(&deal, \"weekly\")))}/week until season {to_str(get(&deal, \"expiresSeason\"))}."
                        }
                    } else {
                        p { style: "color: var(--text-secondary); margin-bottom: 16px;", "No main sponsor. Offers on the table:" }
                        for offer in items(get(&world, "sponsorOffers")).iter().cloned() {
                            {
                                let id = get(&offer, "id").clone();
                                rsx! {
                                    div { key: "{to_str(&id)}", class: "control-row",
                                        span { "{to_str(get(&offer, \"name\"))} — {js::money(num(get(&offer, \"weekly\")))}/w for {to_str(get(&offer, \"seasons\"))} season(s)" br {} small { style: "color: var(--text-secondary);", "{to_str(get(&offer, \"description\"))}" } }
                                        button { class: "table-action", onclick: move |_| g.accept_sponsor(&id), "Sign" }
                                    }
                                }
                            }
                        }
                    }
                }
                div { class: "card",
                    h3 { "Stadium Expansion" }
                    p { style: "color: var(--text-secondary); line-height: 1.6;",
                        "{to_str(path(&club, &[\"stadium\", \"name\"]))}: " strong { style: "color: var(--text-color);", "{js::loc(capacity)}" } " seats."
                    }
                    if truthy(&upgrade) {
                        p { style: "color: var(--accent-color); font-weight: 700;", "+{js::loc(num(get(&upgrade, \"seats\")))} seats — {to_str(get(&upgrade, \"weeksLeft\"))} week(s) left" }
                    } else {
                        button { class: "table-action", disabled: balance < cost, onclick: move |_| g.expand_stadium(), "Add {js::loc(seats)} seats — {js::money(cost)} (8 weeks)" }
                    }
                }
            }
        }
    }
}
