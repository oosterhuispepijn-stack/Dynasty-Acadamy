//! The Rust port of `src/logic/lineup.js`: manual lineups (one player id per formation slot),
//! their auto-pick fallback and how they carry over a formation change.

#![forbid(unsafe_code)]

use engine::formation_layouts::native::formation_slots;
use engine::r#match::native::match_engine::get_best_eleven;
use engine::player::native::fit_score;
use jsv::{Value, get, items, json, num, number, same, truthy};

/// The layout of a formation (`getFormationSlots`), 4-3-3 for anything unknown.
fn slots(formation_id: &Value) -> &'static [Value] {
    items(formation_slots(formation_id.as_str().unwrap_or("")))
}

/// Typed versions for the other engine crates and the UI.
pub mod native {
    use super::*;

    /// `lineupSize`.
    pub fn lineup_size(formation_id: &Value) -> usize {
        slots(formation_id).len()
    }

    /// `roleForSlotIndex`: the slot's role, `CM` when there is none.
    pub fn role_for_slot_index(formation_id: &Value, index: &Value) -> Value {
        let i = num(index);
        let slot = (i >= 0.0 && i.fract() == 0.0)
            .then(|| slots(formation_id).get(i as usize))
            .flatten();
        let role = slot.map_or(&jsv::UNDEFINED, |s| get(s, "role"));
        if truthy(role) {
            role.clone()
        } else {
            json!("CM")
        }
    }

    /// `buildAutoLineup`: the engine's best eleven as player ids, `null` for empty slots.
    pub fn build_auto_lineup(squad: &Value, formation_id: &Value) -> Vec<Value> {
        let size = lineup_size(formation_id);
        let mut ids: Vec<Value> = get_best_eleven(squad, formation_id, &Value::Null)
            .iter()
            .map(|e| get(get(e, "player"), "id").clone())
            .collect();
        ids.resize(ids.len().max(size), Value::Null);
        ids.truncate(size);
        ids
    }

    /// The first entry of a stable sort by `better`.
    fn best_by<T>(list: impl IntoIterator<Item = T>, better: impl Fn(&T, &T) -> bool) -> Option<T> {
        let mut best: Option<T> = None;
        for item in list {
            if best.as_ref().is_none_or(|b| better(&item, b)) {
                best = Some(item);
            }
        }
        best
    }

    /// `remapLineupForFormation`: keep compatible players in the new shape, then fill the gaps.
    pub fn remap_lineup_for_formation(
        prev_ids: &Value,
        prev_formation: &Value,
        new_formation: &Value,
        squad: &Value,
    ) -> Vec<Value> {
        let squad = items(squad);
        let previous: Vec<(Value, Value)> = items(prev_ids)
            .iter()
            .enumerate()
            .map(|(i, id)| {
                (
                    id.clone(),
                    role_for_slot_index(prev_formation, &number(i as f64)),
                )
            })
            .filter(|(id, _)| truthy(id) && squad.iter().any(|p| same(get(p, "id"), id)))
            .collect();
        // `squadById.get(id)`: the last squad player with that id.
        let by_id = |id: &Value| squad.iter().rev().find(|p| same(get(p, "id"), id));
        let slots = slots(new_formation);
        let mut result = vec![Value::Null; slots.len()];
        let mut used: Vec<Value> = Vec::new();
        for (index, slot) in slots.iter().enumerate() {
            let role = get(slot, "role");
            let candidates = previous
                .iter()
                .filter(|(id, _)| !used.iter().any(|u| same(u, id)))
                .filter_map(|(id, old_role)| {
                    let player = by_id(id)?;
                    let old_slot = if old_role == role { 1.0 } else { 0.0 };
                    Some((
                        id,
                        fit_score(get(player, "position"), role),
                        old_slot,
                        num(get(player, "skill")),
                    ))
                });
            let best = best_by(candidates, |a, b| {
                a.1 > b.1 || (a.1 == b.1 && (a.2 > b.2 || (a.2 == b.2 && a.3 > b.3)))
            });
            if let Some((id, score, _, _)) = best
                && score > 0.0
            {
                result[index] = id.clone();
                used.push(id.clone());
            }
        }
        for (index, slot) in slots.iter().enumerate() {
            if truthy(&result[index]) {
                continue;
            }
            let role = get(slot, "role");
            let candidates = squad
                .iter()
                .filter(|p| !used.iter().any(|u| same(u, get(p, "id"))))
                .map(|p| (p, fit_score(get(p, "position"), role)));
            let best = best_by(candidates, |(a, sa), (b, sb)| {
                sa > sb || (sa == sb && num(get(a, "skill")) > num(get(b, "skill")))
            });
            if let Some((p, _)) = best {
                result[index] = get(p, "id").clone();
                used.push(get(p, "id").clone());
            }
        }
        result
    }

    /// A copy of a lineup with room up to `index` (JS arrays grow with holes, saved as `null`).
    fn copy_with_room(lineup_ids: &Value, index: usize) -> Vec<Value> {
        let mut next = items(lineup_ids).to_vec();
        if next.len() <= index {
            next.resize(index + 1, Value::Null);
        }
        next
    }

    /// `assignSlot`: put a player in a slot, swapping with its occupant.
    pub fn assign_slot(lineup_ids: &Value, slot_index: usize, player_id: &Value) -> Vec<Value> {
        let original = items(lineup_ids);
        let mut next = copy_with_room(lineup_ids, slot_index);
        let previous = original
            .get(slot_index)
            .filter(|v| !jsv::is_nullish(v))
            .cloned()
            .unwrap_or(Value::Null);
        if let Some(current) = original.iter().position(|v| same(v, player_id)) {
            next[current] = previous;
        }
        next[slot_index] = player_id.clone();
        next
    }

    /// `clearSlot`.
    pub fn clear_slot(lineup_ids: &Value, slot_index: usize) -> Vec<Value> {
        let mut next = copy_with_room(lineup_ids, slot_index);
        next[slot_index] = Value::Null;
        next
    }

    /// `resolveLineupEntries`: `{ player, naturalFit }` per slot (`null` for empty or stale ones),
    /// or the engine's best eleven when there is no manual lineup for this formation.
    pub fn resolve_lineup_entries(
        squad: &Value,
        formation_id: &Value,
        lineup_ids: &Value,
    ) -> Vec<Value> {
        let size = lineup_size(formation_id);
        let manual = lineup_ids
            .as_array()
            .filter(|l| l.len() == size && l.iter().any(|id| !id.is_null()));
        let Some(manual) = manual else {
            return get_best_eleven(squad, formation_id, &Value::Null);
        };
        manual
            .iter()
            .enumerate()
            .map(|(i, id)| {
                if !truthy(id) {
                    return Value::Null;
                }
                let Some(player) = items(squad).iter().find(|p| same(get(p, "id"), id)) else {
                    return Value::Null;
                };
                let role = role_for_slot_index(formation_id, &number(i as f64));
                json!({ "player": player, "naturalFit": same(get(player, "position"), &role) })
            })
            .collect()
    }
}

fn index(v: &Value) -> usize {
    num(v).max(0.0) as usize
}

/// Port of `lineupSize` (`src/logic/lineup.js:5`).
pub fn lineup_size(formation_id: serde_json::Value) -> Result<serde_json::Value, String> {
    lineup_size_impl(formation_id.into()).map(serde_json::Value::from)
}

fn lineup_size_impl(formation_id: Value) -> Result<Value, String> {
    Ok(number(native::lineup_size(&formation_id) as f64))
}

/// Port of `roleForSlotIndex` (`src/logic/lineup.js:9`).
pub fn role_for_slot_index(
    formation_id: serde_json::Value,
    index: serde_json::Value,
) -> Result<serde_json::Value, String> {
    role_for_slot_index_impl(formation_id.into(), index.into()).map(serde_json::Value::from)
}

fn role_for_slot_index_impl(formation_id: Value, index: Value) -> Result<Value, String> {
    Ok(native::role_for_slot_index(&formation_id, &index))
}

/// Port of `buildAutoLineup` (`src/logic/lineup.js:15`).
pub fn build_auto_lineup(
    squad: serde_json::Value,
    formation_id: serde_json::Value,
) -> Result<serde_json::Value, String> {
    build_auto_lineup_impl(squad.into(), formation_id.into()).map(serde_json::Value::from)
}

fn build_auto_lineup_impl(squad: Value, formation_id: Value) -> Result<Value, String> {
    Ok(Value::from(native::build_auto_lineup(
        &squad,
        &formation_id,
    )))
}

/// Port of `remapLineupForFormation` (`src/logic/lineup.js:26`).
pub fn remap_lineup_for_formation(
    prev_lineup_ids: serde_json::Value,
    prev_formation_id: serde_json::Value,
    new_formation_id: serde_json::Value,
    squad: serde_json::Value,
) -> Result<serde_json::Value, String> {
    remap_lineup_for_formation_impl(
        prev_lineup_ids.into(),
        prev_formation_id.into(),
        new_formation_id.into(),
        squad.into(),
    )
    .map(serde_json::Value::from)
}

fn remap_lineup_for_formation_impl(
    prev_lineup_ids: Value,
    prev_formation_id: Value,
    new_formation_id: Value,
    squad: Value,
) -> Result<Value, String> {
    Ok(Value::from(native::remap_lineup_for_formation(
        &prev_lineup_ids,
        &prev_formation_id,
        &new_formation_id,
        &squad,
    )))
}

/// Port of `assignSlot` (`src/logic/lineup.js:70`).
pub fn assign_slot(
    lineup_ids: serde_json::Value,
    slot_index: serde_json::Value,
    player_id: serde_json::Value,
) -> Result<serde_json::Value, String> {
    assign_slot_impl(lineup_ids.into(), slot_index.into(), player_id.into())
        .map(serde_json::Value::from)
}

fn assign_slot_impl(
    lineup_ids: Value,
    slot_index: Value,
    player_id: Value,
) -> Result<Value, String> {
    Ok(Value::from(native::assign_slot(
        &lineup_ids,
        index(&slot_index),
        &player_id,
    )))
}

/// Port of `clearSlot` (`src/logic/lineup.js:81`).
pub fn clear_slot(
    lineup_ids: serde_json::Value,
    slot_index: serde_json::Value,
) -> Result<serde_json::Value, String> {
    clear_slot_impl(lineup_ids.into(), slot_index.into()).map(serde_json::Value::from)
}

fn clear_slot_impl(lineup_ids: Value, slot_index: Value) -> Result<Value, String> {
    Ok(Value::from(native::clear_slot(
        &lineup_ids,
        index(&slot_index),
    )))
}

/// Port of `resolveLineupEntries` (`src/logic/lineup.js:90`).
pub fn resolve_lineup_entries(
    squad: serde_json::Value,
    formation_id: serde_json::Value,
    lineup_ids: serde_json::Value,
) -> Result<serde_json::Value, String> {
    resolve_lineup_entries_impl(squad.into(), formation_id.into(), lineup_ids.into())
        .map(serde_json::Value::from)
}

fn resolve_lineup_entries_impl(
    squad: Value,
    formation_id: Value,
    lineup_ids: Value,
) -> Result<Value, String> {
    Ok(Value::from(native::resolve_lineup_entries(
        &squad,
        &formation_id,
        &lineup_ids,
    )))
}

#[cfg(test)]
mod tests {
    use super::native::*;
    use jsv::json;

    #[test]
    fn assigning_swaps_with_the_occupant() {
        let out = assign_slot(&json!([1, 2, 3]), 0, &json!(3));
        assert_eq!(out, vec![json!(3), json!(2), json!(1)]);
        assert_eq!(clear_slot(&json!([1, 2]), 1), vec![json!(1), json!(null)]);
    }

    #[test]
    fn roles_default_to_cm() {
        assert_eq!(role_for_slot_index(&json!("4-3-3"), &json!(0)), json!("GK"));
        assert_eq!(
            role_for_slot_index(&json!("4-3-3"), &json!(99)),
            json!("CM")
        );
        assert_eq!(lineup_size(&json!("nope")), 11);
    }
}
