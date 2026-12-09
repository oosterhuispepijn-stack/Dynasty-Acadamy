import React, { useEffect, useMemo, useState } from 'react';
import Crest from './Crest';
import { DNA_TYPES } from '../logic/constants';
import { SCOUT_COUNTRIES } from '../logic/scoutingMissions';
import {
    HOME_COUNTRY,
    SCOUT_COUNTRY_GEO,
    buildLocalMap,
    playersByCountry,
    summarizeTowns,
    townForDistance
} from '../logic/geography';
import type { LocalMap, TalentPlayer, Town } from '../logic/geography';

type Player = TalentPlayer & { id: number | string; name: string };

interface Props {
    club: { name: string; identity?: { region?: string; colors?: { primary: string } }; academy: Player[]; squad: Player[] };
    world: {
        academyRegion?: string;
        youth?: { tables?: Record<string, { teams?: string[] }> };
        recruitmentTargets?: Array<{ player: Player; distanceKm?: number; status?: string; currentClub?: string }>;
        scoutMissions?: Array<{ id: string; country: string; weeksRemaining?: number; budget?: number }>;
    };
    scoutReports: Player[];
    onNavigate: (view: string) => void;
    onPlayerClick: (player: Player) => void;
}

const dnaName = (id: string) => (DNA_TYPES as Record<string, { name: string }>)[id]?.name || id;
const stars = (n: number) => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);

export default function MapScreen(props: Props) {
    const [tab, setTab] = useState<'local' | 'global'>('local');
    const region = props.club.identity?.region || props.world.academyRegion || 'North';
    const rivalTeams = useMemo(() => {
        const teams = Object.values(props.world.youth?.tables || {}).flatMap(t => t.teams || []);
        return [...new Set(teams)];
    }, [props.world.youth]);
    const map = useMemo(() => buildLocalMap(region, props.club.name, rivalTeams), [region, props.club.name, rivalTeams]);

    return (
        <div className="map-screen">
            <div className="map-header">
                <div>
                    <p className="eyebrow">{props.club.name}</p>
                    <h1>Map</h1>
                </div>
                <div className="segmented map-tabs" role="tablist" aria-label="Map scale">
                    <button type="button" role="tab" aria-selected={tab === 'local'} className={tab === 'local' ? 'selected' : ''} onClick={() => setTab('local')}>
                        {region} region
                    </button>
                    <button type="button" role="tab" aria-selected={tab === 'global'} className={tab === 'global' ? 'selected' : ''} onClick={() => setTab('global')}>
                        World
                    </button>
                </div>
            </div>
            {tab === 'local' ? <LocalView {...props} map={map} /> : <GlobalView {...props} map={map} />}
        </div>
    );
}

// ---------------------------------------------------------------- local

const LABEL_FONT = 2.3; // map units, matches .town-label

interface LabelSpot { x: number; y: number; anchor: 'middle' | 'start' | 'end' }

/**
 * Places each town name below, above, right or left of its dot: the first
 * spot that clears every dot, count badge and label placed so far. Towns are
 * placed biggest first, so cities keep the natural spot under their dot.
 */
export function placeTownLabels(towns: LocalMap['towns']): Map<string, LabelSpot> {
    const radius = (t: LocalMap['towns'][number]) => (t.isHome ? 3.6 : t.population === 'city' ? 2.2 : t.population === 'town' ? 1.7 : 1.3);
    type Box = { x0: number; y0: number; x1: number; y1: number };
    const overlaps = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
    const marks: Box[] = towns.map(t => {
        const r = radius(t) + (t.talent >= 4 && !t.isHome ? 1.2 : 0.4);
        const y = t.y - 4;
        return { x0: t.x - r, y0: y - r - 2.2, x1: t.x + r + 2.6, y1: y + r };
    });
    const placed: Box[] = [];
    const out = new Map<string, LabelSpot>();
    const order = [...towns].sort((a, b) => Number(b.isHome) - Number(a.isHome) || radius(b) - radius(a));
    for (const t of order) {
        const r = radius(t);
        const y = t.y - 4;
        const w = t.name.length * LABEL_FONT * 0.56;
        const h = LABEL_FONT;
        const below = t.isHome ? 6.4 : r + 3;
        const candidates: Array<LabelSpot & { box: Box }> = [
            { x: t.x, y: y + below, anchor: 'middle', box: { x0: t.x - w / 2, y0: y + below - h, x1: t.x + w / 2, y1: y + below + 0.4 } },
            { x: t.x, y: y - r - 1.6, anchor: 'middle', box: { x0: t.x - w / 2, y0: y - r - 1.6 - h, x1: t.x + w / 2, y1: y - r - 1.2 } },
            { x: t.x + r + 1.2, y: y + h / 3, anchor: 'start', box: { x0: t.x + r + 1.2, y0: y - h / 2, x1: t.x + r + 1.2 + w, y1: y + h / 2 } },
            { x: t.x - r - 1.2, y: y + h / 3, anchor: 'end', box: { x0: t.x - r - 1.2 - w, y0: y - h / 2, x1: t.x - r - 1.2, y1: y + h / 2 } }
        ];
        const own = towns.indexOf(t);
        const clear = (c: { box: Box }) =>
            !placed.some(p => overlaps(p, c.box)) && !marks.some((m, i) => i !== own && overlaps(m, c.box));
        const pick = candidates.find(clear) ?? candidates[0];
        placed.push(pick.box);
        out.set(t.id, { x: pick.x, y: pick.y, anchor: pick.anchor });
    }
    return out;
}

function LocalView({ club, world, onPlayerClick, onNavigate, map }: Props & { map: LocalMap }) {
    const towns = useMemo(() => summarizeTowns(map, club.academy || [], club.squad || []), [map, club.academy, club.squad]);
    const targetsByTown = useMemo(() => {
        const out = new Map<string, Player[]>();
        (world.recruitmentTargets || [])
            .filter(t => t.status === 'monitoring' || t.status === 'battle')
            .forEach(t => {
                const town = townForDistance(map, t.distanceKm ?? 30, t.player.id);
                out.set(town.id, [...(out.get(town.id) || []), t.player]);
            });
        return out;
    }, [world.recruitmentTargets, map]);
    const labelSpots = useMemo(() => placeTownLabels(map.towns), [map]);
    const [selectedId, setSelectedId] = useState<string>(map.home.id);
    const selected = towns.get(selectedId) || towns.get(map.home.id)!;
    const hotspots = [...towns.values()]
        .filter(t => t.players.length > 0)
        .sort((a, b) => b.players.length - a.players.length || (b.best?.potential ?? 0) - (a.best?.potential ?? 0))
        .slice(0, 5);

    return (
        <div className="map-layout">
            <div className="map-canvas card">
                <svg viewBox="0 0 100 92" className="map-svg local-map" role="group" aria-label={`Map of the ${map.region} region`}>
                    <defs>
                        <pattern id="map-grid" width="5" height="5" patternUnits="userSpaceOnUse">
                            <path d="M5 0H0V5" fill="none" stroke="var(--rule-faint)" strokeWidth="0.15" />
                        </pattern>
                    </defs>
                    <path d={map.outline} transform="translate(0,-4)" className="region-shape" />
                    <path d={map.outline} transform="translate(0,-4)" fill="url(#map-grid)" />
                    {map.towns.filter(t => !t.isHome && t.population !== 'village').map(t => (
                        <line key={`road-${t.id}`} x1={50} y1={46} x2={t.x} y2={t.y - 4} className="map-road" />
                    ))}
                    {map.towns.map(t => {
                        const entry = towns.get(t.id)!;
                        const count = entry.players.length + (targetsByTown.get(t.id)?.length || 0);
                        const r = t.population === 'city' ? 2.2 : t.population === 'town' ? 1.7 : 1.3;
                        const y = t.y - 4;
                        const isSelected = t.id === selectedId;
                        return (
                            <g
                                key={t.id}
                                className={`map-town talent-${t.talent}${isSelected ? ' selected' : ''}`}
                                role="button"
                                tabIndex={0}
                                aria-pressed={isSelected}
                                aria-label={`${t.name}${t.isHome ? ' (home)' : ''}, talent ${t.talent} of 5, ${entry.players.length} of your players`}
                                onClick={() => setSelectedId(t.id)}
                                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedId(t.id); } }}
                            >
                                {t.isHome ? (
                                    <g transform={`translate(${t.x - 3.5}, ${y - 3.5})`}>
                                        <Crest identity={club.identity} clubName={club.name} size={7} />
                                    </g>
                                ) : (
                                    <>
                                        {t.talent >= 4 && <circle cx={t.x} cy={y} r={r + 1.6} className="talent-halo" />}
                                        <circle cx={t.x} cy={y} r={r} className="town-dot" />
                                    </>
                                )}
                                {isSelected && <circle cx={t.x} cy={y} r={t.isHome ? 5 : r + 1.2} className="town-ring" />}
                                <text x={labelSpots.get(t.id)!.x} y={labelSpots.get(t.id)!.y} textAnchor={labelSpots.get(t.id)!.anchor} className="town-label">{t.name}</text>
                                {count > 0 && !t.isHome && (
                                    <g className="town-count">
                                        <circle cx={t.x + r + 0.9} cy={y - r - 0.6} r={1.5} />
                                        <text x={t.x + r + 0.9} y={y - r - 0.6}>{count}</text>
                                    </g>
                                )}
                            </g>
                        );
                    })}
                </svg>
                <p className="map-legend">
                    <span><i className="legend-dot talent-5" /> Hotbed</span>
                    <span><i className="legend-dot talent-3" /> Average</span>
                    <span><i className="legend-dot talent-1" /> Thin</span>
                    <span><i className="legend-count">2</i> Your players and targets</span>
                </p>
            </div>

            <aside className="map-panel card" aria-live="polite">
                <p className="eyebrow">{selected.town.isHome ? 'Home town' : `${selected.town.distanceKm} km from ${map.home.name}`}</p>
                <h2>{selected.town.name}</h2>
                <dl className="map-facts">
                    <div><dt>Talent</dt><dd className={`talent-text-${selected.town.talent}`} aria-label={`${selected.town.talent} of 5`}>{stars(selected.town.talent)}</dd></div>
                    <div><dt>Kids tend to have</dt><dd>{dnaName(selected.town.specialty)}</dd></div>
                    <div><dt>Size</dt><dd>{selected.town.population}</dd></div>
                    <div><dt>Rival academy</dt><dd>{selected.town.isHome ? club.name : selected.town.rivalAcademy || 'None'}</dd></div>
                </dl>

                <h3>Your players from here <span className="count-pill">{selected.players.length}</span></h3>
                {selected.players.length ? (
                    <ul className="map-player-list">
                        {selected.players.slice(0, 8).map(p => (
                            <li key={p.id}>
                                <button type="button" onClick={() => onPlayerClick(p)}>
                                    <strong>{p.name}</strong>
                                    <span>{p.position} · {p.age}</span>
                                    <span className="mono">{p.skill}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                ) : <p className="card-hint">Nobody yet.</p>}

                {(targetsByTown.get(selected.town.id) || []).length > 0 && (
                    <>
                        <h3>Recruitment targets here</h3>
                        <ul className="map-player-list">
                            {(targetsByTown.get(selected.town.id) || []).map(p => (
                                <li key={p.id}>
                                    <button type="button" onClick={() => onNavigate('recruitment')}>
                                        <strong>{p.name}</strong>
                                        <span>{p.position} · {p.age}</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </>
                )}

                <h3>Where your talent comes from</h3>
                {hotspots.length ? (
                    <ol className="hotspot-list">
                        {hotspots.map(h => (
                            <li key={h.town.id}>
                                <button type="button" onClick={() => setSelectedId(h.town.id)}>
                                    <span>{h.town.name}</span>
                                    <span className="mono">{h.players.length}</span>
                                </button>
                            </li>
                        ))}
                    </ol>
                ) : <p className="card-hint">Your first academy intake will put towns on the map.</p>}
            </aside>
        </div>
    );
}

// ---------------------------------------------------------------- global

interface GeoData {
    paths: Array<{ id: string; name: string; d: string }>;
    project: (lon: number, lat: number) => [number, number] | null;
    sphere: string;
}

let geoCache: Promise<GeoData> | null = null;

/** Loads the map libraries and data on first use (kept out of the main bundle). */
function loadGeo(): Promise<GeoData> {
    if (!geoCache) {
        geoCache = Promise.all([import('d3-geo'), import('topojson-client'), import('world-atlas/countries-110m.json')])
            .then(([d3, topo, atlas]) => {
                const topology = ((atlas as { default?: unknown }).default ?? atlas) as any;
                const countries = topo.feature(topology, topology.objects.countries) as unknown as {
                    features: Array<{ id: string; properties: { name: string } }>;
                };
                const projection = d3.geoNaturalEarth1().fitExtent([[8, 8], [952, 492]], { type: 'Sphere' } as any);
                const path = d3.geoPath(projection);
                return {
                    paths: countries.features
                        .filter(f => f.properties.name !== 'Antarctica')
                        .map(f => ({ id: String(f.id), name: f.properties.name, d: path(f as any) || '' })),
                    project: (lon: number, lat: number) => projection([lon, lat]) as [number, number] | null,
                    sphere: path({ type: 'Sphere' } as any) || ''
                };
            })
            .catch(error => {
                geoCache = null;
                throw error;
            });
    }
    return geoCache;
}

function GlobalView({ club, world, scoutReports, onNavigate, onPlayerClick, map }: Props & { map: LocalMap }) {
    const [geo, setGeo] = useState<GeoData | null>(null);
    const [failed, setFailed] = useState(false);
    const [selectedId, setSelectedId] = useState<string>(HOME_COUNTRY.id);
    const [zoom, setZoom] = useState<'world' | 'europe'>('world');

    useEffect(() => {
        let live = true;
        loadGeo().then(g => { if (live) setGeo(g); }).catch(() => { if (live) setFailed(true); });
        return () => { live = false; };
    }, []);

    const squadByCountry = useMemo(() => playersByCountry(map, [...(club.squad || []), ...(club.academy || [])]), [map, club.squad, club.academy]);
    const reportsByCountry = useMemo(() => {
        const out = new Map<string, Player[]>();
        scoutReports.forEach(p => {
            const c = SCOUT_COUNTRIES.find(x => x.name === p.scoutCountry);
            if (c) out.set(c.id, [...(out.get(c.id) || []), p]);
        });
        return out;
    }, [scoutReports]);
    const missions = world.scoutMissions || [];

    const isoToCountry = useMemo(() => new Map(Object.entries(SCOUT_COUNTRY_GEO).map(([id, g]) => [g.iso, id])), []);
    const country = SCOUT_COUNTRIES.find(c => c.id === selectedId) || { id: HOME_COUNTRY.id, name: HOME_COUNTRY.name, region: 'Europe', costMultiplier: 1.2, qualityBias: 0, positionBias: ['ST', 'CM', 'CB'] };
    const players = squadByCountry.get(country.id) || [];
    const reports = reportsByCountry.get(country.id) || [];
    const activeMissions = missions.filter(m => m.country === country.id);

    return (
        <div className="map-layout">
            <div className="map-canvas card">
                {!geo && !failed && <div className="map-loading" role="status">Loading the world map…</div>}
                {failed && <p className="card-hint" role="alert">The world map could not be loaded. Try again after a reload.</p>}
                {geo && (() => {
                    // Europe zoom: frame 12°W-25°E, 34°N-61°N; pins keep their on-screen size.
                    const tl = geo.project(-12, 61) || [0, 0];
                    const br = geo.project(25, 34) || [960, 500];
                    let box = { x: 0, y: 0, w: 960, h: 500 };
                    if (zoom === 'europe') {
                        // Cover both corners, then widen or heighten to the 960:500 frame, centred.
                        const w0 = br[0] - tl[0];
                        const h0 = br[1] - tl[1];
                        const w = Math.max(w0, h0 * 960 / 500);
                        const h = w * 500 / 960;
                        box = { x: tl[0] - (w - w0) / 2, y: tl[1] - (h - h0) / 2, w, h };
                    }
                    const k = box.w / 960;
                    return (
                    <svg viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} className="map-svg world-map" role="group" aria-label="World scouting map" style={{ ['--k' as string]: k } as React.CSSProperties}>
                        <path d={geo.sphere} className="world-sea" />
                        {geo.paths.map(p => {
                            const scoutId = isoToCountry.get(p.id);
                            const home = p.id === HOME_COUNTRY.iso;
                            const cls = home ? 'country home' : scoutId ? 'country scoutable' : 'country';
                            return (
                                <path
                                    key={p.id + p.name}
                                    d={p.d}
                                    className={`${cls}${scoutId === selectedId ? ' selected' : ''}`}
                                    onClick={scoutId ? () => setSelectedId(scoutId) : undefined}
                                >
                                    <title>{p.name}</title>
                                </path>
                            );
                        })}
                        {Object.entries(SCOUT_COUNTRY_GEO).map(([id, g]) => {
                            const xy = geo.project(g.lon, g.lat);
                            if (!xy) return null;
                            const c = SCOUT_COUNTRIES.find(x => x.id === id);
                            const count = (squadByCountry.get(id)?.length || 0);
                            const mission = missions.some(m => m.country === id);
                            const isHome = id === HOME_COUNTRY.id;
                            return (
                                <g
                                    key={id}
                                    className={`world-pin${id === selectedId ? ' selected' : ''}${mission ? ' mission' : ''}${isHome ? ' home' : ''}`}
                                    transform={`translate(${xy[0]}, ${xy[1]}) scale(${k})`}
                                    role="button"
                                    tabIndex={0}
                                    aria-pressed={id === selectedId}
                                    aria-label={`${c?.name || id}: ${count} of your players${mission ? ', scouts on the ground' : ''}`}
                                    onClick={() => setSelectedId(id)}
                                    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedId(id); } }}
                                >
                                    {mission && <circle r="13" className="pin-pulse" />}
                                    {isHome
                                        ? <g transform="translate(-9,-9)"><Crest identity={club.identity} clubName={club.name} size={18} /></g>
                                        : <circle r="6.5" className="pin-dot" />}
                                    {count > 0 && !isHome && <text y="3.2" className="pin-count">{count}</text>}
                                </g>
                            );
                        })}
                    </svg>
                    );
                })()}
                {geo && (
                    <div className="segmented map-zoom" aria-label="Zoom">
                        <button type="button" className={zoom === 'world' ? 'selected' : ''} aria-pressed={zoom === 'world'} onClick={() => setZoom('world')}>World</button>
                        <button type="button" className={zoom === 'europe' ? 'selected' : ''} aria-pressed={zoom === 'europe'} onClick={() => setZoom('europe')}>Europe</button>
                    </div>
                )}
                <p className="map-legend">
                    <span><i className="legend-swatch home" /> Home</span>
                    <span><i className="legend-swatch scoutable" /> Scouting network</span>
                    <span><i className="legend-swatch mission" /> Scouts on the ground</span>
                </p>
            </div>

            <aside className="map-panel card" aria-live="polite">
                <p className="eyebrow">{country.region}{country.id === HOME_COUNTRY.id ? ' · home nation' : ''}</p>
                <h2>{country.name}</h2>
                <dl className="map-facts">
                    <div><dt>Market</dt><dd>{country.costMultiplier > 1.15 ? 'Expensive' : country.costMultiplier < 0.95 ? 'Good value' : 'Fair'} (×{country.costMultiplier})</dd></div>
                    <div><dt>Talent pool</dt><dd>{country.qualityBias >= 2 ? 'Deep' : country.qualityBias === 1 ? 'Good' : 'Standard'}</dd></div>
                    <div><dt>Typical positions</dt><dd>{country.positionBias.join(', ')}</dd></div>
                    <div><dt>Missions</dt><dd>{activeMissions.length ? activeMissions.map(m => `${m.weeksRemaining ?? '?'} wk left`).join(', ') : 'None'}</dd></div>
                </dl>

                <h3>Your players from {country.name} <span className="count-pill">{players.length}</span></h3>
                {players.length ? (
                    <ul className="map-player-list">
                        {players.slice(0, 8).map(p => (
                            <li key={p.id}>
                                <button type="button" onClick={() => onPlayerClick(p)}>
                                    <strong>{p.name}</strong>
                                    <span>{p.position} · {p.age}</span>
                                    <span className="mono">{p.skill}</span>
                                </button>
                            </li>
                        ))}
                        {players.length > 8 && <li className="card-hint">and {players.length - 8} more</li>}
                    </ul>
                ) : <p className="card-hint">Nobody yet.</p>}

                {reports.length > 0 && (
                    <>
                        <h3>Scouted here <span className="count-pill">{reports.length}</span></h3>
                        <ul className="map-player-list">
                            {reports.slice(0, 6).map(p => (
                                <li key={p.id}>
                                    <button type="button" onClick={() => onPlayerClick(p)}>
                                        <strong>{p.name}</strong>
                                        <span>{p.position} · {p.age}</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </>
                )}

                {country.id !== HOME_COUNTRY.id && (
                    <button type="button" className="primary-action map-cta" onClick={() => onNavigate('scouting')}>
                        Plan a scouting mission
                    </button>
                )}
            </aside>
        </div>
    );
}
