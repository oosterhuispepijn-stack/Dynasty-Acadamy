//! The Rust port of `src/logic/lineup.js`.
//!
//! Replace each `unimplemented!` with the port of the source function. Return `Err` where
//! the source throws or raises: the caller gets an error there too. After changing a
//! signature, run `rust-anything refresh` to regenerate the bindings. `rust-anything diff` checks
//! behavior against what the source recorded.

#![forbid(unsafe_code)]

/// Port of `lineupSize` (`src/logic/lineup.js:5`).
pub fn lineup_size(formation_id: serde_json::Value) -> Result<serde_json::Value, String> {
    let _ = &formation_id;
    unimplemented!("port `lineupSize` from src/logic/lineup.js")
}

/// Port of `roleForSlotIndex` (`src/logic/lineup.js:9`).
pub fn role_for_slot_index(
    formation_id: serde_json::Value,
    index: serde_json::Value,
) -> Result<serde_json::Value, String> {
    let _ = (&formation_id, &index);
    unimplemented!("port `roleForSlotIndex` from src/logic/lineup.js")
}

/// Port of `buildAutoLineup` (`src/logic/lineup.js:15`).
pub fn build_auto_lineup(
    squad: serde_json::Value,
    formation_id: serde_json::Value,
) -> Result<serde_json::Value, String> {
    let _ = (&squad, &formation_id);
    unimplemented!("port `buildAutoLineup` from src/logic/lineup.js")
}

/// Port of `remapLineupForFormation` (`src/logic/lineup.js:26`).
pub fn remap_lineup_for_formation(
    prev_lineup_ids: serde_json::Value,
    prev_formation_id: serde_json::Value,
    new_formation_id: serde_json::Value,
    squad: serde_json::Value,
) -> Result<serde_json::Value, String> {
    let _ = (
        &prev_lineup_ids,
        &prev_formation_id,
        &new_formation_id,
        &squad,
    );
    unimplemented!("port `remapLineupForFormation` from src/logic/lineup.js")
}

/// Port of `assignSlot` (`src/logic/lineup.js:72`).
pub fn assign_slot(
    lineup_ids: serde_json::Value,
    slot_index: serde_json::Value,
    player_id: serde_json::Value,
) -> Result<serde_json::Value, String> {
    let _ = (&lineup_ids, &slot_index, &player_id);
    unimplemented!("port `assignSlot` from src/logic/lineup.js")
}

/// Port of `clearSlot` (`src/logic/lineup.js:83`).
pub fn clear_slot(
    lineup_ids: serde_json::Value,
    slot_index: serde_json::Value,
) -> Result<serde_json::Value, String> {
    let _ = (&lineup_ids, &slot_index);
    unimplemented!("port `clearSlot` from src/logic/lineup.js")
}

/// Port of `resolveLineupEntries` (`src/logic/lineup.js:92`).
pub fn resolve_lineup_entries(
    squad: serde_json::Value,
    formation_id: serde_json::Value,
    lineup_ids: serde_json::Value,
) -> Result<serde_json::Value, String> {
    let _ = (&squad, &formation_id, &lineup_ids);
    unimplemented!("port `resolveLineupEntries` from src/logic/lineup.js")
}
