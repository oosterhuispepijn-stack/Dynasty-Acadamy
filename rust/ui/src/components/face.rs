//! `Face.jsx`: a deterministic pixel-art portrait from a seed (FNV-1a, then mulberry32), so a
//! person looks the same in both apps.

use dioxus::prelude::*;

const SKIN: [&str; 8] = [
    "#f7d2ac", "#f0bd87", "#e3a76b", "#cf9057", "#b4753f", "#8a5a33", "#6b4426", "#513220",
];
const HAIR: [&str; 11] = [
    "#1b120d", "#2b2b2b", "#3b2a1d", "#5a3a22", "#7a4a24", "#8a5a2b", "#b07a3c", "#d8b56a",
    "#e7c98a", "#dfe3ea", "#b0453a",
];
const JERSEY: [&str; 11] = [
    "#06b6d4", "#0ea5e9", "#1e293b", "#334155", "#475569", "#0891b2", "#b45309", "#155e75",
    "#7c3aed", "#be123c", "#047857",
];
const BG: [&str; 6] = [
    "#0f1726", "#131d31", "#162238", "#101a2c", "#182a3f", "#14243a",
];
const BAND: [&str; 5] = ["#06b6d4", "#ef4444", "#f8fafc", "#facc15", "#22d3ee"];
const COLS: usize = 16;
const ROWS: usize = 16;

fn hash_seed(seed: &str) -> u32 {
    let mut h: u32 = 2_166_136_261;
    for unit in seed.encode_utf16() {
        h ^= u32::from(unit);
        h = h.wrapping_mul(16_777_619);
    }
    h
}

struct Rng(i32);

impl Rng {
    fn next(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x6d2b_79f5_u32 as i32);
        let a = self.0;
        let mut t = (a ^ ((a as u32) >> 15) as i32).wrapping_mul(1 | a);
        t = t.wrapping_add((t ^ ((t as u32) >> 7) as i32).wrapping_mul(61 | t)) ^ t;
        f64::from((t ^ ((t as u32) >> 14) as i32) as u32) / 4_294_967_296.0
    }
    fn pick<'a>(&mut self, list: &[&'a str]) -> &'a str {
        list[(self.next() * list.len() as f64).floor() as usize]
    }
    fn chance(&mut self, p: f64) -> bool {
        self.next() < p
    }
}

fn shade(hex: &str, amt: i32) -> String {
    let n = i32::from_str_radix(&hex[1..], 16).unwrap_or(0);
    let r = (((n >> 16) & 255) + amt).clamp(0, 255);
    let g = (((n >> 8) & 255) + amt).clamp(0, 255);
    let b = ((n & 255) + amt).clamp(0, 255);
    format!("#{r:02x}{g:02x}{b:02x}")
}

/// (grid, base colour).
fn build_grid(seed: &str, age: Option<f64>) -> (Vec<Vec<String>>, String) {
    let mut rng = Rng(hash_seed(seed) as i32);
    let skin = rng.pick(&SKIN);
    let hair = rng.pick(&HAIR);
    let jersey = rng.pick(&JERSEY);
    let bg_top = rng.pick(&BG);
    let style = (rng.next() * 9.0).floor() as i32;
    let brow_style = (rng.next() * 3.0).floor() as i32;
    let eye_wide = rng.chance(0.4);
    let eye_narrow = rng.chance(0.35);
    let nose_style = (rng.next() * 3.0).floor() as i32;
    let mouth_style = (rng.next() * 3.0).floor() as i32;
    let collar = (rng.next() * 3.0).floor() as i32;
    let has_headband = rng.chance(0.08);
    let has_freckles = rng.chance(0.14);

    let bald = style == 7;
    let skin_shadow = shade(skin, -24);
    let skin_dark = shade(skin, -44);
    let mouth_col = shade(skin, -62);
    let brow = shade(hair, -16);
    let hair_hi = shade(hair, 26);
    let eye_white = "#eef2f8";
    let pupil = "#222a33";
    let jersey_shade = shade(jersey, -28);
    let collar_col = shade(jersey, 34);
    let band = rng.pick(&BAND);
    let facial_roll = rng.next();
    let youth = age.is_some_and(|a| a < 17.0);
    let facial = if youth {
        0
    } else if facial_roll < 0.12 {
        1
    } else if facial_roll < 0.20 {
        2
    } else if facial_roll < 0.30 {
        3
    } else if facial_roll < 0.37 {
        4
    } else {
        0
    };

    let bg_bot = shade(bg_top, -12);
    let mut grid: Vec<Vec<String>> = (0..ROWS)
        .map(|r| {
            vec![
                if r < 8 {
                    bg_top.to_string()
                } else {
                    bg_bot.clone()
                };
                COLS
            ]
        })
        .collect();
    let mut set = |c: i32, r: i32, color: &str| {
        if (0..ROWS as i32).contains(&r) && (0..COLS as i32).contains(&c) {
            grid[r as usize][c as usize] = color.to_string();
        }
    };
    macro_rules! row {
        ($r:expr, $c0:expr, $c1:expr, $color:expr) => {
            for c in $c0..=$c1 {
                set(c, $r, $color);
            }
        };
    }

    row!(14, 1, 14, jersey);
    row!(15, 0, 15, jersey);
    row!(13, 2, 13, jersey);
    set(1, 13, jersey);
    set(14, 13, jersey);
    set(2, 12, jersey);
    set(3, 12, jersey);
    set(12, 12, jersey);
    set(13, 12, jersey);
    for r in 13..=15 {
        set(1, r, &jersey_shade);
        set(14, r, &jersey_shade);
    }
    set(7, 11, &skin_shadow);
    set(8, 11, &skin_shadow);
    set(7, 12, &skin_dark);
    set(8, 12, &skin_dark);
    if collar == 0 {
        row!(12, 6, 9, &collar_col);
    } else if collar == 1 {
        set(6, 12, &collar_col);
        set(9, 12, &collar_col);
        set(7, 13, &jersey_shade);
        set(8, 13, &jersey_shade);
    } else {
        row!(14, 1, 14, &collar_col);
    }

    for (r, c0, c1) in [
        (3, 6, 9),
        (4, 5, 10),
        (5, 4, 11),
        (6, 4, 11),
        (7, 4, 11),
        (8, 4, 11),
        (9, 4, 11),
        (10, 5, 10),
        (11, 6, 9),
    ] {
        row!(r, c0, c1, skin);
    }
    for r in 5..=9 {
        set(11, r, &skin_shadow);
    }
    set(10, 10, &skin_shadow);
    set(9, 11, &skin_shadow);
    set(3, 7, skin);
    set(12, 7, skin);
    set(3, 8, &skin_shadow);
    set(12, 8, &skin_shadow);

    if !bald {
        macro_rules! cap {
            () => {
                row!(2, 6, 9, hair);
                row!(3, 5, 10, hair);
                row!(4, 4, 11, hair);
            };
        }
        match style {
            0 => {
                cap!();
                set(4, 5, hair);
                set(11, 5, hair);
            }
            1 => {
                row!(3, 5, 10, hair);
                row!(4, 4, 11, hair);
            }
            2 => {
                row!(1, 5, 10, hair);
                row!(2, 5, 10, hair);
                cap!();
            }
            3 => {
                cap!();
                set(4, 5, hair);
                set(4, 6, &hair_hi);
                set(4, 5, hair);
                set(4, 6, hair);
                set(5, 5, &hair_hi);
                set(4, 5, hair);
                set(4, 6, hair);
                set(4, 7, hair);
                set(4, 6, &hair_hi);
            }
            4 => {
                set(5, 0, hair);
                set(7, 0, hair);
                set(9, 0, hair);
                set(11, 0, hair);
                row!(1, 5, 10, hair);
                row!(2, 5, 10, hair);
                cap!();
            }
            5 => {
                row!(0, 6, 9, hair);
                row!(1, 4, 11, hair);
                row!(2, 3, 12, hair);
                row!(3, 3, 12, hair);
                row!(4, 3, 12, hair);
                set(3, 5, hair);
                set(12, 5, hair);
                set(3, 6, hair);
                set(12, 6, hair);
            }
            6 => {
                row!(2, 5, 10, hair);
                row!(3, 4, 11, hair);
                row!(4, 3, 12, hair);
                for r in 5..=9 {
                    set(3, r, hair);
                    set(12, r, hair);
                }
            }
            _ => {
                set(7, 0, hair);
                set(8, 0, hair);
                set(7, 1, hair);
                set(8, 1, hair);
                cap!();
                set(4, 5, hair);
                set(11, 5, hair);
                set(4, 6, hair);
                set(11, 6, hair);
            }
        }
        if rng.chance(0.6) {
            set(6, 3, &hair_hi);
            set(9, 2, &hair_hi);
        }
    } else {
        set(3, 6, hair);
        set(12, 6, hair);
        set(3, 7, hair);
        set(12, 7, hair);
        set(4, 5, hair);
        set(11, 5, hair);
    }
    if has_headband && !bald {
        row!(4, 4, 11, band);
    }

    let brow_row = if brow_style == 1 { 5 } else { 6 };
    set(5, brow_row, &brow);
    set(6, brow_row, &brow);
    set(9, brow_row, &brow);
    set(10, brow_row, &brow);
    if brow_style == 2 {
        set(6, brow_row + 1, &brow);
        set(9, brow_row + 1, &brow);
    }

    let lx = if eye_wide { 4 } else { 5 };
    let rx = if eye_wide { 10 } else { 9 };
    let eye_w = if eye_narrow { 1 } else { 2 };
    for i in 0..eye_w {
        set(lx + i, 7, eye_white);
        set(rx - i, 7, eye_white);
    }
    set(if eye_narrow { lx } else { lx + 1 }, 7, pupil);
    set(if eye_narrow { rx } else { rx - 1 }, 7, pupil);

    match nose_style {
        0 => {
            set(8, 8, &skin_shadow);
            set(8, 9, &skin_dark);
        }
        1 => {
            set(7, 8, &skin_shadow);
            set(7, 9, &skin_dark);
        }
        _ => set(8, 9, &skin_dark),
    }

    match mouth_style {
        0 => {
            row!(10, 7, 8, &mouth_col);
        }
        1 => {
            row!(10, 6, 9, &mouth_col);
            set(6, 9, &mouth_col);
            set(9, 9, &mouth_col);
        }
        _ => {
            set(7, 10, &mouth_col);
            set(8, 10, &mouth_col);
            set(7, 11, &shade(skin, -30));
        }
    }
    if has_freckles {
        set(5, 9, &skin_shadow);
        set(10, 9, &skin_shadow);
    }
    match facial {
        1 => {
            row!(10, 5, 10, &skin_shadow);
            row!(11, 6, 9, &skin_shadow);
            set(4, 9, &skin_shadow);
            set(11, 9, &skin_shadow);
        }
        2 => {
            row!(9, 6, 9, hair);
        }
        3 => {
            set(4, 8, hair);
            set(11, 8, hair);
            set(4, 9, hair);
            set(11, 9, hair);
            row!(10, 5, 10, hair);
            row!(11, 6, 9, hair);
            row!(9, 6, 9, hair);
        }
        4 => {
            row!(9, 6, 9, hair);
            set(7, 10, hair);
            set(8, 10, hair);
            set(7, 11, hair);
            set(8, 11, hair);
        }
        _ => {}
    }
    (grid, bg_top.to_string())
}

/// The portrait's SVG body: the base rect, then one rect per non-background pixel.
pub fn face_svg(seed: &str, age: Option<f64>, title: &str) -> String {
    let (grid, base) = build_grid(seed, age);
    let mut out = String::with_capacity(8192);
    if !title.is_empty() {
        out.push_str("<title>");
        out.push_str(&title.replace('&', "&amp;").replace('<', "&lt;"));
        out.push_str("</title>");
    }
    out.push_str(&format!(
        r#"<rect x="0" y="0" width="16" height="16" fill="{base}"></rect>"#
    ));
    for (r, cells) in grid.iter().enumerate() {
        for (c, color) in cells.iter().enumerate() {
            if *color != base {
                out.push_str(&format!(
                    r#"<rect x="{c}" y="{r}" width="1" height="1" fill="{color}"></rect>"#
                ));
            }
        }
    }
    out
}

/// `<Face seed age size title />`.
#[component]
pub fn Face(
    seed: String,
    #[props(default = 40.0)] size: f64,
    #[props(default)] age: Option<f64>,
    #[props(default)] title: String,
    #[props(default)] style: String,
    #[props(default)] class: String,
) -> Element {
    let body = use_memo(use_reactive((&seed, &age, &title), |(seed, age, title)| {
        face_svg(&seed, age, &title)
    }));
    let label = if title.is_empty() {
        "portrait".to_string()
    } else {
        title.clone()
    };
    rsx! {
        svg {
            width: "{size}", height: "{size}", view_box: "0 0 16 16", class: "{class}",
            style: "display: block; flex-shrink: 0; border-radius: 22%; border: 1px solid rgba(255, 255, 255, 0.12); image-rendering: pixelated; {style}",
            shape_rendering: "crispEdges", role: "img", "aria-label": "{label}",
            dangerous_inner_html: "{body}",
        }
    }
}

/// The seed every screen uses: `` `${p.id}-${p.name}` ``.
pub fn seed_of(p: &jsv::Value) -> String {
    format!(
        "{}-{}",
        jsv::to_str(jsv::get(p, "id")),
        jsv::to_str(jsv::get(p, "name"))
    )
}

/// `age` when it is a number (`typeof age === 'number'`).
pub fn age_of(p: &jsv::Value) -> Option<f64> {
    jsv::get(p, "age").as_f64()
}
