import React, { Suspense, lazy, useState, useEffect, useCallback, useRef } from 'react';
import Sidebar from './components/Sidebar';
import Icon from './components/Icon';
import Dashboard from './components/Dashboard';
import Crest from './components/Crest';
import { defaultSetupForm, normalizeManager } from './logic/clubCreation';
import { COACHING_STYLES, LICENCES, nextLicence } from './logic/manager';
import { originLabel } from './logic/geography';
import { applyClubTheme } from './logic/clubTheme';
import { MatchEngine } from './logic/match';
import { applyInboxAction, difficultyConfig } from './logic/engine';
import { Session, fixtureMatch } from './logic/session';
import { LEAGUE_TIERS, ACADEMY_LEVELS, DEFAULT_TACTICS, defaultYouthTactics, getLeagueTier, ownLookup, money } from './logic/constants';

const Squad = lazy(() => import('./components/Squad'));
const Academy = lazy(() => import('./components/Academy'));
const League = lazy(() => import('./components/League'));
const PlayerModal = lazy(() => import('./components/PlayerModal'));
const PlayerCompareModal = lazy(() => import('./components/PlayerCompareModal'));
const Scouting = lazy(() => import('./components/Scouting'));
const Shortlist = lazy(() => import('./components/Shortlist'));
const Tactics = lazy(() => import('./components/Tactics'));
const Matchday = lazy(() => import('./components/Matchday'));
const LiveMatch = lazy(() => import('./components/LiveMatch'));
const Transfers = lazy(() => import('./components/Transfers'));
const Analytics = lazy(() => import('./components/Analytics'));
const Facilities = lazy(() => import('./components/Facilities'));
const Settings = lazy(() => import('./components/Settings'));
const Finances = lazy(() => import('./components/Finances'));
const Inbox = lazy(() => import('./components/Inbox'));
const Training = lazy(() => import('./components/Training'));
const Contracts = lazy(() => import('./components/Contracts'));
const StaffScreen = lazy(() => import('./components/StaffScreen'));
const CoachingScreen = lazy(() => import('./components/CoachingScreen'));
const Recruitment = lazy(() => import('./components/Recruitment'));
const YouthCompetitions = lazy(() => import('./components/YouthCompetitions'));
const Competitions = lazy(() => import('./components/Competitions'));
const Legacy = lazy(() => import('./components/Legacy'));
const Registration = lazy(() => import('./components/Registration'));
const CalendarModal = lazy(() => import('./components/CalendarModal'));
const QuickSearchModal = lazy(() => import('./components/QuickSearchModal'));
const ModeGuideModal = lazy(() => import('./components/ModeGuideModal'));
const NewSaveWizard = lazy(() => import('./components/NewSaveWizard'));
const ManagerScreen = lazy(() => import('./components/ManagerScreen'));
const MapScreen = lazy(() => import('./components/MapScreen'));
import { canLoanOut, LOAN_ROLES } from './logic/transfers';
import { createRecruitmentTarget, applyRecruitAction, applyProtectionAction, canRecruitExternally, wonderkidSlots, wonderkidCount } from './logic/recruitment';
import { computeWeeklyFinances, stadiumExpansionCost, stadiumExpansionSeats } from './logic/economy';
import { scoutRevealLevel, hasStaff } from './logic/staff';
import { createScoutMission, scoutCountryName, MIN_SCOUT_BUDGET } from './logic/scoutingMissions';
import { lineupSize, remapLineupForFormation } from './logic/lineup';
import { previewYouthFixture, splitAcademyByAgeGroup } from './logic/youth';
import { sortTable, tableFromSchedule, teamsForTier } from './logic/league';
import {
  SAVE_SCHEMA_VERSION, PLAYER_CLUB_ID, migrateSaveData, validateImportedSave,
  renamePlayerClub, isPlayerFixtureTeam, comparablePlayers,
  normalizeSaveList, normalizeSaveRecord, MAX_IMPORT_BYTES
} from './logic/saveCompatibility';
import {
  GAME_MODES, getAvailableViews, getSafeView, filterTasksForMode,
  getModeLabel, hasDynastyScope
} from './logic/gameModes';
import { difficultyIncomeMultiplier, scaleAiStrength } from './logic/difficulty';
import {
  facilityUpgradeWeeks, mentorActionMultiplier, opponentStrengthEstimate
} from './logic/clubSystems';
import type {
  Club, GameModeId, GameSettings, MatchPrepSuccess, Player, SaveData, SaveRecord, ScheduleWeek, World
} from './types/game';
import './App.css';

type Snapshot = {
  club: Club;
  world: World;
  schedule: ScheduleWeek[];
  week: number;
  day: number;
  season: number;
  scoutReports: Player[];
  transferTargets: Player[];
  settings: GameSettings;
};

interface LiveMatchSession {
  engineState: ReturnType<typeof MatchEngine.createLive>;
  prep: MatchPrepSuccess;
}

const LEGACY_SAVE_KEY = 'dynasty-academy-save';
const SAVE_LIST_KEY = 'dynasty-academy-saves';

const createDefaultSettings = (gameMode: GameModeId | string = GAME_MODES.DYNASTY): GameSettings => ({
  autoAdvanceAfterMatch: false,
  youthFocus: gameMode !== GAME_MODES.FOUNDER,
  compactTables: false,
  hardcoreRules: gameMode === GAME_MODES.FOUNDER
});

const WEEKLY_GAMEPLAY_LOOP = [
  {
    day: 1,
    name: 'Monday',
    focus: 'Training Centre',
    summary: 'Plan training, individual sessions, mentoring, and recovery.',
    activities: [
      { id: 'training-plan', title: 'Individual Development Plans', description: 'Set training focuses and assign mentors in the Training Centre.', view: 'training', action: 'Open Training' },
      { id: 'recovery-check', title: 'Injury & Recovery Check', description: 'Review who is injured and who needs rest.', view: 'training', action: 'Check Fitness' },
      { id: 'mentor-review', title: 'Academy Review', description: 'Identify young players who need senior guidance this week.', view: 'academy', action: 'Review Academy' }
    ]
  },
  {
    day: 2,
    name: 'Tuesday',
    focus: 'Scouting Day',
    summary: 'Review scout reports, observe potential talent, and invite players to trial sessions.',
    activities: [
      { id: 'scout-reports', title: 'Review Scout Reports', description: 'Send scouts out or shortlist the most interesting targets.', view: 'scouting', action: 'Open Scouting' },
      { id: 'recruit-battles', title: 'Observe & Invite to Trial', description: 'Observe external youth targets and invite the best ones to a trial before rivals move in.', view: 'recruitment', action: 'Open Recruitment' }
    ]
  },
  {
    day: 3,
    name: 'Wednesday',
    focus: 'Academy Review',
    summary: 'Analyse U13-U15 metrics, check U17 loan updates, and evaluate U19 first-team readiness.',
    activities: [
      { id: 'academy-progress', title: 'U13-U19 Progress Review', description: 'Check age-group ratings, grades, contracts, and promotion readiness.', view: 'academy', action: 'Open Academy' },
      { id: 'youth-comps', title: 'Youth Competitions', description: 'Check age-group tables, development ratings, and youth cups.', view: 'youth-competitions', action: 'Open Youth' },
      { id: 'loan-updates', title: 'U17 Loan Updates', description: 'Check how loaned-out prospects are developing and send more out.', view: 'transfers', action: 'Open Loans' }
    ]
  },
  {
    day: 4,
    name: 'Thursday',
    focus: 'Tactics Day',
    summary: 'Opponent analysis, formation and role adjustments, and match preparation.',
    activities: [
      { id: 'opponent-analysis', title: 'Opponent Analysis', description: 'Scout the upcoming opponent\'s strength and tactical profile.', view: 'tactics', action: 'Analyse Opponent' },
      { id: 'formation-setup', title: 'Formation & Style', description: 'Pick your formation, playing style, and tactical sliders.', view: 'tactics', action: 'Adjust Tactics' },
      { id: 'match-squad', title: 'Match Squad Check', description: 'Inspect availability, suspensions, and form before matchday.', view: 'squad', action: 'Manage Squad' }
    ]
  },
  {
    day: 5,
    name: 'Friday',
    focus: 'Club Day',
    summary: 'Contracts, finances, sponsors, staff, and player conversations.',
    activities: [
      { id: 'club-finance', title: 'Financial Review', description: 'Balance sheet, sponsors, debt, and stadium plans.', view: 'finances', action: 'Open Finances' },
      { id: 'contract-talks', title: 'Contract Negotiations', description: 'Renew expiring deals and hand out professional contracts.', view: 'contracts', action: 'Open Contracts' },
      { id: 'inbox-check', title: 'Press & Player Welfare', description: 'Answer the press and resolve player life events.', view: 'inbox', action: 'Open Inbox' }
    ]
  },
  {
    day: 6,
    name: 'Saturday',
    focus: 'Matchday',
    summary: 'First-team fixture, youth team fixtures, and live match management.',
    activities: [
      { id: 'play-match', title: 'First-Team Fixture', description: 'Play or review the scheduled senior league or cup match.', view: 'matchday', action: 'Go To Matchday' },
      { id: 'youth-fixtures', title: 'Youth Team Fixtures', description: 'Check how your age groups got on this week.', view: 'youth-competitions', action: 'Open Youth' },
      { id: 'league-table', title: 'League Context', description: 'Check fixtures, results, and the table around the match.', view: 'league', action: 'Open League' }
    ]
  },
  {
    day: 7,
    name: 'Sunday',
    focus: 'Weekly Report',
    summary: 'Review development, finances, results, and next steps.',
    activities: [
      { id: 'weekly-report', title: 'Weekly Report', description: 'Development, youth, finance, injuries, and alerts in one place.', view: 'analytics', action: 'Open Report' },
      { id: 'next-week', title: 'Plan Next Week', description: 'Save the game and advance to Monday when ready.', view: 'dashboard', action: 'Stay Dashboard' }
    ]
  }
];

const getDayPlan = (day: number) => WEEKLY_GAMEPLAY_LOOP.find(item => item.day === day) || WEEKLY_GAMEPLAY_LOOP[0];

const FALLBACK_TASK = { id: 'coach-default', title: 'Match Preparation', description: 'Review the squad and tune attacking style before matchday.', view: 'tactics', action: 'Review Tactics' };

// The mandatory task list for a given day, filtered to whatever the current
// game mode can actually reach. Falls back to a single default task so a
// restricted mode is never left with nothing to do (and nothing to block on).
const getEffectiveTasksForDay = (day: number, gameMode: string) => {
  const plan = getDayPlan(day);
  const rawActivities = plan?.activities || [];
  return filterTasksForMode(rawActivities, gameMode, FALLBACK_TASK);
};

// A task is satisfied the moment you visit the screen it points to, so
// starting a new day on a screen that's already today's task doesn't force
// a redundant click.
const initialCompletedTaskIds = (day: number, gameMode: string, currentView: string): Set<string> => {
  const tasks = getEffectiveTasksForDay(day, gameMode);
  return new Set(tasks.filter(task => task.view === currentView).map(task => task.id));
};

const defaultNewSaveForm = defaultSetupForm();

// Always read the list fresh before writing it: another tab may have saved
// since this one loaded, and writing a stale in-memory copy would delete that save.
const readSavedGames = () => {
  let storedSaveList = null;
  try {
    storedSaveList = localStorage.getItem(SAVE_LIST_KEY);
  } catch {
    return []; // storage disabled (private mode / blocked site data)
  }
  if (storedSaveList !== null) {
    try {
      return normalizeSaveList(JSON.parse(storedSaveList));
    } catch {
      // Preserve corrupt data for recovery; never destroy saves while reading.
      return [];
    }
  }
  const legacySave = localStorage.getItem(LEGACY_SAVE_KEY);
  if (!legacySave) return [];

  try {
    const saveData = JSON.parse(legacySave);
    const migratedSave = normalizeSaveRecord({
      id: 'legacy-save',
      slotName: saveData.club?.name || 'Legacy Save',
      savedAt: new Date().toISOString(),
      data: saveData
    });
    if (!migratedSave) return [];
    localStorage.setItem(SAVE_LIST_KEY, JSON.stringify([migratedSave]));
    localStorage.removeItem(LEGACY_SAVE_KEY);
    return [migratedSave];
  } catch {
    // Preserve an unreadable legacy save for manual recovery.
    return [];
  }
};

function writeSavedGames(records: SaveRecord[]) {
  const stored = localStorage.getItem(SAVE_LIST_KEY);
  if (stored !== null) {
    try {
      if (!Array.isArray(JSON.parse(stored))) throw new Error();
    } catch {
      throw new Error('The existing save list is unreadable. Its data was preserved.');
    }
  }

  try {
    localStorage.setItem(SAVE_LIST_KEY, JSON.stringify(records));
  } catch {
    throw new Error('Could not write to browser storage. Check available space and storage permissions.');
  }
}

function App() {
  const [initialSession] = useState(() => Session.createNew({ clubName: 'Dynasty FC', gameMode: GAME_MODES.DYNASTY, seed: 1 }));
  const [gameStarted, setGameStarted] = useState(false);
  const [savedGames, setSavedGames] = useState<SaveRecord[]>(readSavedGames);
  const [activeSaveId, setActiveSaveId] = useState<string | null>(null);
  const [homeMode, setHomeMode] = useState<'menu' | 'load' | 'new'>('menu');
  const [newSaveForm, setNewSaveForm] = useState(defaultNewSaveForm);
  const [saveMessage, setSaveMessage] = useState('');
  const autosavePendingRef = useRef(false);
  const [week, setWeek] = useState(initialSession.week);
  const [season, setSeason] = useState(initialSession.season);
  const [day, setDay] = useState(initialSession.day);
  const [view, setView] = useState('dashboard');
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);
  const [compareIds, setCompareIds] = useState<Array<number | string>>(() => []);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [playerIdCounter, setPlayerIdCounter] = useState(initialSession.playerIdCounter);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [showQuickSearch, setShowQuickSearch] = useState(false);
  const [showModeGuide, setShowModeGuide] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [scoutReports, setScoutReports] = useState<Player[]>(initialSession.scoutReports);
  const [transferTargets, setTransferTargets] = useState<Player[]>(initialSession.transferTargets);
  const [lastMatchReport, setLastMatchReport] = useState<Record<string, unknown> | null>(null);
  const liveMatchRef = useRef<LiveMatchSession | null>(null);
  const [liveMatchActive, setLiveMatchActive] = useState(false);
  const [completedTaskIds, setCompletedTaskIds] = useState<Set<string>>(() => new Set());
  const [transferMessage, setTransferMessage] = useState('');
  const [contractMessage, setContractMessage] = useState('');
  const [recruitMessage, setRecruitMessage] = useState('');
  const [scoutMissionMessage, setScoutMissionMessage] = useState('');
  const [inboxMessage, setInboxMessage] = useState('');
  const [settings, setSettings] = useState<GameSettings>(() => ({ ...initialSession.settings }));
  const [world, setWorld] = useState<World>(() => initialSession.world);
  const [club, setClub] = useState<Club>(() => initialSession.club);
  const [schedule, setSchedule] = useState<ScheduleWeek[]>(() => initialSession.schedule);

  // Keep the save list in sync when another tab saves, deletes or imports.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === SAVE_LIST_KEY) setSavedGames(readSavedGames());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!gameStarted || world.gameOver) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setShowQuickSearch(prev => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameStarted, world.gameOver]);

  // A live match belongs to the save that started it; leaving that save must
  // drop it, or its result would later be applied to a different club.
  const resetLiveMatch = () => {
    liveMatchRef.current = null;
    setLiveMatchActive(false);
  };

  // Game state as of the last save/load. State objects are replaced on every
  // change, so reference equality tells whether anything is unsaved.
  const savedSnapshotRef = useRef<Snapshot | null>(null);
  const currentSnapshot: Snapshot = { club, world, schedule, week, day, season, scoutReports, transferTargets, settings };
  const snapshotKeys = Object.keys(currentSnapshot) as Array<keyof Snapshot>;
  const hasUnsavedProgress = gameStarted && !world.gameOver && (
    !savedSnapshotRef.current
    || snapshotKeys.some(key => savedSnapshotRef.current![key] !== currentSnapshot[key])
  );
  const hasUnsavedProgressRef = useRef(false);
  hasUnsavedProgressRef.current = hasUnsavedProgress;

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!hasUnsavedProgressRef.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  const buildSession = useCallback((base: Partial<Snapshot & { playerIdCounter: number }> = {}) => new Session({
    week: base.week ?? week,
    season: base.season ?? season,
    day: base.day ?? day,
    playerIdCounter: base.playerIdCounter ?? playerIdCounter,
    club: base.club ?? club,
    world: base.world ?? world,
    schedule: base.schedule ?? schedule,
    settings: base.settings ?? settings,
    scoutReports: base.scoutReports ?? scoutReports,
    transferTargets: base.transferTargets ?? transferTargets
  }), [week, season, day, playerIdCounter, club, world, schedule, settings, scoutReports, transferTargets]);

  const commitSession = useCallback((session: Session, options: { resetSnapshot?: boolean } = {}) => {
    setWeek(session.week);
    setSeason(session.season);
    setDay(session.day);
    setPlayerIdCounter(session.playerIdCounter);
    setClub(session.club);
    setWorld(session.world);
    setSchedule(session.schedule);
    setSettings(session.settings);
    setScoutReports(session.scoutReports);
    setTransferTargets(session.transferTargets);
    if (options.resetSnapshot) savedSnapshotRef.current = null;
  }, []);

  const startNewSave = () => {
    const clubName = newSaveForm.clubName.trim() || defaultNewSaveForm.clubName;
    const managerName = newSaveForm.managerName.trim() || defaultNewSaveForm.managerName;
    const gameMode = newSaveForm.gameMode || defaultNewSaveForm.gameMode;
    const dnaType = newSaveForm.dnaType || 'technique';
    const isFounderMode = gameMode === GAME_MODES.FOUNDER;
    const stadiumName = isFounderMode
      ? (newSaveForm.stadiumName.trim() || `${clubName} Ground`)
      : (newSaveForm.stadiumName.trim() || defaultNewSaveForm.stadiumName);
    const startingBudget = isFounderMode
      ? 0
      : Number(newSaveForm.startingBudget) || defaultNewSaveForm.startingBudget;

    const session = Session.createNew({
      slotName: newSaveForm.slotName,
      gameMode,
      clubName,
      managerName,
      stadiumName,
      startingBudget,
      academyFocus: isFounderMode ? 45 : (Number(newSaveForm.academyFocus) || defaultNewSaveForm.academyFocus),
      attackingStyle: Number(newSaveForm.attackingStyle) || defaultNewSaveForm.attackingStyle,
      difficulty: newSaveForm.difficulty,
      dnaType,
      identity: newSaveForm.identity,
      manager: newSaveForm.manager,
      startTier: newSaveForm.startTier,
      seed: ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1
    });

    resetLiveMatch();
    setView('dashboard');
    setSelectedPlayer(null);
    setCompareIds([]);
    setShowCompareModal(false);
    setShowCalendarModal(false);
    setLastMatchReport(null);
    setActiveSaveId(null);
    setSaveMessage('');
    setTransferMessage('');
    setContractMessage('');
    setRecruitMessage('');
    setScoutMissionMessage('');
    setInboxMessage('');
    setCompletedTaskIds(initialCompletedTaskIds(1, gameMode, 'dashboard'));
    commitSession(session, { resetSnapshot: true });
    setGameStarted(true);
  };

  const saveGame = useCallback((messagePrefix = 'Saved') => {
    const saveId = activeSaveId || (crypto.randomUUID ? crypto.randomUUID() : `save-${Date.now()}`);
    const slotName = activeSaveId
      ? savedGames.find(save => save.id === activeSaveId)?.slotName || club.name
      : newSaveForm.slotName.trim() || club.name;
    const saveData: SaveData = {
      schemaVersion: SAVE_SCHEMA_VERSION,
      week,
      season,
      day,
      view,
      playerIdCounter,
      scoutReports,
      transferTargets,
      completedTaskIds: [...completedTaskIds],
      settings,
      club,
      world,
      schedule
    };

    const saveRecord: SaveRecord = {
      schemaVersion: SAVE_SCHEMA_VERSION,
      id: saveId,
      slotName,
      clubName: club.name,
      managerName: club.managerName || 'Academy Director',
      savedAt: new Date().toISOString(),
      // Denormalized so the load screen can show it without parsing the full save.
      summary: (() => {
        let leaguePosition: number | undefined;
        try {
          const teams = teamsForTier(world.aiClubs || [], world.playerTier, club.name, world.playerTier);
          const sorted = sortTable(tableFromSchedule(schedule || [], teams));
          const posIdx = sorted.findIndex(row => row.name === club.name);
          if (posIdx >= 0) leaguePosition = posIdx + 1;
        } catch {
          leaguePosition = undefined;
        }
        return {
          season,
          week,
          day,
          mode: club.gameMode,
          difficulty: world.difficulty,
          tier: world.playerTier,
          balance: club.balance,
          academyLevel: club.academyLevel,
          ...(leaguePosition !== undefined ? { leaguePosition } : {}),
          managerRep: world.managerRep ?? 40
        };
      })(),
      data: saveData
    };

    const nextSavedGames = [
      saveRecord,
      ...readSavedGames().filter(save => save.id !== saveId)
    ];

    try {
      writeSavedGames(nextSavedGames);
    } catch (error) {
      setSaveMessage(`Save failed: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    savedSnapshotRef.current = { club, world, schedule, week, day, season, scoutReports, transferTargets, settings };
    setSavedGames(nextSavedGames);
    setActiveSaveId(saveId);
    setSaveMessage(`${messagePrefix} ${slotName}`);
  }, [
    activeSaveId,
    club,
    day,
    newSaveForm.slotName,
    playerIdCounter,
    savedGames,
    schedule,
    scoutReports,
    season,
    settings,
    transferTargets,
    completedTaskIds,
    view,
    week,
    world
  ]);

  useEffect(() => {
    if (!gameStarted || !autosavePendingRef.current) return;
    autosavePendingRef.current = false;
    saveGame('Autosaved');
  }, [gameStarted, saveGame]);

  const loadSavedGame = (saveId: string) => {
    const saveRecord = savedGames.find(save => save.id === saveId);
    if (!saveRecord) return;

    try {
      const migrated = migrateSaveData(saveRecord.data as unknown as Record<string, unknown>);
      const session = Session.fromSave(saveRecord.data as unknown as Record<string, unknown>);
      resetLiveMatch();
      savedSnapshotRef.current = {
        week: session.week,
        season: session.season,
        day: session.day,
        scoutReports: session.scoutReports,
        transferTargets: session.transferTargets,
        settings: session.settings,
        club: session.club,
        world: session.world,
        schedule: session.schedule
      };
      const loadedView = getSafeView(migrated.view ?? 'dashboard', session.club.gameMode);
      setView(loadedView);
      setSelectedPlayer(null);
      setCompareIds([]);
      setShowCompareModal(false);
      setShowCalendarModal(false);
      setLastMatchReport(null);
      setCompletedTaskIds(new Set(migrated.completedTaskIds));
      setInboxMessage('');
      commitSession(session);
      setGameStarted(true);
      setActiveSaveId(saveRecord.id);
      setSaveMessage('');
    } catch (error) {
      window.alert(`Could not load this save: ${error instanceof Error ? error.message : 'invalid save data'}. The save was kept.`);
    }
  };

  const deleteSavedGame = (saveId: string) => {
    const saveRecord = savedGames.find(save => save.id === saveId);
    if (!saveRecord) return;

    const saveName = saveRecord.slotName || saveRecord.clubName || saveRecord.data?.club?.name || 'this save';
    const confirmed = window.confirm(`Delete "${saveName}"? This cannot be undone.`);
    if (!confirmed) return;

    const nextSavedGames = readSavedGames().filter(save => save.id !== saveId);
    if (!persistSavedGames(nextSavedGames)) return;

    if (activeSaveId === saveId) {
      setActiveSaveId(null);
    }

    if (nextSavedGames.length === 0) {
      setHomeMode('menu');
    }
  };

  const continueLatestSave = () => {
    if (savedGames.length === 0) return;
    const latestSave = [...savedGames].sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime())[0];
    loadSavedGame(latestSave.id);
  };

  const persistSavedGames = (nextSavedGames: SaveRecord[]) => {
    try {
      writeSavedGames(nextSavedGames);
    } catch (error) {
      window.alert(`Could not update saves: ${error instanceof Error ? error.message : String(error)}`);
      return false;
    }
    setSavedGames(nextSavedGames);
    return true;
  };

  const renameSavedGame = (saveId: string) => {
    const saveRecord = savedGames.find(save => save.id === saveId);
    if (!saveRecord) return;
    const name = window.prompt('New save name:', saveRecord.slotName || '');
    if (!name || !name.trim()) return;
    persistSavedGames(
      readSavedGames()
        .map(save => (save.id === saveId ? normalizeSaveRecord({ ...save, slotName: name }) : save))
        .filter((save): save is SaveRecord => save !== null)
    );
  };

  const duplicateSavedGame = (saveId: string) => {
    const saveRecord = savedGames.find(save => save.id === saveId);
    if (!saveRecord) return;
    const copy: SaveRecord = {
      ...saveRecord,
      id: crypto.randomUUID ? crypto.randomUUID() : `save-${Date.now()}`,
      slotName: `${saveRecord.slotName} (copy)`,
      savedAt: new Date().toISOString()
    };
    persistSavedGames([copy, ...readSavedGames()]);
  };

  const exportSavedGame = (saveId: string) => {
    const saveRecord = savedGames.find(save => save.id === saveId);
    if (!saveRecord) return;
    const blob = new Blob([JSON.stringify(saveRecord)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(saveRecord.slotName || 'save').replace(/[^\w-]+/g, '_')}.dynasty.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Revoking synchronously can cancel the download in Firefox/Safari.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const importSavedGame = (file: File | null | undefined) => {
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      window.alert(`Could not import save: the file is larger than ${Math.round(MAX_IMPORT_BYTES / 1024 / 1024)} MB. Existing saves were not changed.`);
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => {
      window.alert('Could not read the selected file. Existing saves were not changed.');
    };
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        // Accept a full exported record, or a bare save-data object, but only
        // persist it after structural validation and migration succeed.
        const data = validateImportedSave(parsed);
        // Ensure the imported save can be instantiated by the live session loader.
        Session.fromSave(data as unknown as Record<string, unknown>);
        // Record metadata comes from the file too, so it is normalized to plain
        // strings/numbers before it can reach the load screen.
        const record = normalizeSaveRecord({
          schemaVersion: SAVE_SCHEMA_VERSION,
          id: crypto.randomUUID ? crypto.randomUUID() : `save-${Date.now()}`,
          slotName: typeof parsed.slotName === 'string' ? parsed.slotName : (data.club?.name || 'Imported Save'),
          clubName: data.club?.name,
          managerName: data.club?.managerName,
          summary: parsed.summary,
          savedAt: new Date().toISOString(),
          data
        });
        if (record) persistSavedGames([record, ...readSavedGames()]);
      } catch (error) {
        window.alert(`Could not import save: ${error instanceof Error ? error.message : 'invalid save data'}. Existing saves were not changed.`);
      }
    };
    reader.readAsText(file);
  };

  const calculateWageBill = useCallback(() => buildSession().wageBill(), [buildSession]);

  const advanceDay = (base?: Partial<Snapshot & { playerIdCounter: number }>) => {
    const session = buildSession(base);
    const beforeSeason = session.season;
    session.advanceDay();
    if (session.season !== beforeSeason) {
      resetLiveMatch();
    }
    commitSession(session, { resetSnapshot: session.season !== beforeSeason });
    setCompletedTaskIds(initialCompletedTaskIds(session.day, session.club.gameMode, view));
  };

  const promotePlayer = (playerId: number | string) => {
    const session = buildSession();
    session.promotePlayer(playerId);
    commitSession(session);
  };

  const MAX_COMPARE = 4;

  const toggleCompareSelection = (playerId: number | string) => {
    setCompareIds(prev => {
      if (prev.includes(playerId)) return prev.filter(id => id !== playerId);
      if (prev.length >= MAX_COMPARE) return prev;
      return [...prev, playerId];
    });
  };

  const removeFromCompare = (playerId: number | string) => {
    setCompareIds(prev => {
      const next = prev.filter(id => id !== playerId);
      if (next.length < 2) setShowCompareModal(false);
      return next;
    });
  };

  const clearCompareSelection = () => {
    setCompareIds([]);
    setShowCompareModal(false);
  };

  // Kick off a live, watchable match for this week's fixture via Session.
  const startMatchday = () => {
    if (liveMatchActive) return { ok: false, message: 'A match is already in progress.' };
    const prep = buildSession().prepareMatch();
    if (!prep.ok) return { ok: false, message: prep.message || 'No match ready.' };
    const engineState = MatchEngine.createLive(
      prep.homeTeam as unknown as Parameters<typeof MatchEngine.createLive>[0],
      prep.awayTeam as unknown as Parameters<typeof MatchEngine.createLive>[1],
      {
        ...prep.options,
        aiSides: [prep.isPlayerHome ? 'away' : 'home']
      }
    );
    liveMatchRef.current = { engineState, prep };
    setLiveMatchActive(true);
    return { ok: true, message: '' };
  };

  const finishLiveMatch = () => {
    const live = liveMatchRef.current;
    if (!live) return { ok: false, message: 'No live match in progress.' };
    const result = MatchEngine.finalizeLive(live.engineState);
    const session = buildSession();
    const outcome = session.completeMatch(result as unknown as Record<string, unknown>, live.prep);
    if (!outcome.ok) return outcome;
    if (outcome.report) setLastMatchReport(outcome.report as unknown as Record<string, unknown>);
    liveMatchRef.current = null;
    setLiveMatchActive(false);

    if (session.settings.autoAdvanceAfterMatch && todaysTasksVisited) {
      autosavePendingRef.current = true;
      const beforeSeason = session.season;
      session.advanceDay();
      if (session.season !== beforeSeason) {
        resetLiveMatch();
        savedSnapshotRef.current = null;
      }
      setCompletedTaskIds(initialCompletedTaskIds(session.day, session.club.gameMode, view));
    } else {
      setCompletedTaskIds(prev => {
        const next = new Set(prev);
        next.add('play-match');
        return next;
      });
    }
    commitSession(session);
    return outcome;
  };

  const generateScoutReports = () => {
    const session = buildSession();
    session.generateScoutReports();
    commitSession(session);
  };

  // Dispatch an overseas scouting mission: pay a budget now, get a report of
  // prospects at the chosen positions four weeks later (see processWeeklyTick).
  const startScoutMission = ({ country, budget, positions: brief }: { country: string; budget: number; positions: string[] }) => {
    const amount = Math.round(Number(budget) || 0);
    if (amount < MIN_SCOUT_BUDGET) {
      setScoutMissionMessage(`Minimum scouting budget is ${money(MIN_SCOUT_BUDGET)}.`);
      return;
    }
    if (club.balance < amount) {
      setScoutMissionMessage('Not enough funds for that scouting budget.');
      return;
    }
    const mission = createScoutMission({ country, budget: amount, positions: brief, week, season });
    setClub(prev => ({ ...prev, balance: prev.balance - amount }));
    setWorld(prev => ({ ...prev, scoutMissions: [...(prev.scoutMissions || []), mission as unknown as Record<string, unknown>] }));
    setScoutMissionMessage(`Scouts dispatched to ${scoutCountryName(country)} with a ${money(amount)} budget — report due in 4 weeks.`);
  };

  // Removes a player from consideration entirely - "say no" - independent of
  // the academy poaching system, which tracks its own separate target list.
  const dismissScoutedPlayer = (playerId: number | string) => {
    setScoutReports(prev => prev.filter(p => p.id !== playerId));
    setTransferTargets(prev => prev.filter(p => p.id !== playerId));
  };

  const handleAdvanceDay = () => {
    if (!allTodaysTasksComplete) return;
    if (liveMatchActive) return; // finish the live match before moving on
    // Never let a week or season finish with a due senior fixture unplayed:
    // it would be silently orphaned (no result, no appearances, no points).
    if (dueUnplayedFixture) {
      const label = dueUnplayedFixture.isCup
        ? `${dueUnplayedFixture.competition} tie`
        : 'league fixture';
      setSaveMessage(`Play your ${label} vs ${dueUnplayedFixture.opponent} in Matchday before advancing.`);
      setView(getSafeView('matchday', club.gameMode));
      return;
    }
    autosavePendingRef.current = true;
    advanceDay();
    setSaveMessage('');
    setTransferMessage('');
    setContractMessage('');
    setRecruitMessage('');
    setInboxMessage('');
  };

  const returnHome = () => {
    if (hasUnsavedProgress
      && !window.confirm('Return to the main menu? Progress since your last save will be lost.')) {
      return;
    }
    resetLiveMatch();
    setGameStarted(false);
    setHomeMode('menu');
    setSaveMessage('');
    setInboxMessage('');
  };

  const navigateToView = (targetView: string) => {
    if (targetView === 'inbox') {
      setWorld(prev => ({ ...prev, inbox: (prev.inbox || []).map(i => ({ ...i, read: true })) }));
    }
    const safeView = getSafeView(targetView, club.gameMode);
    setView(safeView);

    // Visiting today's designated screen satisfies that day's mandatory task.
    const matchingTaskIds = getEffectiveTasksForDay(day, club.gameMode)
      .filter(task => task.view === safeView)
      .map(task => task.id);
    if (matchingTaskIds.length > 0) {
      setCompletedTaskIds(prev => {
        const next = new Set(prev);
        matchingTaskIds.forEach(id => next.add(id));
        return next;
      });
    }
  };

  const addScoutTarget = (playerId: number | string) => {
    const session = buildSession();
    session.addScoutTarget(playerId);
    commitSession(session);
  };

  // ---------- Registration, youth contract decisions, buy-back & free agents ----------

  const handleSetRegistered = (playerId: number | string, on: boolean, continental: boolean) => {
    const session = buildSession();
    const res = session.setRegistered(playerId, on, continental);
    commitSession(session);
    return res.error || '';
  };

  const handleAutoRegister = () => {
    const session = buildSession();
    session.autoRegister();
    commitSession(session);
  };

  const handleConfirmRegistration = () => {
    const session = buildSession();
    const res = session.confirmRegistration();
    commitSession(session);
    return res.message;
  };

  const handleDecideYouth = (playerId: number | string, retain: boolean) => {
    const session = buildSession();
    const msg = session.decideYouth(playerId, retain);
    commitSession(session);
    return msg;
  };

  const handleActivateBuyBack = (clauseId: string) => {
    const session = buildSession();
    const msg = session.activateBuyBack(clauseId);
    commitSession(session);
    if (msg) setTransferMessage(msg);
    return msg;
  };

  const handleSignFreeAgent = (playerId: number | string) => {
    const session = buildSession();
    const msg = session.signFreeAgent(playerId);
    commitSession(session);
    if (msg) setTransferMessage(msg);
    return msg;
  };

  // ---------- Transfer market handlers ----------

  const bidOnTarget = (playerId: number | string, amount: number) => {
    const session = buildSession();
    const res = session.bidOnTarget(playerId, amount);
    commitSession(session);
    if (res.message) setTransferMessage(res.message);
  };

  const respondToOffer = (offerId: number | string, accept: boolean) => {
    const session = buildSession();
    const msg = session.respondToOffer(offerId, accept);
    commitSession(session);
    if (msg) setTransferMessage(msg);
  };

  const counterOffer = (offerId: number | string, ask: number) => {
    const session = buildSession();
    const msg = session.counterOffer(offerId, ask);
    commitSession(session);
    if (msg) setTransferMessage(msg);
  };

  const toggleTransferList = (playerId: number | string) => {
    setClub(prev => {
      const listed = (prev.transferList || []).includes(playerId);
      return {
        ...prev,
        transferList: listed
          ? prev.transferList.filter(id => id !== playerId)
          : [...(prev.transferList || []), playerId]
      };
    });
  };

  const sellPlayer = (playerId: number | string, sellOnPct: number) => {
    const session = buildSession();
    const msg = session.sellPlayer(playerId, sellOnPct);
    commitSession(session);
    if (msg) setTransferMessage(msg);
  };

  const respondToAgentOffer = (accept: boolean) => {
    const session = buildSession();
    const msg = session.respondToAgentOffer(accept);
    commitSession(session);
    if (msg) setTransferMessage(msg);
  };

  const loanOutPlayer = (playerId: number | string, offer: { club: string; role: string; boost: number; wageShare: number }) => {
    const player = club.academy.find(p => p.id === playerId);
    if (!player || !offer) return;
    const check = canLoanOut(player);
    if (!check.allowed) {
      setTransferMessage(check.reason || '');
      return;
    }
    setClub(prev => ({
      ...prev,
      academy: prev.academy.map(p => p.id === playerId
        ? { ...p, loanedTo: offer.club, loanRole: offer.role, loanBoost: offer.boost, loanWageShare: offer.wageShare, hasBeenLoaned: true }
        : p)
    }));
    const role = ownLookup(LOAN_ROLES as Record<string, { label: string }>, offer.role)?.label.toLowerCase() || 'squad player';
    setTransferMessage(`${player.name} joins ${offer.club} on loan until the end of the season as a ${role}. They pay ${offer.wageShare}% of his wage.`);
  };

  const recallLoan = (playerId: number | string) => {
    const player = club.academy.find(p => p.id === playerId);
    if (!player?.loanedTo) return;
    setClub(prev => ({
      ...prev,
      academy: prev.academy.map(p => p.id === playerId ? { ...p, loanedTo: null, loanRole: null, loanBoost: null, loanWageShare: null } : p)
    }));
    setTransferMessage(`${player.name} is recalled from ${player.loanedTo}.`);
  };

  // ---------- Contracts ----------

  const offerContract = (playerId: number | string, wage: number, years: number, isAcademy: boolean, terms: { signingFee: number; releaseClause: number }) => {
    const session = buildSession();
    const res = session.offerContract(playerId, wage, years, isAcademy, terms);
    commitSession(session);
    if (res.message) setContractMessage(res.message);
    return res;
  };

  // ---------- Staff ----------

  const [staffMessage, setStaffMessage] = useState('');
  const staffAction = (method: 'hireStaff' | 'releaseStaff' | 'renewStaff' | 'sendStaffOnCourse') => (staffId: string | number) => {
    const session = buildSession();
    const msg = session[method](staffId);
    commitSession(session);
    if (msg) setStaffMessage(msg);
  };
  const hireStaff = staffAction('hireStaff');
  const fireStaff = staffAction('releaseStaff');
  const renewStaff = staffAction('renewStaff');
  const sendStaffOnCourse = staffAction('sendStaffOnCourse');

  // ---------- Recruitment & protection ----------

  const findRecruitTargets = () => {
    if (!canRecruitExternally(club)) return;
    const count = 3;
    const targets = Array.from({ length: count }, (_, i) => createRecruitmentTarget(playerIdCounter + i, club));
    setPlayerIdCounter(prev => prev + count);
    setWorld(prev => ({
      ...prev,
      recruitmentTargets: [...(prev.recruitmentTargets || []).filter(t => t.status === 'monitoring' || t.status === 'battle'), ...targets] as unknown as Array<Record<string, unknown>>
    }));
    setRecruitMessage(`${count} new external prospects identified by your youth scouts.`);
  };

  const handleRecruitAction = (targetPlayerId: number | string, actionId: string) => {
    const target = (world.recruitmentTargets || []).find(t => (t as { player?: Player }).player?.id === targetPlayerId);
    if (!target) return;
    const outcome = applyRecruitAction(target as unknown as Parameters<typeof applyRecruitAction>[0], actionId, club);
    if (outcome.cost && club.balance < outcome.cost) {
      setRecruitMessage('Not enough funds for that action.');
      return;
    }
    if (outcome.cost) {
      const cost = outcome.cost;
      setClub(prev => ({ ...prev, balance: prev.balance - cost }));
    }
    if (outcome.target.status === 'signed') {
      setClub(prev => ({ ...prev, academy: [...prev.academy, { ...outcome.target.player, scoutedLevel: 3, homegrown: true }] }));
      setWorld(prev => ({ ...prev, recruitmentTargets: prev.recruitmentTargets.filter(t => (t as { player?: Player }).player?.id !== targetPlayerId) }));
    } else {
      setWorld(prev => ({
        ...prev,
        recruitmentTargets: prev.recruitmentTargets.map(t => (t as { player?: Player }).player?.id === targetPlayerId ? (outcome.target as unknown as Record<string, unknown>) : t)
      }));
    }
    setRecruitMessage(outcome.message);
  };

  const handleProtectionAction = (playerId: number | string, actionId: string) => {
    const player = club.academy.find(p => p.id === playerId);
    if (!player) return;
    const hasMentor = hasStaff(club, 'mentor');
    const outcome = applyProtectionAction(player, actionId, {
      hasMentor,
      week,
      season,
      mentorId: 'club-mentor',
      mentorMultiplier: mentorActionMultiplier(club),
      wonderkidSlotsAvailable: wonderkidSlots(club) - wonderkidCount(club.academy)
    });
    if (!outcome.success) {
      setRecruitMessage(outcome.message);
      return;
    }
    if (outcome.cost && club.balance < outcome.cost) {
      setRecruitMessage('Not enough funds for that action.');
      return;
    }
    setClub(prev => ({
      ...prev,
      balance: prev.balance - (outcome.cost || 0),
      academy: prev.academy.map(p => p.id === playerId ? outcome.player : p)
    }));
    setRecruitMessage(`${player.name}: ${outcome.message}`);
  };

  // ---------- Inbox ----------

  const handleInboxAction = (item: { id: string | number }, actionId: string) => {
    const outcome = applyInboxAction(club, world, item as unknown as Parameters<typeof applyInboxAction>[2], actionId);
    setClub(outcome.club);
    setWorld(outcome.world);
    setInboxMessage(outcome.message || '');
  };

  // ---------- Finances / facilities ----------

  const acceptSponsor = (offerId: string | number) => {
    const offer = (world.sponsorOffers || []).find(o => o.id === offerId);
    if (!offer) return;
    setClub(prev => ({ ...prev, sponsorDeal: { name: offer.name, weekly: offer.weekly, expiresSeason: season + offer.seasons } }));
    setWorld(prev => ({ ...prev, sponsorOffers: null }));
  };

  const expandStadium = () => {
    const cost = stadiumExpansionCost(club.stadium.capacity);
    const seats = stadiumExpansionSeats(club.stadium.capacity);
    if (club.balance < cost || world.stadiumUpgrade) return;
    const blocked = buildSession().spendingBlock('upgrade', cost);
    if (blocked) { setSaveMessage(blocked); return; }
    setClub(prev => ({ ...prev, balance: prev.balance - cost }));
    setWorld(prev => ({ ...prev, stadiumUpgrade: { seats, weeksLeft: 8 } }));
  };

  const upgradeAcademy = () => {
    const nextLevel = ACADEMY_LEVELS[club.academyLevel];
    if (!nextLevel || club.balance < nextLevel.cost || world.academyUpgrade) return;
    const blocked = buildSession().spendingBlock('upgrade', nextLevel.cost);
    if (blocked) { setSaveMessage(blocked); return; }
    setClub(prev => ({ ...prev, balance: prev.balance - nextLevel.cost }));
    setWorld(prev => ({ ...prev, academyUpgrade: { targetLevel: nextLevel.level, weeksLeft: nextLevel.upgradeWeeks } }));
  };

  const updateTactics = (field: string, value: unknown) => {
    setClub(prev => {
      if (field === 'formation') {
        const nextFormation = String(value);
        const prevLineup = prev.tactics?.lineup;
        const hadManualLineup = Array.isArray(prevLineup) && prevLineup.length === lineupSize(prev.tactics.formation) && prevLineup.some(id => id !== null);
        const nextLineup = hadManualLineup
          ? remapLineupForFormation(prevLineup, prev.tactics.formation, nextFormation, prev.squad)
          : [];
        return { ...prev, tactics: { ...prev.tactics, formation: nextFormation, lineup: nextLineup } };
      }
      return { ...prev, tactics: { ...prev.tactics, [field]: value } };
    });
  };

  const updateDna = (field: string, value: unknown) => {
    setClub(prev => ({
      ...prev,
      dna: {
        academyFocus: prev.dna?.academyFocus ?? 50,
        attackingStyle: prev.dna?.attackingStyle ?? 50,
        type: prev.dna?.type ?? 'technique',
        ...prev.dna,
        [field]: value
      }
    }));
  };

  // ---------- Youth tactics ----------

  const updateYouthTactics = (groupId: string, field: string, value: unknown) => {
    setClub(prev => {
      const groupTactics = prev.youthTactics?.[groupId] || { formation: '4-3-3', lineup: [] };
      if (field === 'formation') {
        const nextFormation = String(value);
        const hadManualLineup = Array.isArray(groupTactics.lineup) && groupTactics.lineup.length === lineupSize(groupTactics.formation) && groupTactics.lineup.some(id => id !== null);
        const squad = (splitAcademyByAgeGroup(prev.academy) as Record<string, Player[]>)[groupId.toUpperCase()] || [];
        const nextLineup = hadManualLineup
          ? remapLineupForFormation(groupTactics.lineup, groupTactics.formation, nextFormation, squad)
          : [];
        return { ...prev, youthTactics: { ...prev.youthTactics, [groupId]: { ...groupTactics, formation: nextFormation, lineup: nextLineup } } };
      }
      return { ...prev, youthTactics: { ...prev.youthTactics, [groupId]: { ...groupTactics, [field]: value } } };
    });
  };

  // Watches this week's fixture for one youth age group in full/highlights
  // mode; the result is cached in world.youth so the weekly tick reuses it.
  const previewYouthMatch = (groupId: string) => {
    const result = previewYouthFixture(
      groupId,
      club.academy,
      world.youth as unknown as Parameters<typeof previewYouthFixture>[2],
      week,
      club.youthTactics || {},
      difficultyConfig(world).aiStrength
    );
    if ('error' in result) {
      return { error: result.error };
    }
    setWorld(prev => ({ ...prev, youth: result.youth as unknown as Record<string, unknown> }));
    return result;
  };

  // ---------- Training ----------

  const setTrainingFocus = (playerId: number | string, focus: string | null) => {
    const update = (p: Player) => p.id === playerId ? { ...p, trainingFocus: focus } : p;
    setClub(prev => ({ ...prev, squad: prev.squad.map(update), academy: prev.academy.map(update) }));
  };

  const setMentor = (playerId: number | string, mentorId: number | string | null) => {
    const update = (p: Player) => p.id === playerId ? { ...p, mentorId } : p;
    setClub(prev => ({ ...prev, squad: prev.squad.map(update), academy: prev.academy.map(update) }));
  };

  const upgradeFacility = (facilityKey: string) => {
    const currentLevel = club.facilities[facilityKey];
    const costMultiplier = club.hardcoreRules?.expensiveFacilityUpgrades ? 150000 : 75000;
    const cost = currentLevel * costMultiplier;
    if (club.balance < cost || currentLevel >= 5 || world.facilityUpgrade) return;
    const blocked = buildSession().spendingBlock('upgrade', cost);
    if (blocked) { setSaveMessage(blocked); return; }
    const targetLevel = currentLevel + 1;
    setClub(prev => ({ ...prev, balance: prev.balance - cost }));
    setWorld(prev => ({
      ...prev,
      facilityUpgrade: { facilityKey, targetLevel, weeksLeft: facilityUpgradeWeeks(facilityKey, targetLevel) }
    }));
  };

  // Club colours tint the whole game while a save is open; the home screen stays neutral.
  useEffect(() => {
    applyClubTheme(gameStarted ? club.identity || {} : null);
    return () => applyClubTheme(null);
  }, [gameStarted, club.identity]);

  const [managerMessage, setManagerMessage] = useState('');
  const enrolLicenceCourse = () => {
    const manager = normalizeManager(club.manager, club.managerName);
    const target = nextLicence(manager.licence);
    const fee = LICENCES[manager.licence].courseFee;
    if (!target || manager.course) return;
    if (club.balance < fee) { setManagerMessage('The club cannot afford the course fee.'); return; }
    const blocked = buildSession().spendingBlock('upgrade', fee);
    if (blocked) { setManagerMessage(blocked); return; }
    setClub(prev => ({
      ...prev,
      balance: prev.balance - fee,
      manager: { ...normalizeManager(prev.manager, prev.managerName), course: { target, season } }
    }));
    setManagerMessage(`Enrolled on the ${LICENCES[target].name}. You qualify at the end of season ${season}.`);
  };

  const updateClubName = (name: string) => {
    const renamed = renamePlayerClub(club, world, schedule, name);
    if (renamed.error) return { ok: false, message: renamed.error };
    setClub(renamed.club);
    setWorld(renamed.world);
    setSchedule(renamed.schedule);
    return { ok: true, message: `Club renamed to ${renamed.club.name}.` };
  };

  const currentSession = buildSession();
  const allPlayerFixtures = currentSession.playerFixtures();
  const thisWeekFixture = allPlayerFixtures.find(f => f.week === week && !f.played)
    || allPlayerFixtures.find(f => f.week === week)
    || null;
  const currentWeekMatch = thisWeekFixture ? fixtureMatch(thisWeekFixture, club) : null;
  const currentDayPlan = getDayPlan(day);
  const todaysTasks = getEffectiveTasksForDay(day, club.gameMode);
  const dueUnplayedFixture = currentSession.dueUnplayedFixture();
  // Every mandatory screen for today has been visited. Used as the auto-advance
  // gate right after a match (the match itself is already played by then).
  const todaysTasksVisited = todaysTasks.every(task => completedTaskIds.has(task.id));
  // The Matchday "play-match" task is only truly complete once the due fixture
  // has actually been played, not merely by opening the screen.
  const matchdayBlocked = todaysTasks.some(t => t.id === 'play-match') && !!dueUnplayedFixture;
  const allTodaysTasksComplete = (Boolean(settings.advisoryTasks) || todaysTasksVisited) && !matchdayBlocked;
  const effectiveCompletedTaskIds = matchdayBlocked && completedTaskIds.has('play-match')
    ? new Set([...completedTaskIds].filter(id => id !== 'play-match'))
    : completedTaskIds;
  const unreadInbox = (world.inbox || []).filter(i => !i.read || (Array.isArray(i.actions) && i.actions.length > 0 && !i.resolved)).length;
  const financesPreview = computeWeeklyFinances(club, world, { incomeMultiplier: difficultyIncomeMultiplier(difficultyConfig(world)) });

  const allComparablePlayers = comparablePlayers({ club, scoutReports, transferTargets, world });
  const comparePlayers = compareIds
    .map(id => allComparablePlayers.find(p => p.id === id))
    .filter((p): p is Player => Boolean(p));

  const playerSchedule = schedule.map(w => {
    if (!w.matches) return { week: w.week, opponent: null, played: false, result: null };
    const match = w.matches.find(m => isPlayerFixtureTeam(m, 'home', club) || isPlayerFixtureTeam(m, 'away', club));
    const isHome = match ? isPlayerFixtureTeam(match, 'home', club) : true;
    return {
      week: w.week,
      opponent: match ? (isHome ? match.away : match.home) : null,
      played: match ? match.played : false,
      result: match && match.played ? `${match.homeGoals} - ${match.awayGoals}` : null,
      isHome,
      homeGoals: match ? match.homeGoals : null,
      awayGoals: match ? match.awayGoals : null
    };
  });

  // Thursday's "Opponent Analysis" activity in Tactics.
  const upcomingOpponentClub = currentWeekMatch && !currentWeekMatch.played
    ? (() => {
        const opponent = world.aiClubs.find(c => c.name === currentWeekMatch.opponent);
        return opponent ? {
          ...opponent,
          strength: opponentStrengthEstimate(scaleAiStrength(opponent.strength, difficultyConfig(world)), club)
        } : null;
      })()
    : null;

  // Real recent-form data for the Dashboard (most recent result first).
  const recentForm = playerSchedule
    .filter(m => m.played && m.result)
    .slice(-5)
    .reverse()
    .map(m => {
      const ourGoals = (m.isHome ? m.homeGoals : m.awayGoals) ?? 0;
      const theirGoals = (m.isHome ? m.awayGoals : m.homeGoals) ?? 0;
      if (ourGoals > theirGoals) return 'W';
      if (ourGoals < theirGoals) return 'L';
      return 'D';
    });

  if (!gameStarted) {
    const latestSave = savedGames.length > 0
      ? [...savedGames].sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime())[0]
      : null;

    return (
      <div id="home-screen">
        <div className="home-title-container">
          <span className="home-subtitle">Football Academy Simulator</span>
          <h1>Dynasty Academy Manager</h1>
          <div className="home-title-divider">
            <span className="divider-line"></span>
            <span className="divider-ball">●</span>
            <span className="divider-line"></span>
          </div>
        </div>
        {homeMode === 'menu' && (
          <div className="home-menu">
            <button className="home-menu-button" onClick={() => setHomeMode('load')}>
              Load Save
            </button>
            <button className="home-menu-button" onClick={continueLatestSave} disabled={!latestSave}>
              Continue Save
            </button>
            <button className="home-menu-button primary" onClick={() => setHomeMode('new')}>
              Start New Save
            </button>
          </div>
        )}

        {homeMode === 'load' && (
          <div className="home-panel">
            <div className="home-panel-header">
              <h2>Choose Save</h2>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                <label className="text-button" style={{ cursor: 'pointer' }}>
                  Import Save
                  <input
                    type="file"
                    accept=".json,application/json"
                    style={{ display: 'none' }}
                    onChange={event => { importSavedGame(event.target.files?.[0]); event.target.value = ''; }}
                  />
                </label>
                <button className="text-button" onClick={() => setHomeMode('menu')}>Back</button>
              </div>
            </div>
            <div className="save-list">
              {savedGames.length === 0 && (
                <p style={{ color: 'var(--text-secondary)', padding: '12px' }}>No saves yet. Start a new save or import one.</p>
              )}
              {savedGames.map(save => {
                const summary = save.summary || {};
                const leagueName = typeof summary.tier === 'number' ? LEAGUE_TIERS[summary.tier - 1]?.name : null;
                return (
                  <div key={save.id} className="save-slot">
                    <button className="save-slot-load" onClick={() => loadSavedGame(save.id)}>
                      <strong>{save.slotName}</strong>
                      <span>
                        {save.clubName || 'Unknown Club'}
                        {summary.mode ? ` • ${getModeLabel(summary.mode)}` : ''}
                      </span>
                      <small>
                        Season {summary.season ?? 1}, Week {summary.week ?? 1}
                        {leagueName ? ` • ${leagueName}` : ''}
                        {typeof summary.leaguePosition === 'number' ? ` • Pos #${summary.leaguePosition}` : ''}
                        {typeof summary.managerRep === 'number' ? ` • Rep ${summary.managerRep}` : ''}
                        {typeof summary.balance === 'number' ? ` • $${summary.balance.toLocaleString()}` : ''}
                        {typeof summary.academyLevel === 'number' ? ` • Academy Lv ${summary.academyLevel}` : ''}
                      </small>
                      <small>{new Date(save.savedAt).toLocaleString()}</small>
                    </button>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <button className="text-button" onClick={() => renameSavedGame(save.id)}>Rename</button>
                      <button className="text-button" onClick={() => duplicateSavedGame(save.id)}>Copy</button>
                      <button className="text-button" onClick={() => exportSavedGame(save.id)}>Export</button>
                      <button className="save-delete-button" onClick={() => deleteSavedGame(save.id)}>Delete</button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {homeMode === 'new' && (
          <Suspense fallback={<div className="home-panel" role="status" style={{ color: 'var(--text-secondary)' }}>Loading…</div>}>
            <NewSaveWizard
              form={newSaveForm}
              onChange={setNewSaveForm}
              onCreate={startNewSave}
              onBack={() => setHomeMode('menu')}
            />
          </Suspense>
        )}
      </div>
    );
  }

  if (world.gameOver) {
    return (
      <div id="home-screen">
        <h1>Career Over</h1>
        <div className="home-panel" style={{ maxWidth: '560px' }}>
          <p style={{ lineHeight: 1.6, marginBottom: '24px' }}>{world.gameOver}</p>
          <button className="home-menu-button primary" onClick={returnHome}>Back to Main Menu</button>
        </div>
      </div>
    );
  }

  return (
    <div id="app">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <Sidebar
        activeView={view}
        clubName={club.name}
        clubIdentity={club.identity}
        gameMode={club.gameMode}
        availableViews={getAvailableViews(club.gameMode)}
        unreadCount={unreadInbox}
        onNavigate={navigateToView}
        onOpenCalendar={() => setShowCalendarModal(true)}
        onOpenSearch={() => setShowQuickSearch(true)}
        onOpenGuide={() => setShowModeGuide(true)}
        onReturnHome={returnHome}
        onSaveGame={() => saveGame()}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <main id="main-content" className={settings.compactTables ? 'compact-tables' : ''}>
        <div className="mobile-header-bar">
          <button
            className="text-button"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '7px 12px' }}
            aria-expanded={mobileSidebarOpen}
            aria-controls="sidebar"
            onClick={() => setMobileSidebarOpen(prev => !prev)}
          >
            <Icon name="menu" size={16} /> Menu
          </button>
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '0.95rem', color: 'var(--paper)', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <Crest identity={club.identity} clubName={club.name} size={22} />{club.name}
          </span>
        </div>

        <header className="topbar">
          <div className="topbar-left">
            <div className="manager-profile">
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '4px' }}>
                  {getModeLabel(club.gameMode)} • {getLeagueTier(world.playerTier).name} • Rep {world.managerRep ?? 40}
                </p>
                <p style={{ fontWeight: 800, fontSize: '1.25rem' }}>{club.managerName || 'Academy Director'}</p>
                {club.manager && (
                  <p className="manager-meta">
                    {ownLookup(COACHING_STYLES, club.manager.coachingStyle)?.name || 'Manager'} • {ownLookup(LICENCES, club.manager.licence)?.name || 'No licence'} • {club.manager.nationality} • Age {club.manager.age}
                  </p>
                )}
            </div>
          </div>
            <div className="topbar-actions">
                {saveMessage && <p className="save-message">{saveMessage}</p>}
                <div className="budget-badge date-badge">
                  <span>Season {season}</span>
                  <strong>W{week} • {currentDayPlan.name.slice(0, 3)}</strong>
                </div>
                <div className="topbar-advance-wrap">
                  <button
                    className="topbar-button accent"
                    onClick={handleAdvanceDay}
                    disabled={!allTodaysTasksComplete}
                    title={allTodaysTasksComplete ? undefined : (matchdayBlocked ? `Play your fixture vs ${dueUnplayedFixture?.opponent} first` : `Complete today's tasks first (${todaysTasks.filter(t => !effectiveCompletedTaskIds.has(t.id)).length} remaining)`)}
                  >
                    Advance Day
                  </button>
                  {!allTodaysTasksComplete && (
                    <span className="topbar-advance-hint">
                      {matchdayBlocked
                        ? `Play vs ${dueUnplayedFixture?.opponent} first`
                        : `${todaysTasks.filter(t => !effectiveCompletedTaskIds.has(t.id)).length} task(s) left`}
                    </span>
                  )}
                </div>
                <div className="budget-badge">
                  <span>Budget</span>
                  <strong>${club.balance.toLocaleString()}</strong>
                </div>
            </div>
        </header>

        <Suspense fallback={<div className="card" role="status" style={{ color: 'var(--text-secondary)' }}>Loading…</div>}>
        {view === 'dashboard' && <Dashboard club={club} world={world} schedule={schedule} playerSchedule={playerSchedule as unknown as Parameters<typeof Dashboard>[0]['playerSchedule']} season={season} nextMatch={currentWeekMatch as unknown as Parameters<typeof Dashboard>[0]['nextMatch']} week={week} day={day} dayPlan={currentDayPlan} tasks={todaysTasks} completedTaskIds={effectiveCompletedTaskIds} advisoryTasks={Boolean(settings.advisoryTasks)} recentForm={recentForm} scoutReportsCount={scoutReports.length} onNavigate={navigateToView} onPlayerClick={setSelectedPlayer} />}
        {view === 'inbox' && <Inbox inbox={world.inbox as unknown as Parameters<typeof Inbox>[0]['inbox']} onAction={handleInboxAction} message={inboxMessage} />}
        {view === 'squad' && <Squad squad={club.squad} onPlayerClick={setSelectedPlayer} compareIds={compareIds} onToggleCompare={toggleCompareSelection} />}
        {view === 'registration' && (
          <Registration
            club={club}
            world={world}
            season={season}
            week={week}
            onSetRegistered={handleSetRegistered}
            onAutoRegister={handleAutoRegister}
            onConfirmRegistration={handleConfirmRegistration}
            onPlayerClick={setSelectedPlayer}
          />
        )}
        {view === 'academy' && <Academy academy={club.academy} week={week} onPlayerClick={setSelectedPlayer} onPromote={promotePlayer} onDecideYouth={handleDecideYouth} compareIds={compareIds} onToggleCompare={toggleCompareSelection} />}
        {view === 'youth-competitions' && (
          <YouthCompetitions
            youth={world.youth as unknown as Parameters<typeof YouthCompetitions>[0]['youth']}
            academy={club.academy}
            clubName={club.name}
            week={week}
            youthTactics={club.youthTactics || defaultYouthTactics()}
            onYouthTacticsChange={updateYouthTactics}
            onPreviewMatch={previewYouthMatch as unknown as Parameters<typeof YouthCompetitions>[0]['onPreviewMatch']}
            onPlayerClick={setSelectedPlayer}
          />
        )}
        {view === 'recruitment' && (
          <Recruitment
            club={club}
            targets={(world.recruitmentTargets || []) as unknown as Parameters<typeof Recruitment>[0]['targets']}
            onFindTargets={findRecruitTargets}
            onRecruitAction={handleRecruitAction}
            onProtectionAction={handleProtectionAction}
            onPlayerClick={setSelectedPlayer}
            hasMentor={hasStaff(club, 'mentor')}
            message={recruitMessage}
          />
        )}
        {view === 'league' && <League schedule={schedule} clubName={club.name} currentWeek={week} leagueName={getLeagueTier(world.playerTier).name} world={world} season={season} />}
        {view === 'competitions' && <Competitions world={world} clubName={club.name} />}
        {view === 'scouting' && <Scouting reports={scoutReports as unknown as Parameters<typeof Scouting>[0]['reports']} onGenerateReports={generateScoutReports} onShortlist={addScoutTarget} onDismiss={dismissScoutedPlayer} transferTargets={transferTargets} recruitmentTargets={(world.recruitmentTargets || []) as unknown as Parameters<typeof Scouting>[0]['recruitmentTargets']} staffRevealLevel={scoutRevealLevel(club)} onPlayerClick={setSelectedPlayer} missions={(world.scoutMissions || []) as unknown as Parameters<typeof Scouting>[0]['missions']} onStartMission={startScoutMission} missionMessage={scoutMissionMessage} balance={club.balance} />}
        {view === 'shortlist' && <Shortlist targets={transferTargets as unknown as Parameters<typeof Shortlist>[0]['targets']} balance={club.balance} week={week} onBid={bidOnTarget} onDismiss={dismissScoutedPlayer} staffRevealLevel={scoutRevealLevel(club)} onPlayerClick={setSelectedPlayer} />}
        {view === 'tactics' && <Tactics club={club} dna={club.dna!} squad={club.squad} tactics={club.tactics || DEFAULT_TACTICS} opponent={upcomingOpponentClub} onChange={updateTactics} onDnaChange={updateDna} allowDnaManagement={hasDynastyScope(club.gameMode)} onPlayerClick={setSelectedPlayer} />}
        {view === 'training' && (
          <Training
            club={club}
            onSetFocus={setTrainingFocus}
            onSetMentor={setMentor}
            onPlayerClick={setSelectedPlayer}
            mentors={(club.staffList || []).filter(s => s.role === 'mentor' && s.id !== undefined).map(s => ({ id: s.id!, name: s.name }))}
          />
        )}
        {view === 'matchday' && (
          liveMatchActive && liveMatchRef.current ? (
            <LiveMatch live={liveMatchRef.current as unknown as Parameters<typeof LiveMatch>[0]['live']} onFinish={finishLiveMatch} />
          ) : (
            <Matchday club={club} nextMatch={currentWeekMatch as unknown as Parameters<typeof Matchday>[0]['nextMatch']} week={week} day={day} season={season} schedule={playerSchedule as unknown as Parameters<typeof Matchday>[0]['schedule']} onPlayMatch={startMatchday} autoAdvance={settings.autoAdvanceAfterMatch} lastReport={lastMatchReport as unknown as Parameters<typeof Matchday>[0]['lastReport']} />
          )
        )}
        {view === 'transfers' && (
          <Transfers
            club={club}
            balance={club.balance}
            week={week}
            incomingOffers={(world.incomingOffers || []) as unknown as Parameters<typeof Transfers>[0]['incomingOffers']}
            onRespondOffer={respondToOffer}
            onCounterOffer={counterOffer}
            transferList={club.transferList || []}
            onToggleList={toggleTransferList}
            onSellPlayer={sellPlayer}
            sellOnClauses={(world.sellOnClauses || []) as unknown as Parameters<typeof Transfers>[0]['sellOnClauses']}
            world={world}
            agentOffer={world.agentOffer as unknown as Parameters<typeof Transfers>[0]['agentOffer']}
            onAgentOfferResponse={respondToAgentOffer}
            onLoanOut={loanOutPlayer}
            onRecallLoan={recallLoan}
            season={season}
            onBuyBack={handleActivateBuyBack}
            onSignFreeAgent={handleSignFreeAgent}
            onPlayerClick={setSelectedPlayer}
            message={transferMessage}
          />
        )}
        {view === 'contracts' && <Contracts club={club} world={world} season={season} week={week} onOffer={offerContract} onPlayerClick={setSelectedPlayer} message={contractMessage} />}
        {view === 'staff' && <StaffScreen club={club} season={season} staffMarket={world.staffMarket || []} onHire={hireStaff} onFire={fireStaff} onRenew={renewStaff} onCourse={sendStaffOnCourse} message={staffMessage} />}
        {view === 'coaching' && <CoachingScreen club={club} season={season} staffMarket={world.staffMarket || []} onHire={hireStaff} onFire={fireStaff} onRenew={renewStaff} onCourse={sendStaffOnCourse} message={staffMessage} />}
        {view === 'finances' && <Finances club={club} world={world} week={week} season={season} finances={world.weeklyReport?.finance || financesPreview} onAcceptSponsor={acceptSponsor} onExpandStadium={expandStadium} />}
        {view === 'analytics' && <Analytics club={club} schedule={playerSchedule as unknown as Parameters<typeof Analytics>[0]['schedule']} weeklyWageBill={calculateWageBill()} report={world.weeklyReport as unknown as Parameters<typeof Analytics>[0]['report']} onPlayerClick={setSelectedPlayer} />}
        {view === 'facilities' && (
          <Facilities
            facilities={club.facilities}
            balance={club.balance}
            costMultiplier={club.hardcoreRules?.expensiveFacilityUpgrades ? 150000 : 75000}
            onUpgrade={upgradeFacility}
            academyLevel={club.academyLevel || 1}
            academyUpgrade={world.academyUpgrade}
            onUpgradeAcademy={upgradeAcademy}
            facilityUpgrade={world.facilityUpgrade}
          />
        )}
        {view === 'legacy' && <Legacy world={world} club={club} onPlayerClick={setSelectedPlayer} />}
        {view === 'map' && <MapScreen club={club} world={world as unknown as Parameters<typeof MapScreen>[0]['world']} scoutReports={scoutReports} onNavigate={navigateToView} onPlayerClick={(p) => setSelectedPlayer(p as Player)} />}
        {view === 'manager' && <ManagerScreen club={club} season={season} managerRep={world.managerRep ?? 40} onEnrol={enrolLicenceCourse} message={managerMessage} />}
        {view === 'settings' && <Settings clubName={club.name} gameMode={club.gameMode} difficulty={world.difficulty} settings={settings} onClubNameChange={updateClubName} onSettingsChange={setSettings} />}
        </Suspense>
      </main>

      {compareIds.length > 0 && !showCompareModal && (
        <div className="compare-bar">
          {comparePlayers.map(p => (
            <div key={p.id} className="compare-bar-chip">
              <span>{p.name}</span>
              <button onClick={() => removeFromCompare(p.id)} title="Remove" aria-label={`Remove ${p.name} from comparison`}>&times;</button>
            </div>
          ))}
          <button
            className="compare-bar-btn primary"
            disabled={compareIds.length < 2}
            onClick={() => setShowCompareModal(true)}
          >
            Compare ({compareIds.length})
          </button>
          <button className="compare-bar-btn secondary" onClick={clearCompareSelection}>Clear</button>
        </div>
      )}

      <Suspense fallback={null}>
        {selectedPlayer && (
          <PlayerModal
            player={selectedPlayer}
            origin={gameStarted ? originLabel(selectedPlayer, club, world) : null}
            onClose={() => setSelectedPlayer(null)}
            isInCompare={compareIds.includes(selectedPlayer.id)}
            onToggleCompare={toggleCompareSelection}
          />
        )}
        {showCompareModal && (
          <PlayerCompareModal
            players={comparePlayers}
            onClose={() => setShowCompareModal(false)}
            onRemove={removeFromCompare}
          />
        )}
        {showCalendarModal && (
          <CalendarModal
            show={showCalendarModal}
            onClose={() => setShowCalendarModal(false)}
            schedule={schedule}
            fixtures={allPlayerFixtures}
            deadlines={[
              ...(world.academyUpgrade ? [{ week: week + world.academyUpgrade.weeksLeft, day: 7, label: `Academy Lv ${world.academyUpgrade.targetLevel}`, kind: 'upgrade' as const }] : []),
              ...(world.facilityUpgrade ? [{ week: week + world.facilityUpgrade.weeksLeft, day: 7, label: `Facility upgrade done`, kind: 'upgrade' as const }] : []),
              ...(world.stadiumUpgrade ? [{ week: week + world.stadiumUpgrade.weeksLeft, day: 7, label: `Stadium +${world.stadiumUpgrade.seats}`, kind: 'upgrade' as const }] : []),
              ...((world.scoutMissions || []) as Array<{ country?: string; weeksRemaining?: number }>).map(m => ({
                week: week + (m.weeksRemaining ?? 1),
                day: 7,
                label: `Scout report: ${m.country ? scoutCountryName(m.country) : 'Abroad'}`,
                kind: 'scouting' as const
              }))
            ]}
            clubName={club.name}
            clubId={club.id}
            currentWeek={week}
            currentDay={day}
            season={season}
          />
        )}
        {showQuickSearch && (
          <QuickSearchModal
            club={club}
            availableViews={getAvailableViews(club.gameMode)}
            scoutReports={scoutReports}
            transferTargets={transferTargets}
            staffRevealLevel={scoutRevealLevel(club)}
            onNavigate={navigateToView}
            onSelectPlayer={setSelectedPlayer}
            onClose={() => setShowQuickSearch(false)}
          />
        )}
        {showModeGuide && (
          <ModeGuideModal
            gameMode={club.gameMode}
            onClose={() => setShowModeGuide(false)}
          />
        )}
      </Suspense>
    </div>
  );
}

export default App;
