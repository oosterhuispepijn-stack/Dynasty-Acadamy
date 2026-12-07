// Where the club is and where its players come from.
//
// Nothing here is stored in the save or touches the game's RNG: the local map
// is generated from the club's home region and name, and each player's origin
// is derived from their id plus data the game already keeps (scouting country,
// academy membership). So old saves get maps and origins straight away and
// every view agrees on them.

import { DNA_TYPES } from './constants';
import { SCOUT_COUNTRIES } from './scoutingMissions';
import { REGION_PREFIXES } from './youth';

// ---------------------------------------------------------------- hashing

function fnv1a(text: string): number {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i += 1) {
        h ^= text.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
}

/** Small seeded PRNG (mulberry32), independent of the game's RNG. */
function seeded(seedText: string): () => number {
    let a = fnv1a(seedText);
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// ---------------------------------------------------------------- local map

export interface Town {
    id: string;
    name: string;
    x: number; // 0-100 map units
    y: number;
    distanceKm: number;
    /** 1-5: how much football talent the town produces. */
    talent: number;
    /** DNA type its kids tend to have. */
    specialty: string;
    population: 'village' | 'town' | 'city';
    isHome: boolean;
    rivalAcademy: string | null;
}

export interface LocalMap {
    region: string;
    outline: string; // SVG path in 0-100 units
    towns: Town[];
    home: Town;
}

const KM_PER_UNIT = 1.6;

function homeTownName(clubName: string): string {
    const words = clubName.replace(/[^A-Za-z' -]/g, ' ').split(/\s+/).filter(Boolean)
        .filter(w => !/^(fc|afc|cf|sc|ac|club|the|royal|united|city|town|athletic|rovers|albion|wanderers|borough|rangers)$/i.test(w));
    return words[0] || clubName.split(/\s+/)[0] || 'Home';
}

function blobOutline(rand: () => number): string {
    const points = 14;
    const coords: Array<[number, number]> = [];
    for (let i = 0; i < points; i += 1) {
        const angle = (i / points) * Math.PI * 2;
        const r = 40 + rand() * 8;
        coords.push([50 + Math.cos(angle) * r, 50 + Math.sin(angle) * r * 0.86]);
    }
    // Smooth closed curve through the points (Catmull-Rom to cubic Bezier).
    const p = (i: number) => coords[(i + points) % points];
    let d = `M${p(0)[0].toFixed(1)},${p(0)[1].toFixed(1)}`;
    for (let i = 0; i < points; i += 1) {
        const [p0, p1, p2, p3] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
        const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
        const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
        d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    return `${d} Z`;
}

/**
 * The club's home region: its home town in the middle and the region's other
 * towns around it, each with a talent rating, a specialty, and the rival
 * academy that plays out of it.
 */
export function buildLocalMap(region: string, clubName: string, rivalTeams: string[] = []): LocalMap {
    const places = (REGION_PREFIXES as Record<string, string[]>)[region] || REGION_PREFIXES.North;
    const rand = seeded(`${region}|${clubName}`);
    const dnaIds = Object.keys(DNA_TYPES);
    const homeName = homeTownName(clubName);
    const others = places.filter(name => name.toLowerCase() !== homeName.toLowerCase());

    const home: Town = {
        id: 'home', name: homeName, x: 50, y: 50, distanceKm: 0,
        talent: 3, specialty: dnaIds[Math.floor(rand() * dnaIds.length)], population: 'town', isHome: true, rivalAcademy: null
    };
    const offset = rand() * Math.PI * 2;
    const towns = others.map((name, i): Town => {
        const angle = offset + (i / others.length) * Math.PI * 2 + (rand() - 0.5) * 0.45;
        const radius = 14 + rand() * 24;
        const x = 50 + Math.cos(angle) * radius;
        const y = 50 + Math.sin(angle) * radius * 0.82;
        const roll = rand();
        const rival = rivalTeams.find(team => team.toLowerCase().startsWith(name.toLowerCase())) || null;
        return {
            id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
            name,
            x, y,
            distanceKm: Math.round(Math.hypot(x - 50, (y - 50) / 0.82) * KM_PER_UNIT),
            talent: roll > 0.88 ? 5 : roll > 0.65 ? 4 : roll > 0.35 ? 3 : roll > 0.12 ? 2 : 1,
            specialty: dnaIds[Math.floor(rand() * dnaIds.length)],
            population: radius < 22 ? 'city' : rand() > 0.5 ? 'town' : 'village',
            isHome: false,
            rivalAcademy: rival ? rival.replace(/ U1[357]$/, '') : null
        };
    });
    return { region, outline: blobOutline(rand), towns: [home, ...towns], home };
}

// ---------------------------------------------------------------- world

export const HOME_COUNTRY = { id: 'england', iso: '826', name: 'England' };

/** ISO 3166-1 numeric codes (world-atlas ids) and a label point for each scouting country. */
export const SCOUT_COUNTRY_GEO: Record<string, { iso: string; lon: number; lat: number }> = {
    brazil: { iso: '076', lon: -51, lat: -10 },
    argentina: { iso: '032', lon: -64, lat: -34 },
    spain: { iso: '724', lon: -3.7, lat: 40.4 },
    france: { iso: '250', lon: 2.3, lat: 46.6 },
    germany: { iso: '276', lon: 10.4, lat: 51.2 },
    netherlands: { iso: '528', lon: 5.3, lat: 52.1 },
    portugal: { iso: '620', lon: -8.2, lat: 39.6 },
    england: { iso: '826', lon: -1.5, lat: 52.6 },
    nigeria: { iso: '566', lon: 8.7, lat: 9.1 },
    ghana: { iso: '288', lon: -1.0, lat: 7.9 },
    japan: { iso: '392', lon: 138.3, lat: 36.2 },
    usa: { iso: '840', lon: -98.6, lat: 39.8 }
};

// ---------------------------------------------------------------- origins

export type Origin =
    | { kind: 'local'; townId: string }
    | { kind: 'abroad'; countryId: string }
    | { kind: 'domestic' };

interface OriginPlayer {
    id?: number | string;
    potential?: number;
    homegrown?: boolean;
    scoutCountry?: string;
    origin?: unknown;
}

/** Where a player comes from. `inAcademy` marks players currently in your academy. */
export function playerOrigin(player: OriginPlayer, map: LocalMap, inAcademy = false): Origin {
    if (player.scoutCountry) {
        const country = SCOUT_COUNTRIES.find(c => c.name === player.scoutCountry);
        if (country && country.id !== HOME_COUNTRY.id) return { kind: 'abroad', countryId: country.id };
        return { kind: 'domestic' };
    }
    if (!inAcademy && !player.homegrown) return { kind: 'domestic' };

    // Homegrown: a town of the region, closer and more talented towns more
    // likely, and the best prospects mostly from the best football towns.
    const u = fnv1a(`${player.id}|${map.region}|origin`) / 4294967296;
    const quality = Math.max(0, Math.min(1, ((player.potential ?? 60) - 50) / 45));
    const weights = map.towns.map(t => (t.isHome ? 2.2 : 1) * t.talent ** (0.6 + quality * 1.6) / (1 + t.distanceKm / 45));
    const total = weights.reduce((a, b) => a + b, 0);
    let acc = 0;
    for (let i = 0; i < map.towns.length; i += 1) {
        acc += weights[i] / total;
        if (u < acc) return { kind: 'local', townId: map.towns[i].id };
    }
    return { kind: 'local', townId: map.home.id };
}

/** A recruitment target's town: the one closest to the reported distance. */
export function townForDistance(map: LocalMap, distanceKm: number, salt: string | number): Town {
    const candidates = [...map.towns].sort((a, b) => Math.abs(a.distanceKm - distanceKm) - Math.abs(b.distanceKm - distanceKm)).slice(0, 2);
    return candidates[fnv1a(`${salt}|${map.region}`) % candidates.length] || map.home;
}

// ---------------------------------------------------------------- summaries

export interface TalentPlayer extends OriginPlayer {
    name?: string;
    age?: number;
    position?: string;
    skill?: number;
}

export interface TownSummary<P> { town: Town; players: P[]; best: P | null }

export function summarizeTowns<P extends TalentPlayer>(map: LocalMap, academy: P[], squad: P[]): Map<string, TownSummary<P>> {
    const out = new Map<string, TownSummary<P>>(map.towns.map(t => [t.id, { town: t, players: [], best: null }]));
    const add = (p: P, inAcademy: boolean) => {
        const origin = playerOrigin(p, map, inAcademy);
        if (origin.kind !== 'local') return;
        const entry = out.get(origin.townId);
        if (!entry) return;
        entry.players.push(p);
        if (!entry.best || (p.potential ?? 0) > (entry.best.potential ?? 0)) entry.best = p;
    };
    academy.forEach(p => add(p, true));
    squad.forEach(p => add(p, false));
    return out;
}

export function playersByCountry<P extends TalentPlayer>(map: LocalMap, players: P[]): Map<string, P[]> {
    const out = new Map<string, P[]>();
    players.forEach(p => {
        const origin = playerOrigin(p, map, false);
        const id = origin.kind === 'abroad' ? origin.countryId : HOME_COUNTRY.id;
        out.set(id, [...(out.get(id) || []), p]);
    });
    return out;
}

// ---------------------------------------------------------------- labels

interface OriginClub { name: string; identity?: { region?: string }; academy?: Array<{ id?: number | string }> }
interface OriginWorld { academyRegion?: string; youth?: { tables?: Record<string, { teams?: string[] }> } }

/** "From Duskmoor (18 km), North region" / "From Brazil" / "From England" for a player profile. */
export function originLabel(player: OriginPlayer | null | undefined, club: OriginClub, world: OriginWorld): string | null {
    if (!player) return null;
    const region = club.identity?.region || world.academyRegion || 'North';
    const rivals = [...new Set(Object.values(world.youth?.tables || {}).flatMap(t => t.teams || []))];
    const map = buildLocalMap(region, club.name, rivals);
    const inAcademy = (club.academy || []).some(p => p.id === player.id);
    const origin = playerOrigin(player, map, inAcademy);
    if (origin.kind === 'abroad') {
        return `From ${SCOUT_COUNTRIES.find(c => c.id === origin.countryId)?.name || 'abroad'}`;
    }
    if (origin.kind === 'local') {
        const town = map.towns.find(t => t.id === origin.townId) || map.home;
        return town.isHome ? `From ${town.name}, your home town` : `From ${town.name} (${town.distanceKm} km), ${region} region`;
    }
    return `From ${HOME_COUNTRY.name}`;
}
