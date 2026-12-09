import React, { useEffect, useRef, useState } from 'react';
import Crest from './Crest';
import ManagerBuilder from './ManagerAttributes';
import { clubThemeVars } from '../logic/clubTheme';
import { COACHING_STYLES, LICENCES, PLAYING_PAST } from '../logic/manager';
import { DIFFICULTIES, DNA_TYPES, FORMATIONS, LEAGUE_TIERS, PLAYING_STYLES, YOUTH_REGIONS, money } from '../logic/constants';
import { GAME_MODES, hasDynastyScope } from '../logic/gameModes';
import {
    BUILT_IN_PRESETS,
    CLUB_COLOR_SWATCHES,
    CREST_EMBLEMS,
    CREST_SHAPES,
    MANAGER_AGE_RANGE,
    MAX_CUSTOM_PRESETS,
    NATIONALITIES,
    START_LEAGUES,
    BUDGET_CHOICES,
    startingBudgetFor,
    leagueName,
    defaultSetupForm,
    defaultShortName,
    makeCustomPreset,
    normalizeSetupForm,
    randomizeSetup,
    readCustomPresets,
    writeCustomPresets
} from '../logic/clubCreation';
import type { ClubIdentity, SetupForm, SetupPreset } from '../logic/clubCreation';

const STEPS = [
    { id: 'start', label: 'Start' },
    { id: 'club', label: 'Club' },
    { id: 'manager', label: 'Manager' },
    { id: 'rules', label: 'Rules' },
    { id: 'review', label: 'Review' }
] as const;

const MODE_OPTIONS = [
    { id: GAME_MODES.DYNASTY, name: 'Dynasty', text: 'Everything, long-term legacy' },
    { id: GAME_MODES.MANAGER, name: 'Manager', text: 'First team, academy, recruitment, contracts' },
    { id: GAME_MODES.COACH, name: 'Coach', text: 'Coaching and match preparation only' },
    { id: GAME_MODES.FOUNDER, name: 'Founder', text: 'League Two hardcore start, no money' }
];


interface Props {
    form: SetupForm;
    onChange: (form: SetupForm) => void;
    onCreate: () => void;
    onBack: () => void;
}

export default function NewSaveWizard({ form, onChange, onCreate, onBack }: Props) {
    const [step, setStep] = useState(0);
    const [customPresets, setCustomPresets] = useState<SetupPreset[]>(() => readCustomPresets());
    const [presetName, setPresetName] = useState('');
    const [presetMessage, setPresetMessage] = useState('');
    const [activePresetId, setActivePresetId] = useState<string | null>(null);
    const [leagueFilter, setLeagueFilter] = useState<number | 'all'>('all');
    const byLeague = (p: SetupPreset) => leagueFilter === 'all' || p.form.startTier === leagueFilter;
    const headingRef = useRef<HTMLHeadingElement>(null);
    const firstRender = useRef(true);

    useEffect(() => {
        if (firstRender.current) { firstRender.current = false; return; }
        headingRef.current?.focus();
    }, [step]);

    const founder = form.gameMode === GAME_MODES.FOUNDER;
    const set = (patch: Partial<SetupForm>) => onChange({ ...form, ...patch });
    const setIdentity = (patch: Partial<ClubIdentity>) => onChange({ ...form, identity: { ...form.identity, ...patch } });
    const setManager = (patch: Partial<SetupForm['manager']>) => onChange({ ...form, manager: { ...form.manager, ...patch } });

    const applyPreset = (preset: SetupPreset) => {
        onChange(normalizeSetupForm(preset.form));
        setActivePresetId(preset.id);
        setStep(1);
    };

    const changeClubName = (clubName: string) => {
        const autoShort = form.identity.shortName === defaultShortName(form.clubName);
        onChange({
            ...form,
            clubName,
            identity: autoShort && clubName.trim() ? { ...form.identity, shortName: defaultShortName(clubName) } : form.identity
        });
    };

    const changeMode = (gameMode: string) => {
        const toFounder = gameMode === GAME_MODES.FOUNDER;
        set({
            gameMode,
            startingBudget: toFounder ? 0 : (form.startingBudget || 1_000_000),
            academyFocus: toFounder ? 45 : form.academyFocus,
            startTier: toFounder ? 4 : form.startTier
        });
    };

    const savePreset = () => {
        if (customPresets.length >= MAX_CUSTOM_PRESETS) {
            setPresetMessage(`You can keep up to ${MAX_CUSTOM_PRESETS} presets. Delete one first.`);
            return;
        }
        const preset = makeCustomPreset(presetName || form.clubName, form);
        const next = [preset, ...customPresets];
        if (writeCustomPresets(next)) {
            setCustomPresets(next);
            setPresetName('');
            setPresetMessage(`Saved preset “${preset.name}”.`);
        } else {
            setPresetMessage('This browser blocked storage, so the preset could not be saved.');
        }
    };

    const deletePreset = (id: string) => {
        const next = customPresets.filter(p => p.id !== id);
        writeCustomPresets(next);
        setCustomPresets(next);
        if (activePresetId === id) setActivePresetId(null);
    };

    const budgetTier = founder ? 4 : (form.startTier || 2);
    const effectiveBudget = founder ? 0 : startingBudgetFor(budgetTier, form.startingBudget);
    const isLast = step === STEPS.length - 1;

    return (
        <div className="home-panel wizard-panel" style={step > 0 ? (clubThemeVars(form.identity) as React.CSSProperties) : undefined}>
            <div className="home-panel-header">
                <h2 ref={headingRef} tabIndex={-1}>New Save Setup <span className="wizard-step-current">{STEPS[step].label}</span></h2>
                <button className="text-button" onClick={onBack}>Cancel</button>
            </div>

            <ol className="wizard-steps" aria-label="Setup steps">
                {STEPS.map((s, i) => (
                    <li key={s.id}>
                        <button
                            type="button"
                            className={`wizard-step${i === step ? ' active' : ''}${i < step ? ' done' : ''}`}
                            aria-current={i === step ? 'step' : undefined}
                            onClick={() => setStep(i)}
                        >
                            <span className="wizard-step-num">{i + 1}</span>
                            <span className="wizard-step-label">{s.label}</span>
                        </button>
                    </li>
                ))}
            </ol>

            <div className="wizard-body">
                {step > 0 && (
                    <aside className="wizard-preview" aria-label="Club preview">
                        <Crest identity={form.identity} clubName={form.clubName} size={96} />
                        <strong className="wizard-preview-name">{form.clubName || 'Your club'}</strong>
                        <span>{form.identity.nickname} · Est. {form.identity.foundedYear}</span>
                        <span>{form.stadiumName}</span>
                        <span className="wizard-preview-manager">
                            {form.managerName}, {form.manager.age} · {form.manager.nationality}
                            <small>{LICENCES[form.manager.licence]?.name}</small>
                        </span>
                        <span className="wizard-kit" aria-hidden="true">
                            <i style={{ background: form.identity.colors.primary }} />
                            <i style={{ background: form.identity.colors.secondary }} />
                        </span>
                    </aside>
                )}

                <div className="wizard-content">
                    {step === 0 && (
                        <>
                            <p className="wizard-intro">Pick a preset to fill everything in, then change what you like. Or start blank.</p>
                            <div className="wizard-actions-row">
                                <button type="button" className="home-menu-button primary wizard-quick" onClick={onCreate}>
                                    Create Save
                                </button>
                                <button type="button" className="text-button" onClick={() => { onChange(defaultSetupForm()); setActivePresetId(null); setStep(1); }}>
                                    Start blank
                                </button>
                                <button type="button" className="text-button" onClick={() => { onChange(randomizeSetup(form)); setActivePresetId(null); setStep(1); }}>
                                    Random club & manager
                                </button>
                            </div>
                            <div className="preset-filter-row">
                                <h3 className="wizard-section-title">Presets</h3>
                                <div className="segmented preset-filter" role="group" aria-label="Filter presets by starting league">
                                    <button type="button" className={leagueFilter === 'all' ? 'selected' : ''} aria-pressed={leagueFilter === 'all'} onClick={() => setLeagueFilter('all')}>All</button>
                                    {START_LEAGUES.map(l => (
                                        <button key={l.tier} type="button" className={leagueFilter === l.tier ? 'selected' : ''} aria-pressed={leagueFilter === l.tier} onClick={() => setLeagueFilter(l.tier)}>{l.name}</button>
                                    ))}
                                </div>
                            </div>
                            <div className="preset-grid">
                                {BUILT_IN_PRESETS.filter(byLeague).map(preset => (
                                    <PresetCard key={preset.id} preset={preset} active={activePresetId === preset.id} onPick={() => applyPreset(preset)} />
                                ))}
                            </div>
                            <h3 className="wizard-section-title">Your presets</h3>
                            {customPresets.length === 0 ? (
                                <p className="wizard-hint">None yet. You can save any setup as a preset on the Review step.</p>
                            ) : (
                                <div className="preset-grid">
                                    {customPresets.filter(byLeague).map(preset => (
                                        <PresetCard
                                            key={preset.id}
                                            preset={preset}
                                            active={activePresetId === preset.id}
                                            onPick={() => applyPreset(preset)}
                                            onDelete={() => deletePreset(preset.id)}
                                        />
                                    ))}
                                </div>
                            )}
                        </>
                    )}

                    {step === 1 && (
                        <div className="setup-grid">
                            <label>
                                Club name
                                <input className="text-input" maxLength={40} value={form.clubName} onChange={e => changeClubName(e.target.value)} />
                            </label>
                            <label>
                                Short name
                                <input className="text-input" maxLength={4} value={form.identity.shortName} onChange={e => setIdentity({ shortName: e.target.value.toUpperCase() })} />
                            </label>
                            <label>
                                Nickname
                                <input className="text-input" maxLength={32} value={form.identity.nickname} onChange={e => setIdentity({ nickname: e.target.value })} />
                            </label>
                            <label>
                                Founded
                                <input className="text-input" type="number" min={1850} max={2026} value={form.identity.foundedYear} onChange={e => setIdentity({ foundedYear: Number(e.target.value) })} />
                            </label>
                            <label>
                                Stadium name
                                <input className="text-input" maxLength={40} value={form.stadiumName} onChange={e => set({ stadiumName: e.target.value })} />
                            </label>
                            <label>
                                Home region
                                <select className="text-input" value={form.identity.region} onChange={e => setIdentity({ region: e.target.value })}>
                                    {(YOUTH_REGIONS as string[]).map(r => <option key={r} value={r}>{r}</option>)}
                                </select>
                                <small className="wizard-field-note">Sets your youth teams' regional league.</small>
                            </label>
                            <ColorField label="Primary colour" value={form.identity.colors.primary} onPick={primary => setIdentity({ colors: { ...form.identity.colors, primary } })} />
                            <ColorField label="Secondary colour" value={form.identity.colors.secondary} onPick={secondary => setIdentity({ colors: { ...form.identity.colors, secondary } })} />
                            <ChoiceRow
                                label="Crest shape"
                                options={CREST_SHAPES}
                                value={form.identity.crest.shape}
                                onPick={shape => setIdentity({ crest: { ...form.identity.crest, shape: shape as ClubIdentity['crest']['shape'] } })}
                                preview={shape => <Crest identity={{ ...form.identity, crest: { ...form.identity.crest, shape } }} clubName={form.clubName} size={30} />}
                            />
                            <ChoiceRow
                                label="Crest emblem"
                                options={CREST_EMBLEMS}
                                value={form.identity.crest.emblem}
                                onPick={emblem => setIdentity({ crest: { ...form.identity.crest, emblem: emblem as ClubIdentity['crest']['emblem'] } })}
                                preview={emblem => <Crest identity={{ ...form.identity, crest: { ...form.identity.crest, emblem } }} clubName={form.clubName} size={30} />}
                            />
                        </div>
                    )}

                    {step === 2 && (
                        <>
                            <div className="setup-grid">
                                <label>
                                    Manager name
                                    <input className="text-input" maxLength={40} value={form.managerName} onChange={e => set({ managerName: e.target.value })} />
                                </label>
                                <label>
                                    Age
                                    <input className="text-input" type="number" min={MANAGER_AGE_RANGE.min} max={MANAGER_AGE_RANGE.max} value={form.manager.age} onChange={e => setManager({ age: Number(e.target.value) })} />
                                </label>
                                <label>
                                    Nationality
                                    <select className="text-input" value={form.manager.nationality} onChange={e => setManager({ nationality: e.target.value })}>
                                        {NATIONALITIES.map(n => <option key={n} value={n}>{n}</option>)}
                                    </select>
                                </label>
                            </div>
                            <ManagerBuilder manager={form.manager} onChange={manager => onChange({ ...form, manager })} />
                            <fieldset className="wizard-fieldset">
                                <legend>Philosophy (your starting tactics)</legend>
                                <div className="setup-grid">
                                    <label>
                                        Preferred formation
                                        <select className="text-input" value={form.manager.formation} onChange={e => setManager({ formation: e.target.value })}>
                                            {Object.keys(FORMATIONS).map(f => <option key={f} value={f}>{f}</option>)}
                                        </select>
                                    </label>
                                    <label>
                                        Playing style
                                        <select className="text-input" value={form.manager.style} onChange={e => setManager({ style: e.target.value })}>
                                            {Object.entries(PLAYING_STYLES).map(([id, s]) => <option key={id} value={id}>{(s as { name: string }).name}</option>)}
                                        </select>
                                    </label>
                                    <label>
                                        Pressing height
                                        <input type="range" min={20} max={90} value={form.manager.pressing} onChange={e => setManager({ pressing: Number(e.target.value) })} />
                                        <span>{form.manager.pressing}</span>
                                    </label>
                                    <label>
                                        Attacking tempo
                                        <input type="range" min={30} max={95} value={form.attackingStyle} onChange={e => set({ attackingStyle: Number(e.target.value) })} />
                                        <span>{form.attackingStyle}</span>
                                    </label>
                                </div>
                            </fieldset>
                        </>
                    )}

                    {step === 3 && (
                        <fieldset className="wizard-fieldset">
                            <legend>Starting league{founder ? ' (Founder mode always starts in League Two)' : ''}</legend>
                            <div className="league-grid">
                                {START_LEAGUES.map(l => {
                                    const info = (LEAGUE_TIERS as Array<{ tier: number; broadcast: number }>).find(t => t.tier === l.tier);
                                    const chosen = (founder ? 4 : form.startTier) === l.tier;
                                    return (
                                        <button
                                            key={l.tier}
                                            type="button"
                                            className={`league-card${chosen ? ' selected' : ''}`}
                                            aria-pressed={chosen}
                                            disabled={founder && l.tier !== 4}
                                            onClick={() => set({ startTier: l.tier })}
                                        >
                                            <span className="league-tier">Tier {l.tier}</span>
                                            <strong>{l.name}</strong>
                                            <span>{l.blurb}</span>
                                            <small>TV money {money(info?.broadcast || 0)}/week</small>
                                        </button>
                                    );
                                })}
                            </div>
                        </fieldset>
                    )}
                    {step === 3 && (
                        <div className="setup-grid">
                            <label>
                                Save name
                                <input className="text-input" maxLength={40} value={form.slotName} onChange={e => set({ slotName: e.target.value })} />
                            </label>
                            <label>
                                Game mode
                                <select className="text-input" value={form.gameMode} onChange={e => changeMode(e.target.value)}>
                                    {MODE_OPTIONS.map(m => <option key={m.id} value={m.id}>{m.name} - {m.text}</option>)}
                                </select>
                            </label>
                            <label>
                                Difficulty
                                <select className="text-input" value={form.difficulty} onChange={e => set({ difficulty: e.target.value })}>
                                    {Object.entries(DIFFICULTIES).map(([id, d]) => <option key={id} value={id}>{(d as { name: string }).name}</option>)}
                                </select>
                                <small className="wizard-field-note">{(DIFFICULTIES as Record<string, { description: string }>)[form.difficulty]?.description}</small>
                            </label>
                            <label>
                                Starting budget
                                <select className="text-input" value={founder ? 0 : form.startingBudget} disabled={founder} onChange={e => set({ startingBudget: Number(e.target.value) })}>
                                    {founder && <option value={0}>Founder - $0</option>}
                                    {BUDGET_CHOICES.map(b => <option key={b.value} value={b.value}>{b.label} - {money(startingBudgetFor(budgetTier, b.value))}</option>)}
                                </select>
                            </label>
                            {hasDynastyScope(form.gameMode) && (
                                <label>
                                    Academy DNA
                                    <select className="text-input" value={form.dnaType} onChange={e => set({ dnaType: e.target.value })}>
                                        {Object.entries(DNA_TYPES).map(([id, d]) => <option key={id} value={id}>{(d as { name: string }).name}</option>)}
                                    </select>
                                    <small className="wizard-field-note">{(DNA_TYPES as Record<string, { description: string }>)[form.dnaType]?.description}</small>
                                </label>
                            )}
                            {hasDynastyScope(form.gameMode) && (
                                <label>
                                    Academy focus
                                    <input type="range" min={40} max={95} value={form.academyFocus} disabled={founder} onChange={e => set({ academyFocus: Number(e.target.value) })} />
                                    <span>{form.academyFocus}</span>
                                </label>
                            )}
                        </div>
                    )}

                    {step === 4 && (
                        <>
                            <dl className="review-list">
                                <div><dt>Club</dt><dd>{form.clubName} ({form.identity.shortName}) · “{form.identity.nickname}” · est. {form.identity.foundedYear}</dd></div>
                                <div><dt>Ground</dt><dd>{form.stadiumName} · {form.identity.region} region</dd></div>
                                <div><dt>Manager</dt><dd>{form.managerName}, {form.manager.age}, {form.manager.nationality}</dd></div>
                                <div><dt>Coaching</dt><dd>{COACHING_STYLES[form.manager.coachingStyle]?.name} · {LICENCES[form.manager.licence]?.name} · {PLAYING_PAST[form.manager.playingPast]?.name} past</dd></div>
                                <div><dt>Tactics</dt><dd>{form.manager.formation}, {(PLAYING_STYLES as Record<string, { name: string }>)[form.manager.style]?.name}, pressing {form.manager.pressing}, tempo {form.attackingStyle}</dd></div>
                                <div><dt>League</dt><dd>{leagueName(founder ? 4 : form.startTier)}</dd></div>
                                <div><dt>Mode</dt><dd>{MODE_OPTIONS.find(m => m.id === form.gameMode)?.name} · {(DIFFICULTIES as Record<string, { name: string }>)[form.difficulty]?.name}</dd></div>
                                <div><dt>Budget</dt><dd>{money(effectiveBudget)}</dd></div>
                                {hasDynastyScope(form.gameMode) && (
                                    <div><dt>Academy</dt><dd>{(DNA_TYPES as Record<string, { name: string }>)[form.dnaType]?.name} DNA · focus {form.academyFocus}</dd></div>
                                )}
                            </dl>
                            <div className="preset-save">
                                <label>
                                    Save this setup as a preset
                                    <input className="text-input" maxLength={40} placeholder={form.clubName} value={presetName} onChange={e => setPresetName(e.target.value)} />
                                </label>
                                <button type="button" className="text-button" onClick={savePreset}>Save preset</button>
                            </div>
                            <p className="wizard-hint" role="status">{presetMessage}</p>
                        </>
                    )}
                </div>
            </div>

            {step > 0 && (
                <div className="wizard-footer">
                    <button type="button" className="text-button" onClick={() => setStep(step - 1)}>Back</button>
                    {isLast ? (
                        <button type="button" className="home-menu-button primary" onClick={onCreate}>Create Save</button>
                    ) : (
                        <button type="button" className="home-menu-button primary" onClick={() => setStep(step + 1)}>Next: {STEPS[step + 1].label}</button>
                    )}
                </div>
            )}
        </div>
    );
}

function PresetCard({ preset, active, onPick, onDelete }: { preset: SetupPreset; active: boolean; onPick: () => void; onDelete?: () => void }) {
    return (
        <div className={`preset-card${active ? ' selected' : ''}`}>
            <button type="button" className="preset-card-pick" onClick={onPick}>
                <Crest identity={preset.form.identity} clubName={preset.form.clubName} size={44} />
                <span className="preset-card-text">
                    <strong>{preset.name}</strong>
                    <span>{preset.tagline}</span>
                    <small>{preset.form.clubName} · {leagueName(preset.form.startTier)} · {MODE_OPTIONS.find(m => m.id === preset.form.gameMode)?.name}</small>
                </span>
            </button>
            {onDelete && (
                <button type="button" className="preset-card-delete" aria-label={`Delete preset ${preset.name}`} onClick={onDelete}>×</button>
            )}
        </div>
    );
}

function ColorField({ label, value, onPick }: { label: string; value: string; onPick: (hex: string) => void }) {
    return (
        <fieldset className="wizard-fieldset color-field">
            <legend>{label}</legend>
            <div className="swatch-row">
                {CLUB_COLOR_SWATCHES.map(hex => (
                    <button
                        key={hex}
                        type="button"
                        className={`color-swatch${hex === value ? ' selected' : ''}`}
                        style={{ background: hex }}
                        aria-label={`${label} ${hex}`}
                        aria-pressed={hex === value}
                        onClick={() => onPick(hex)}
                    />
                ))}
                <input type="color" className="swatch-custom" aria-label={`${label}, custom`} value={value} onChange={e => onPick(e.target.value)} />
            </div>
        </fieldset>
    );
}

function ChoiceRow({ label, options, value, onPick, preview }: {
    label: string;
    options: Record<string, string>;
    value: string;
    onPick: (id: string) => void;
    preview: (id: any) => React.ReactNode;
}) {
    return (
        <fieldset className="wizard-fieldset">
            <legend>{label}</legend>
            <div className="choice-row">
                {Object.entries(options).map(([id, name]) => (
                    <button key={id} type="button" className={`choice${id === value ? ' selected' : ''}`} aria-pressed={id === value} onClick={() => onPick(id)}>
                        {preview(id)}
                        <span>{name}</span>
                    </button>
                ))}
            </div>
        </fieldset>
    );
}
