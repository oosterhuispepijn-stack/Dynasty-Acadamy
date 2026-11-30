// One-off copy pass for the unslop audit: real plurals instead of "(s)", plain staff intro,
// staff age only when known, a shorter top-strip meta line.
//   node rust/ui/tools/unslop-copy.mjs
import fs from 'node:fs';
const dir = new URL('../src/', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const edit = (file, pairs) => {
    const path = dir + file;
    let s = fs.readFileSync(path, 'utf8');
    for (const [from, to] of pairs) {
        const next = typeof from === 'string' ? s.split(from).join(to) : s.replace(from, to);
        if (next === s) console.log(`no match in ${file}: ${from}`);
        s = next;
    }
    fs.writeFileSync(path, s);
};
const q = '\\"';
edit('components/business.rs', [
    [/\{to_str\(get\(&offer, \\"seasons\\"\)\)\} season\(s\)/, `{to_str(get(&offer, ${q}seasons${q}))} season{js::sfx(num(get(&offer, ${q}seasons${q})))}`],
    [/\{to_str\(get\(&upgrade, \\"weeksLeft\\"\)\)\} week\(s\) left/, `{to_str(get(&upgrade, ${q}weeksLeft${q}))} week{js::sfx(num(get(&upgrade, ${q}weeksLeft${q})))} left`],
]);
edit('components/club.rs', [
    [/\{to_str\(get\(&academy_upgrade, \\"weeksLeft\\"\)\)\} week\(s\) left/, `{to_str(get(&academy_upgrade, ${q}weeksLeft${q}))} week{js::sfx(num(get(&academy_upgrade, ${q}weeksLeft${q})))} left`],
    [/\{to_str\(get\(&facility_upgrade, \\"weeksLeft\\"\)\)\} week\(s\) remaining/, `{to_str(get(&facility_upgrade, ${q}weeksLeft${q}))} week{js::sfx(num(get(&facility_upgrade, ${q}weeksLeft${q})))} remaining`],
    [' {expiring} senior contract(s) expire this season.', ` {expiring} senior contract{iff(expiring == 1, ${q}${q}, ${q}s${q})} {iff(expiring == 1, ${q}expires${q}, ${q}expire${q})} this season.`],
]);
edit('components/analytics.rs', [
    ['{injured} player(s) currently injured.', `{injured} player{iff(injured == 1, ${q}${q}, ${q}s${q})} currently injured`],
]);
edit('components/inbox.rs', [
    ['format!(" {unresolved} item(s) need a response.")', 'format!(" {unresolved} {} a response.", if unresolved == 1 { "item needs" } else { "items need" })'],
]);
edit('components/matchday.rs', [
    ['"The match is scheduled on {day_name}. Please advance {} more day(s) to play.",\n            ns(days_to)', '"The match is on {day_name}. Advance {} more day{} to play it.",\n            ns(days_to),\n            js::sfx(days_to)'],
]);
edit('components/player_modal.rs', [
    ['"{broken} broken promise(s)"', `"{broken} broken promise{iff(broken == 1, ${q}${q}, ${q}s${q})}"`],
]);
edit('components/recruitment.rs', [
    ['format!("{} · {} slot(s) left", js::money(cost), ns(slots_left))', 'format!("{} · {} slot{} left", js::money(cost), ns(slots_left), js::sfx(slots_left))'],
]);
edit('components/staff.rs', [
    [/"Staff now have role attributes[^"]*"/, '"The people who develop your players. Ratings weigh the attributes that matter most for each role, and fit shows how well they suit your club."'],
    ['"{role_name} - {to_str(get(&s, \\"age\\"))}y - {js::money(num(get(&s, \\"wage\\")))}/w"', '"{role_name}{age_text} · {js::money(num(get(&s, \\"wage\\")))}/w"'],
    ['    let p = get(&s, "personality").clone();', '    let p = get(&s, "personality").clone();\n    let age_text = if get(&s, "age").is_number() { format!(" · {}y", to_str(get(&s, "age"))) } else { String::new() };'],
]);
edit('app.rs', [
    ['"{manager} · {engine::game_modes::native::mode_label(&mode_str)} · {tier_name(get(&world, \\"playerTier\\"))} · Rep {to_str(&rep)}"', '"{engine::game_modes::native::mode_label(&mode_str)} · {tier_name(get(&world, \\"playerTier\\"))} · Rep {to_str(&rep)}"'],
    ['p { class: "strip-club", "{to_str(get(&club, \\"name\\"))}" }', 'p { class: "strip-club", title: "{manager}", "{to_str(get(&club, \\"name\\"))}" }'],
]);
console.log('copy pass done');
