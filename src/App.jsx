import React, { useState, useEffect, useCallback, useRef } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import Squad from './components/Squad';
import Academy from './components/Academy';
import League from './components/League';
import PlayerModal from './components/PlayerModal';
import PlayerCompareModal from './components/PlayerCompareModal';
import Scouting from './components/Scouting';
import Shortlist from './components/Shortlist';
import Tactics from './components/Tactics';
import Matchday from './components/Matchday';
import LiveMatch from './components/LiveMatch';
import Transfers from './components/Transfers';
import Analytics from './components/Analytics';
import Facilities from './components/Facilities';
import Settings from './components/Settings';
import Finances from './components/Finances';
import Inbox from './components/Inbox';
import Training from './components/Training';
import Contracts from './components/Contracts';
import StaffScreen from './components/StaffScreen';
import Recruitment from './components/Recruitment';
import YouthCompetitions from './components/YouthCompetitions';
import Competitions from './components/Competitions';
import Legacy from './components/Legacy';
import CalendarModal from './components/CalendarModal';
import { generateRandomPlayer, isDefender, isGoalkeeper, marketValue, wageDemand } from './logic/player';
import { MatchEngine } from './logic/match';
import { createWorld, migrateGameState, processWeeklyTick, processSeasonEnd, applyInboxAction, difficultyConfig } from './logic/engine';
import { teamsForTier, clubStrength, tableFromSchedule, sortTable, cupRoundThisWeek, playerCupTie, simulateCupRound } from './logic/league';
import { LEAGUE_TIERS, ACADEMY_LEVELS, DIFFICULTIES, DNA_TYPES, DEFAULT_TACTICS, PLAYING_STYLES, FORMATIONS, defaultYouthTactics, defaultFacilities as createDefaultFacilities } from './logic/constants';
import { evaluateBid, playerAcceptsMove, evaluateContractOffer, canLoanOut, loanDestination, isTransferWindowOpen, settlingInMorale } from './logic/transfers';
import { createRecruitmentTarget, applyRecruitAction, applyProtectionAction, canRecruitExternally } from './logic/recruitment';
import { computeWeeklyFinances, boardConfidenceDelta, stadiumExpansionCost, stadiumExpansionSeats } from './logic/economy';
import { scoutRevealLevel, hasStaff, staffTraitBonus } from './logic/staff';
import { progressScouting } from './logic/scouting';
import { lineupSize, remapLineupForFormation } from './logic/lineup';
import { previewYouthFixture, splitAcademyByAgeGroup } from './logic/youth';
import { getDateForWeekAndDay } from './logic/dateUtils';
import { makeInboxItem } from './logic/events';
import { pick } from './logic/rng';
import './App.css';

const LEGACY_SAVE_KEY = 'dynasty-academy-save';
const SAVE_LIST_KEY = 'dynasty-academy-saves';

const GAME_MODES = {
  COACH: 'coach',
  MANAGER: 'manager',
  FOUNDER: 'founder',
  DYNASTY: 'dynasty'
};

const COACH_MODE_VIEWS = ['dashboard', 'inbox', 'squad', 'league', 'tactics', 'training', 'matchday', 'analytics', 'settings'];
const MANAGER_MODE_VIEWS = [
  'dashboard', 'inbox', 'squad', 'tactics', 'training', 'league', 'competitions', 'matchday',
  'academy', 'youth-competitions', 'recruitment', 'scouting', 'shortlist', 'transfers', 'contracts', 'staff',
  'finances', 'facilities', 'analytics', 'legacy', 'settings'
];

const ALL_VIEWS = [
  'dashboard', 'inbox', 'squad', 'league', 'tactics', 'training', 'matchday', 'analytics', 'settings',
  'competitions', 'academy', 'youth-competitions', 'recruitment', 'scouting', 'shortlist', 'transfers', 'contracts',
  'staff', 'finances', 'facilities', 'legacy'
];

const getAvailableViews = (gameMode) => {
  if (gameMode === GAME_MODES.COACH) return COACH_MODE_VIEWS;
  if (gameMode === GAME_MODES.MANAGER) return MANAGER_MODE_VIEWS;
  return null;
};

const getSafeView = (targetView, gameMode) => {
  if (!ALL_VIEWS.includes(targetView)) return 'dashboard';
  const availableViews = getAvailableViews(gameMode);
  if (!availableViews || availableViews.includes(targetView)) return targetView;
  return 'dashboard';
};

const getModeLabel = (gameMode) => {
  if (gameMode === GAME_MODES.COACH) return 'Coach Mode';
  if (gameMode === GAME_MODES.MANAGER) return 'Manager Mode';
  if (gameMode === GAME_MODES.FOUNDER) return 'Founder Mode';
  return 'Dynasty Mode';
};

const createDefaultSettings = (gameMode = GAME_MODES.DYNASTY) => ({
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

const getDayPlan = (day) => WEEKLY_GAMEPLAY_LOOP.find(item => item.day === day) || WEEKLY_GAMEPLAY_LOOP[0];

const FALLBACK_TASK = { id: 'coach-default', title: 'Match Preparation', description: 'Review the squad and tune attacking style before matchday.', view: 'tactics', action: 'Review Tactics' };

// The mandatory task list for a given day, filtered to whatever the current
// game mode can actually reach. Falls back to a single default task so a
// restricted mode is never left with nothing to do (and nothing to block on).
const getEffectiveTasksForDay = (day, gameMode) => {
  const plan = getDayPlan(day);
  const rawActivities = plan?.activities || [];
  const availableViewsForMode = getAvailableViews(gameMode);
  const filtered = availableViewsForMode
    ? rawActivities.filter(activity => availableViewsForMode.includes(activity.view))
    : rawActivities;
  return filtered.length > 0 ? filtered : [FALLBACK_TASK];
};

// A task is satisfied the moment you visit the screen it points to, so
// starting a new day on a screen that's already today's task doesn't force
// a redundant click.
const initialCompletedTaskIds = (day, gameMode, currentView) => {
  const tasks = getEffectiveTasksForDay(day, gameMode);
  return new Set(tasks.filter(task => task.view === currentView).map(task => task.id));
};

const defaultNewSaveForm = {
  slotName: 'New Dynasty',
  gameMode: GAME_MODES.DYNASTY,
  clubName: 'Dynasty FC',
  managerName: 'Academy Director',
  stadiumName: 'Dynasty Arena',
  startingBudget: 1000000,
  academyFocus: 80,
  attackingStyle: 65,
  difficulty: 'academy-director',
  dnaType: 'technique'
};

const readSavedGames = () => {
  try {
    const saves = JSON.parse(localStorage.getItem(SAVE_LIST_KEY) || '[]');
    if (Array.isArray(saves)) return saves;
  } catch {
    localStorage.removeItem(SAVE_LIST_KEY);
  }

  const legacySave = localStorage.getItem(LEGACY_SAVE_KEY);
  if (!legacySave) return [];

  try {
    const saveData = JSON.parse(legacySave);
    const migratedSave = {
      id: 'legacy-save',
      slotName: saveData.club?.name || 'Legacy Save',
      savedAt: new Date().toISOString(),
      data: saveData
    };
    localStorage.setItem(SAVE_LIST_KEY, JSON.stringify([migratedSave]));
    localStorage.removeItem(LEGACY_SAVE_KEY);
    return [migratedSave];
  } catch {
    localStorage.removeItem(LEGACY_SAVE_KEY);
    return [];
  }
};

function App() {
  const [gameStarted, setGameStarted] = useState(false);
  const [savedGames, setSavedGames] = useState(readSavedGames);
  const [activeSaveId, setActiveSaveId] = useState(null);
  const [homeMode, setHomeMode] = useState('menu');
  const [newSaveForm, setNewSaveForm] = useState(defaultNewSaveForm);
  const [saveMessage, setSaveMessage] = useState('');
  const autosavePendingRef = useRef(false);
  const [week, setWeek] = useState(1);
  const [season, setSeason] = useState(1);
  const [day, setDay] = useState(1);
  const [view, setView] = useState('dashboard');
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [compareIds, setCompareIds] = useState(() => []);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [playerIdCounter, setPlayerIdCounter] = useState(1);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [scoutReports, setScoutReports] = useState([]);
  const [transferTargets, setTransferTargets] = useState([]);
  const [lastMatchReport, setLastMatchReport] = useState(null);
  const liveMatchRef = useRef(null);
  const [liveMatchActive, setLiveMatchActive] = useState(false);
  const [completedTaskIds, setCompletedTaskIds] = useState(() => new Set());
  const [transferMessage, setTransferMessage] = useState('');
  const [contractMessage, setContractMessage] = useState('');
  const [recruitMessage, setRecruitMessage] = useState('');
  const [settings, setSettings] = useState({
    ...createDefaultSettings()
  });
  const [world, setWorld] = useState(() => createWorld('Dynasty FC', { tier: 2 }));
  const [club, setClub] = useState({
    name: "Dynasty FC",
    gameMode: GAME_MODES.DYNASTY,
    balance: 1000000,
    reputation: 72,
    level: 8,
    prestige: 68,
    academyLevel: 3,
    debt: 0,
    squad: [],
    academy: [],
    transferList: [],
    sponsorDeal: null,
    staffList: [],
    stadium: {
      name: "Dynasty Arena",
      capacity: 2500,
    },
    facilities: {
      ...createDefaultFacilities()
    },
    staff: {
      headOfYouth: { name: "Marcus Thorne", skill: 75, wage: 5000 },
      coach: { name: "Elena Rodriguez", skill: 82, wage: 8000 },
    },
    tactics: { ...DEFAULT_TACTICS },
    youthTactics: defaultYouthTactics(),
    dna: {
      academyFocus: 80,
      attackingStyle: 65,
      type: 'technique',
      secondaryTypes: []
    }
  });
  const [schedule, setSchedule] = useState([]);

  const createStartingSquads = useCallback(() => {
    let currentId = 1;
    const initialSquad = [];
    for (let i = 0; i < 20; i++) {
      initialSquad.push(generateRandomPlayer(currentId++, 18, 32));
    }
    const initialAcademy = [];
    for (let i = 0; i < 8; i++) {
      initialAcademy.push(generateRandomPlayer(currentId++, 13, 18, true));
    }

    return { initialSquad, initialAcademy, currentId };
  }, []);

  const generateSchedule = useCallback((seasonNum, playerClubName, worldState) => {
    const tier = worldState?.playerTier || 2;
    const leagueName = LEAGUE_TIERS[tier - 1].name;
    const teamsList = worldState
      ? teamsForTier(worldState.aiClubs, tier, playerClubName, tier)
      : [playerClubName || 'Dynasty FC'];
    if (teamsList.length < 2) return [];
    const numTeams = teamsList.length;
    const newSchedule = [];

    let weekIndex = 1;
    const roundTeams = [...teamsList];
    const roundsFixtures = [];

    // Circle algorithm to generate 17 rounds
    for (let round = 0; round < numTeams - 1; round++) {
      const roundMatches = [];
      for (let i = 0; i < numTeams / 2; i++) {
        const homeIdx = i;
        const awayIdx = numTeams - 1 - i;
        roundMatches.push({
          home: roundTeams[homeIdx],
          away: roundTeams[awayIdx]
        });
      }
      roundsFixtures.push(roundMatches);

      const last = roundTeams.pop();
      roundTeams.splice(1, 0, last);
    }

    const allRounds = [];
    // Leg 1: Alternate home/away based on round and match index
    roundsFixtures.forEach((roundMatches, rIdx) => {
      allRounds.push(
        roundMatches.map((m, mIdx) => {
          const swap = (rIdx + mIdx) % 2 === 0;
          return {
            home: swap ? m.away : m.home,
            away: swap ? m.home : m.away
          };
        })
      );
    });
    // Leg 2: Swap home/away from Leg 1
    roundsFixtures.forEach((roundMatches, rIdx) => {
      allRounds.push(
        roundMatches.map((m, mIdx) => {
          const swap = (rIdx + mIdx) % 2 === 0;
          return {
            home: swap ? m.home : m.away,
            away: swap ? m.away : m.home
          };
        })
      );
    });

    // Convert to schedule weeks, assigning random kickoff days [5, 6, 6, 6, 6, 6, 7, 7, 1]
    allRounds.forEach((roundMatches) => {
      const days = [5, 6, 6, 6, 6, 6, 7, 7, 1];
      for (let k = days.length - 1; k > 0; k--) {
        const j = Math.floor(Math.random() * (k + 1));
        [days[k], days[j]] = [days[j], days[k]];
      }

      const weekMatches = roundMatches.map((m, mIdx) => ({
        ...m,
        played: false,
        homeGoals: null,
        awayGoals: null,
        matchDay: days[mIdx]
      }));

      newSchedule.push({
        week: weekIndex++,
        season: seasonNum,
        leagueName,
        matches: weekMatches
      });
    });

    setSchedule(newSchedule);
    return newSchedule;
  }, []);

  // Prepare a default game in the background so the menu can start immediately.
  useEffect(() => {
    const { initialSquad, initialAcademy, currentId } = createStartingSquads();
    const defaultWorld = createWorld('Dynasty FC', { tier: 2 });

    setPlayerIdCounter(currentId);
    setWorld(defaultWorld);
    setClub(prev => ({
      ...prev,
      squad: initialSquad,
      academy: initialAcademy
    }));
    generateSchedule(1, 'Dynasty FC', defaultWorld);
  }, [createStartingSquads, generateSchedule]);

  const startNewSave = () => {
    const { initialSquad, initialAcademy, currentId } = createStartingSquads();
    const clubName = newSaveForm.clubName.trim() || defaultNewSaveForm.clubName;
    const managerName = newSaveForm.managerName.trim() || defaultNewSaveForm.managerName;
    const gameMode = newSaveForm.gameMode || defaultNewSaveForm.gameMode;
    const isFounderMode = gameMode === GAME_MODES.FOUNDER;
    const stadiumName = isFounderMode
      ? (newSaveForm.stadiumName.trim() || `${clubName} Ground`)
      : (newSaveForm.stadiumName.trim() || defaultNewSaveForm.stadiumName);
    const startingBudget = isFounderMode
      ? 0
      : Number(newSaveForm.startingBudget) || defaultNewSaveForm.startingBudget;
    const startingTier = isFounderMode ? 4 : 2;
    const newWorld = createWorld(clubName, { tier: startingTier, difficulty: newSaveForm.difficulty });
    const startingStaff = isFounderMode
      ? {
        headOfYouth: { name: "Part-Time Youth Lead", skill: 42, wage: 1200 },
        coach: { name: "Local First-Team Coach", skill: 46, wage: 1500 },
      }
      : {
        headOfYouth: { name: "Marcus Thorne", skill: 75, wage: 5000 },
        coach: { name: "Elena Rodriguez", skill: 82, wage: 8000 },
      };

    setWeek(1);
    setSeason(1);
    setDay(1);
    setView('dashboard');
    setSelectedPlayer(null);
    setCompareIds([]);
    setShowCompareModal(false);
    setPlayerIdCounter(currentId);
    setShowCalendarModal(false);
    setScoutReports([]);
    setTransferTargets([]);
    setLastMatchReport(null);
    setActiveSaveId(null);
    setSaveMessage('');
    setSettings(createDefaultSettings(gameMode));
    setCompletedTaskIds(initialCompletedTaskIds(1, gameMode, 'dashboard'));
    setWorld(newWorld);
    setClub({
      name: clubName,
      gameMode,
      managerName,
      balance: startingBudget,
      reputation: isFounderMode ? 12 : 72,
      level: isFounderMode ? 1 : 8,
      prestige: isFounderMode ? 0 : 68,
      academyLevel: isFounderMode ? 1 : 3,
      debt: 0,
      leagueName: LEAGUE_TIERS[startingTier - 1].name,
      foundedSeason: 1,
      honors: [],
      history: [],
      transferList: [],
      sponsorDeal: null,
      staffList: [],
      hardcoreRules: isFounderMode ? {
        reducedSponsorIncome: true,
        reducedTicketYield: true,
        expensiveFacilityUpgrades: true,
        noInheritedPrestige: true
      } : null,
      squad: initialSquad,
      academy: initialAcademy,
      stadium: {
        name: stadiumName,
        capacity: 2500,
      },
      facilities: createDefaultFacilities(),
      staff: startingStaff,
      tactics: { ...DEFAULT_TACTICS, tempo: Number(newSaveForm.attackingStyle) || 65 },
      youthTactics: defaultYouthTactics(),
      dna: {
        academyFocus: isFounderMode ? 45 : Number(newSaveForm.academyFocus) || defaultNewSaveForm.academyFocus,
        attackingStyle: Number(newSaveForm.attackingStyle) || defaultNewSaveForm.attackingStyle,
        type: newSaveForm.dnaType || 'technique',
        secondaryTypes: []
      }
    });
    generateSchedule(1, clubName, newWorld);
    setGameStarted(true);
  };

  const saveGame = useCallback((messagePrefix = 'Saved') => {
    const saveId = activeSaveId || (crypto.randomUUID ? crypto.randomUUID() : `save-${Date.now()}`);
    const slotName = activeSaveId
      ? savedGames.find(save => save.id === activeSaveId)?.slotName || club.name
      : newSaveForm.slotName.trim() || club.name;
    const saveData = {
      week,
      season,
      day,
      view,
      playerIdCounter,
      scoutReports,
      transferTargets,
      settings,
      club,
      world,
      schedule
    };

    const saveRecord = {
      id: saveId,
      slotName,
      clubName: club.name,
      managerName: club.managerName || 'Academy Director',
      savedAt: new Date().toISOString(),
      // Denormalized so the load screen can show it without parsing the full save.
      summary: {
        season,
        week,
        day,
        mode: club.gameMode,
        difficulty: world.difficulty,
        tier: world.playerTier,
        balance: club.balance,
        academyLevel: club.academyLevel
      },
      data: saveData
    };

    const nextSavedGames = [
      saveRecord,
      ...savedGames.filter(save => save.id !== saveId)
    ];

    try {
      localStorage.setItem(SAVE_LIST_KEY, JSON.stringify(nextSavedGames));
    } catch {
      setSaveMessage('Save failed: storage is full. Delete an old save and try again.');
      return;
    }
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
    view,
    week,
    world
  ]);

  useEffect(() => {
    if (!gameStarted || !autosavePendingRef.current) return;
    autosavePendingRef.current = false;
    saveGame('Autosaved');
  }, [gameStarted, saveGame]);

  const loadSavedGame = (saveId) => {
    const saveRecord = savedGames.find(save => save.id === saveId);
    if (!saveRecord) return;

    try {
      const saveData = saveRecord.data;
      setWeek(saveData.week ?? 1);
      setSeason(saveData.season ?? 1);
      setDay(saveData.day ?? 1);
      const migrated = migrateGameState(saveData.club, saveData.world);
      const loadedGameMode = migrated.club?.gameMode || GAME_MODES.DYNASTY;
      const loadedDay = saveData.day ?? 1;
      const loadedView = getSafeView(saveData.view ?? 'dashboard', loadedGameMode);
      setView(loadedView);
      setSelectedPlayer(null);
      setCompareIds([]);
      setShowCompareModal(false);
      setPlayerIdCounter(saveData.playerIdCounter ?? 1);
      setShowCalendarModal(false);
      setScoutReports(saveData.scoutReports ?? []);
      setTransferTargets(saveData.transferTargets ?? []);
      setLastMatchReport(null);
      setCompletedTaskIds(initialCompletedTaskIds(loadedDay, loadedGameMode, loadedView));
      setSettings(saveData.settings ?? {
        ...createDefaultSettings(loadedGameMode)
      });
      setClub({ ...migrated.club, gameMode: loadedGameMode });
      setWorld(migrated.world);
      setSchedule(saveData.schedule ?? []);
      setGameStarted(true);
      setActiveSaveId(saveRecord.id);
      setSaveMessage('');
    } catch {
      const nextSavedGames = savedGames.filter(save => save.id !== saveId);
      localStorage.setItem(SAVE_LIST_KEY, JSON.stringify(nextSavedGames));
      setSavedGames(nextSavedGames);
    }
  };

  const deleteSavedGame = (saveId) => {
    const saveRecord = savedGames.find(save => save.id === saveId);
    if (!saveRecord) return;

    const saveName = saveRecord.slotName || saveRecord.clubName || saveRecord.data?.club?.name || 'this save';
    const confirmed = window.confirm(`Delete "${saveName}"? This cannot be undone.`);
    if (!confirmed) return;

    const nextSavedGames = savedGames.filter(save => save.id !== saveId);
    localStorage.setItem(SAVE_LIST_KEY, JSON.stringify(nextSavedGames));
    setSavedGames(nextSavedGames);

    if (activeSaveId === saveId) {
      setActiveSaveId(null);
    }

    if (nextSavedGames.length === 0) {
      setHomeMode('menu');
    }
  };

  const continueLatestSave = () => {
    if (savedGames.length === 0) return;
    const latestSave = [...savedGames].sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt))[0];
    loadSavedGame(latestSave.id);
  };

  const persistSavedGames = (nextSavedGames) => {
    try {
      localStorage.setItem(SAVE_LIST_KEY, JSON.stringify(nextSavedGames));
    } catch {
      window.alert('Storage is full. Delete or export an old save and try again.');
      return false;
    }
    setSavedGames(nextSavedGames);
    return true;
  };

  const renameSavedGame = (saveId) => {
    const saveRecord = savedGames.find(save => save.id === saveId);
    if (!saveRecord) return;
    const name = window.prompt('New save name:', saveRecord.slotName || '');
    if (!name || !name.trim()) return;
    persistSavedGames(savedGames.map(save => (save.id === saveId ? { ...save, slotName: name.trim() } : save)));
  };

  const duplicateSavedGame = (saveId) => {
    const saveRecord = savedGames.find(save => save.id === saveId);
    if (!saveRecord) return;
    const copy = {
      ...saveRecord,
      id: crypto.randomUUID ? crypto.randomUUID() : `save-${Date.now()}`,
      slotName: `${saveRecord.slotName} (copy)`,
      savedAt: new Date().toISOString()
    };
    persistSavedGames([copy, ...savedGames]);
  };

  const exportSavedGame = (saveId) => {
    const saveRecord = savedGames.find(save => save.id === saveId);
    if (!saveRecord) return;
    const blob = new Blob([JSON.stringify(saveRecord)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(saveRecord.slotName || 'save').replace(/[^\w-]+/g, '_')}.dynasty.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const importSavedGame = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        // Accept a full exported record, or a bare save-data object.
        const data = parsed?.data?.club ? parsed.data : (parsed?.club ? parsed : null);
        if (!data) {
          window.alert('That file is not a Dynasty Academy save.');
          return;
        }
        const record = {
          id: crypto.randomUUID ? crypto.randomUUID() : `save-${Date.now()}`,
          slotName: parsed.slotName || data.club?.name || 'Imported Save',
          clubName: data.club?.name,
          managerName: data.club?.managerName || 'Academy Director',
          summary: parsed.summary,
          savedAt: new Date().toISOString(),
          data
        };
        persistSavedGames([record, ...savedGames]);
      } catch {
        window.alert('Could not read that file as a save.');
      }
    };
    reader.readAsText(file);
  };

  const calculateWageBill = useCallback(() => {
    const squadWages = club.squad.reduce((sum, p) => sum + p.contract.wage, 0);
    const staffWages = Object.values(club.staff || {}).reduce((sum, s) => sum + (s.wage || 0), 0)
      + (club.staffList || []).reduce((sum, s) => sum + (s.wage || 0), 0);
    return squadWages + staffWages;
  }, [club]);

  const advanceWeek = useCallback(() => {
    const tick = processWeeklyTick({ club, world, week, season, playerIdCounter, settings });
    let nextClub = tick.club;
    let nextWorld = tick.world;
    let idCounter = tick.playerIdCounter;

    if (week >= 34) {
      const rollover = processSeasonEnd({ club: nextClub, world: nextWorld, season, schedule, playerIdCounter: idCounter });
      nextClub = rollover.club;
      nextWorld = rollover.world;
      idCounter = rollover.playerIdCounter;
      const nextSeason = season + 1;
      setSeason(nextSeason);
      setWeek(1);
      generateSchedule(nextSeason, nextClub.name, nextWorld);
      nextClub = { ...nextClub, leagueName: LEAGUE_TIERS[nextWorld.playerTier - 1].name };
    } else {
      setWeek(prev => prev + 1);
    }

    setPlayerIdCounter(idCounter);
    setClub(nextClub);
    setWorld(nextWorld);
    // Scouting accuracy is purely time-based - another week watched is
    // another week sharper, at no cost.
    setScoutReports(prev => progressScouting(prev));
    setTransferTargets(prev => progressScouting(prev));
  }, [club, world, week, season, playerIdCounter, settings, schedule, generateSchedule]);

  const advanceDay = () => {
    const nextDay = day >= 7 ? 1 : day + 1;
    if (day >= 7) {
      setDay(1);
      advanceWeek();
    } else {
      setDay(prev => prev + 1);
    }
    setCompletedTaskIds(initialCompletedTaskIds(nextDay, club.gameMode, view));
  };

  const promotePlayer = (playerId) => {
    setClub(prev => {
      const index = prev.academy.findIndex(p => p.id === playerId);
      if (index !== -1) {
        const player = prev.academy[index];
        const newAcademy = [...prev.academy];
        newAcademy.splice(index, 1);
        return { ...prev, squad: [...prev.squad, player], academy: newAcademy };
      }
      return prev;
    });
  };

  const MAX_COMPARE = 4;

  const toggleCompareSelection = (playerId) => {
    setCompareIds(prev => {
      if (prev.includes(playerId)) return prev.filter(id => id !== playerId);
      if (prev.length >= MAX_COMPARE) return prev;
      return [...prev, playerId];
    });
  };

  const removeFromCompare = (playerId) => {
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

  const getPlayerCupMatchForWeek = (weekNum) => {
    const dueCup = cupRoundThisWeek(weekNum)
      .map(({ cupId, roundIndex }) => {
        const cup = world.cups?.[cupId];
        if (!cup || cup.roundIndex !== roundIndex) return null;
        const tie = playerCupTie(cup, club.name);
        return tie ? { ...tie, cup } : null;
      })
      .find(Boolean);
    if (!dueCup) return null;
    return {
      competition: dueCup.cupName,
      cupId: dueCup.cupId,
      roundName: dueCup.roundName,
      matchDay: dueCup.matchDay,
      opponent: dueCup.opponent,
      home: dueCup.home ? club.name : dueCup.opponent,
      away: dueCup.home ? dueCup.opponent : club.name,
      played: false,
      isCup: true
    };
  };

  // Builds the opposition from its persistent AI squad; falls back to a
  // generated squad only for saves that somehow lack one.
  const buildOpponentTeam = (opponentName) => {
    const opponentClub = world.aiClubs.find(c => c.name === opponentName);
    const opponentStrength = opponentClub?.strength ?? 60;
    const squad = opponentClub?.squad?.length >= 11
      ? opponentClub.squad
      : Array(14).fill(null).map((_, i) =>
        generateRandomPlayer(-(i + 1), 20, 32, false, { qualityBonus: opponentStrength - 60 })
      );
    const tactics = {
      ...DEFAULT_TACTICS,
      formation: opponentClub?.formation && FORMATIONS[opponentClub.formation] ? opponentClub.formation : pick(Object.keys(FORMATIONS)),
      style: opponentClub?.tacticalProfile && PLAYING_STYLES[opponentClub.tacticalProfile] ? opponentClub.tacticalProfile : 'possession'
    };
    return { name: opponentName, squad, tactics };
  };

  // Validates this week's fixture and assembles both teams, without simulating
  // anything yet: the result feeds either the live match or an instant sim.
  const prepareMatch = () => {
    const config = difficultyConfig(world);
    const injuryTraitDiscount = Math.max(0.5, 1 - staffTraitBonus(club, 'sportsScientist', 'injury') * 0.05);
    const options = { injuryMultiplier: config.injury * injuryTraitDiscount };

    const cupMatch = getPlayerCupMatchForWeek(week);
    if (cupMatch) {
      if (day < cupMatch.matchDay) {
        return {
          ok: false,
          message: `The ${cupMatch.competition} tie is scheduled for ${getDateForWeekAndDay(week, cupMatch.matchDay)}. Please advance the day first.`
        };
      }
      const cup = world.cups?.[cupMatch.cupId];
      if (!cup || cup.winner) {
        return { ok: false, message: 'This cup tie is no longer available.' };
      }
      const isPlayerHome = cupMatch.home === club.name;
      const playerTeam = { name: club.name, squad: club.squad, tactics: club.tactics };
      const rivalTeam = buildOpponentTeam(cupMatch.opponent);
      return {
        ok: true,
        type: 'cup',
        cupMatch,
        isPlayerHome,
        homeTeam: isPlayerHome ? playerTeam : rivalTeam,
        awayTeam: isPlayerHome ? rivalTeam : playerTeam,
        options: { ...options, bigMatch: true }
      };
    }

    const currentWeekSchedule = schedule.find(m => m.week === week);
    if (!currentWeekSchedule) {
      return { ok: false, message: 'No match scheduled this week.' };
    }
    const playerMatch = currentWeekSchedule.matches.find(
      m => m.home === club.name || m.away === club.name
    );
    if (!playerMatch) {
      return { ok: false, message: 'No fixture for your club this week.' };
    }
    if (playerMatch.played) {
      return { ok: false, message: 'This match has already been played.' };
    }
    if (day < playerMatch.matchDay) {
      return {
        ok: false,
        message: `The match is scheduled for ${getDateForWeekAndDay(week, playerMatch.matchDay)}. Please advance the day first.`
      };
    }
    const isPlayerHome = playerMatch.home === club.name;
    const playerTeam = { name: club.name, squad: club.squad, tactics: club.tactics };
    const rivalTeam = buildOpponentTeam(isPlayerHome ? playerMatch.away : playerMatch.home);
    return {
      ok: true,
      type: 'league',
      playerMatch,
      currentWeekSchedule,
      isPlayerHome,
      homeTeam: isPlayerHome ? playerTeam : rivalTeam,
      awayTeam: isPlayerHome ? rivalTeam : playerTeam,
      options
    };
  };

  // Applies a finished cup result to club/world state.
  const completeCupMatch = (result, prep) => {
    const { cupMatch, isPlayerHome } = prep;
    const cup = world.cups?.[cupMatch.cupId];
    if (!cup || cup.winner) {
      return { ok: false, message: 'This cup tie is no longer available.' };
    }
    const opponentName = cupMatch.opponent;
    const outcome = simulateCupRound(cup, world, club, null, () => result);
    if (!outcome.playerTie) {
      return { ok: false, message: 'Could not play this cup tie.' };
    }

    const isWinner = outcome.playerTie.won;
      const isDraw = result.result === 'D';
      const ourCleanSheet = isPlayerHome ? result.homeCleanSheet : result.awayCleanSheet;

      setClub(prev => {
        const newSquad = prev.squad.map(p => {
          if (!result.playedPlayers.includes(p.id)) return p;
          const goalsInMatch = result.scorers.filter(id => id === p.id).length;
          const assistsInMatch = result.assists.filter(id => id === p.id).length;
          const cardsForPlayer = result.cards.filter(c => c.playerId === p.id);
          const injuryForPlayer = result.injuries.find(i => i.playerId === p.id);
          const rating = result.ratings[p.id] || 6;
          const apps = p.stats.appearances;
          const newAvg = Math.round((((p.stats.avgRating || 0) * apps) + rating) / (apps + 1) * 10) / 10;
          const redCard = cardsForPlayer.some(c => c.card === 'red');
          return {
            ...p,
            form: Math.max(1, Math.min(100, p.form + (isWinner ? 5 : isDraw ? 1 : -3))),
            morale: Math.max(5, Math.min(100, (p.morale ?? 75) + (isWinner ? 3 : isDraw ? 0 : -3))),
            fitness: Math.max(20, (p.fitness ?? 100) - 12),
            suspension: redCard ? 1 : p.suspension,
            injury: injuryForPlayer ? { type: injuryForPlayer.type, weeksOut: injuryForPlayer.weeksOut } : p.injury,
            stats: {
              ...p.stats,
              appearances: apps + 1,
              goals: p.stats.goals + goalsInMatch,
              assists: (p.stats.assists || 0) + assistsInMatch,
              cleanSheets: (p.stats.cleanSheets || 0) + ((ourCleanSheet && (isGoalkeeper(p.position) || isDefender(p.position))) ? 1 : 0),
              yellowCards: (p.stats.yellowCards || 0) + cardsForPlayer.filter(c => c.card === 'yellow').length,
              redCards: (p.stats.redCards || 0) + (redCard ? 1 : 0),
              avgRating: newAvg
            }
          };
        });

        return {
          ...prev,
          squad: newSquad,
          balance: prev.balance + outcome.prize,
          prestige: outcome.cup.winner === prev.name ? Math.min(100, (prev.prestige || 0) + 4) : prev.prestige,
          reputation: Math.max(1, Math.min(100, prev.reputation + (isWinner ? 1 : -1)))
        };
      });

      const text = `${outcome.roundName}: ${outcome.playerTie.home ? club.name : opponentName} ${outcome.playerTie.score} ${outcome.playerTie.home ? opponentName : club.name}${outcome.playerTie.penalties ? ' (pens)' : ''} - ${isWinner ? 'THROUGH!' : 'eliminated'}${isWinner && outcome.prize ? ` (+$${outcome.prize.toLocaleString()})` : ''}`;
      setWorld(prev => ({
        ...prev,
        cups: { ...prev.cups, [cupMatch.cupId]: outcome.cup },
        legacy: outcome.cup.winner === club.name
          ? { ...prev.legacy, trophies: [...prev.legacy.trophies, { name: outcome.cup.name, season }] }
          : prev.legacy,
        inbox: [
          makeInboxItem(week, season, 'result', outcome.cup.name, text),
          ...(outcome.cup.winner === club.name ? [makeInboxItem(week, season, 'award', `🏆 ${outcome.cup.name} WINNERS!`, `You lifted the ${outcome.cup.name}! Prestige +4.`)] : []),
          ...(prev.inbox || [])
        ].slice(0, 120)
      }));

      const ourRatings = Object.entries(result.ratings)
        .filter(([id]) => club.squad.some(p => p.id === Number(id)))
        .sort((a, b) => b[1] - a[1]);
      const bestPlayer = ourRatings.length
        ? { name: club.squad.find(p => p.id === Number(ourRatings[0][0]))?.name, rating: ourRatings[0][1] }
        : null;

      setLastMatchReport({
        homeName: cupMatch.home,
        awayName: cupMatch.away,
        homeGoals: result.homeGoals,
        awayGoals: result.awayGoals,
        events: result.events,
        stats: result.stats,
        momentum: result.momentum,
        bestPlayer,
        competition: outcome.cup.name
      });

      if (settings.autoAdvanceAfterMatch && allTodaysTasksComplete) {
        autosavePendingRef.current = true;
        advanceDay();
      }

      return {
        ok: true,
        message: `${outcome.cup.name}: ${cupMatch.home} ${result.homeGoals} - ${result.awayGoals} ${cupMatch.away}${outcome.playerTie.penalties ? ' (pens)' : ''}`
      };
    }

  // Applies a finished league result: rest of round, tables, form, confidence.
  const completeLeagueMatch = (result, prep) => {
    const { playerMatch, currentWeekSchedule, isPlayerHome } = prep;

    // Simulate the rest of the round using persistent AI strengths.
    const simulatedMatches = currentWeekSchedule.matches.map(m => {
      if (m.home === club.name || m.away === club.name) {
        return { ...m, played: true, homeGoals: result.homeGoals, awayGoals: result.awayGoals };
      }
      const quick = MatchEngine.quickSimulate(
        clubStrength(world.aiClubs, m.home),
        clubStrength(world.aiClubs, m.away)
      );
      return { ...m, played: true, homeGoals: quick.homeGoals, awayGoals: quick.awayGoals };
    });
    const nextSchedule = schedule.map(w =>
      w.week === week ? { ...w, matches: simulatedMatches } : w
    );
    setSchedule(nextSchedule);

    const isWinner = (isPlayerHome && result.result === 'H') || (!isPlayerHome && result.result === 'A');
    const isDraw = result.result === 'D';
    const ourCleanSheet = isPlayerHome ? result.homeCleanSheet : result.awayCleanSheet;

    setClub(prev => {
      const newSquad = prev.squad.map(p => {
        if (!result.playedPlayers.includes(p.id)) return p;
        const goalsInMatch = result.scorers.filter(id => id === p.id).length;
        const assistsInMatch = result.assists.filter(id => id === p.id).length;
        const cardsForPlayer = result.cards.filter(c => c.playerId === p.id);
        const injuryForPlayer = result.injuries.find(i => i.playerId === p.id);
        const rating = result.ratings[p.id] || 6;
        const apps = p.stats.appearances;
        const newAvg = Math.round((((p.stats.avgRating || 0) * apps) + rating) / (apps + 1) * 10) / 10;
        const redCard = cardsForPlayer.some(c => c.card === 'red');
        return {
          ...p,
          form: Math.max(1, Math.min(100, p.form + (isWinner ? 5 : isDraw ? 1 : -3))),
          morale: Math.max(5, Math.min(100, (p.morale ?? 75) + (isWinner ? 3 : isDraw ? 0 : -3))),
          fitness: Math.max(20, (p.fitness ?? 100) - 12),
          suspension: redCard ? 1 : p.suspension,
          injury: injuryForPlayer ? { type: injuryForPlayer.type, weeksOut: injuryForPlayer.weeksOut } : p.injury,
          stats: {
            ...p.stats,
            appearances: apps + 1,
            goals: p.stats.goals + goalsInMatch,
            assists: (p.stats.assists || 0) + assistsInMatch,
            cleanSheets: (p.stats.cleanSheets || 0) + ((ourCleanSheet && (isGoalkeeper(p.position) || isDefender(p.position))) ? 1 : 0),
            yellowCards: (p.stats.yellowCards || 0) + cardsForPlayer.filter(c => c.card === 'yellow').length,
            redCards: (p.stats.redCards || 0) + (redCard ? 1 : 0),
            avgRating: newAvg
          }
        };
      });

      return {
        ...prev,
        squad: newSquad,
        reputation: Math.max(1, Math.min(100, prev.reputation + (isWinner ? 1 : isDraw ? 0 : -1)))
      };
    });

    // Board confidence responds to the result and league position.
    const teams = teamsForTier(world.aiClubs, world.playerTier, club.name, world.playerTier);
    const table = sortTable(tableFromSchedule(nextSchedule, teams));
    const position = Math.max(1, table.findIndex(r => r.name === club.name) + 1);
    setWorld(prev => ({
      ...prev,
      boardConfidence: Math.max(0, Math.min(100,
        (prev.boardConfidence ?? 60) + boardConfidenceDelta(isWinner ? 'W' : isDraw ? 'D' : 'L', position, prev.playerTier)
      ))
    }));

    // Man of the match from our players.
    const ourRatings = Object.entries(result.ratings)
      .filter(([id]) => club.squad.some(p => p.id === Number(id)))
      .sort((a, b) => b[1] - a[1]);
    const bestPlayer = ourRatings.length
      ? { name: club.squad.find(p => p.id === Number(ourRatings[0][0]))?.name, rating: ourRatings[0][1] }
      : null;

    setLastMatchReport({
      homeName: playerMatch.home,
      awayName: playerMatch.away,
      homeGoals: result.homeGoals,
      awayGoals: result.awayGoals,
      events: result.events,
      stats: result.stats,
      momentum: result.momentum,
      bestPlayer
    });

    if (settings.autoAdvanceAfterMatch && allTodaysTasksComplete) {
      autosavePendingRef.current = true;
      advanceDay();
    }

    return {
      ok: true,
      message: `${playerMatch.home} ${result.homeGoals} - ${result.awayGoals} ${playerMatch.away}`
    };
  };

  // Kick off a live, watchable match for this week's fixture. The result is
  // only applied when the live match finishes (finishLiveMatch).
  const startMatchday = () => {
    if (liveMatchActive) return { ok: false, message: 'A match is already in progress.' };
    const prep = prepareMatch();
    if (!prep.ok) return prep;
    const engineState = MatchEngine.createLive(prep.homeTeam, prep.awayTeam, {
      ...prep.options,
      aiSides: [prep.isPlayerHome ? 'away' : 'home']
    });
    liveMatchRef.current = { engineState, prep };
    setLiveMatchActive(true);
    return { ok: true, message: '' };
  };

  const finishLiveMatch = () => {
    const live = liveMatchRef.current;
    if (!live) return { ok: false, message: 'No live match in progress.' };
    const result = MatchEngine.finalizeLive(live.engineState);
    const outcome = live.prep.type === 'cup'
      ? completeCupMatch(result, live.prep)
      : completeLeagueMatch(result, live.prep);
    liveMatchRef.current = null;
    setLiveMatchActive(false);
    return outcome;
  };

  const MAX_TRACKED_SCOUT_REPORTS = 16;

  const generateScoutReports = () => {
    const capacity = Math.max(0, MAX_TRACKED_SCOUT_REPORTS - scoutReports.length);
    if (capacity === 0) return;
    const count = Math.min(4, capacity);
    const academyBiasCount = settings.youthFocus ? Math.min(3, count) : Math.min(1, count);
    const reveal = scoutRevealLevel(club);
    const newReports = Array.from({ length: count }, (_, index) => {
      const player = generateRandomPlayer(playerIdCounter + index, 15, 22, index < academyBiasCount, { scoutedLevel: reveal });
      return {
        ...player,
        askingPrice: Math.max(20000, Math.round(marketValue(player) * 0.9)),
        scoutGrade: Math.min(99, Math.floor((player.potential * 0.65) + (player.skill * 0.35))),
        watched: 1
      };
    });
    setPlayerIdCounter(prev => prev + newReports.length);
    setScoutReports(prev => [...prev, ...newReports]);
  };

  // Removes a player from consideration entirely - "say no" - independent of
  // the academy poaching system, which tracks its own separate target list.
  const dismissScoutedPlayer = (playerId) => {
    setScoutReports(prev => prev.filter(p => p.id !== playerId));
    setTransferTargets(prev => prev.filter(p => p.id !== playerId));
  };

  const handleAdvanceDay = () => {
    if (!allTodaysTasksComplete) return;
    if (liveMatchActive) return; // finish the live match before moving on
    autosavePendingRef.current = true;
    advanceDay();
    setSaveMessage('');
    setTransferMessage('');
    setContractMessage('');
    setRecruitMessage('');
  };

  const returnHome = () => {
    setGameStarted(false);
    setHomeMode('menu');
    setSaveMessage('');
  };

  const navigateToView = (targetView) => {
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

  const addScoutTarget = (playerId) => {
    const target = scoutReports.find(p => p.id === playerId);
    if (!target || transferTargets.some(p => p.id === playerId)) return;
    setTransferTargets(prev => [...prev, target]);
  };

  // ---------- Transfer market handlers ----------

  const bidOnTarget = (playerId, amount) => {
    const target = transferTargets.find(p => p.id === playerId);
    if (!target || club.balance < amount) return;
    if (!isTransferWindowOpen(week)) {
      setTransferMessage('The transfer window is closed.');
      return;
    }
    const verdict = evaluateBid(target, amount);
    if (verdict.verdict === 'reject') {
      setTransferMessage(`${target.name}: bid rejected as far too low. They want around $${verdict.counter.toLocaleString()}.`);
      setTransferTargets(prev => prev.map(p => p.id === playerId ? { ...p, askingPrice: verdict.counter } : p));
      return;
    }
    if (verdict.verdict === 'counter') {
      setTransferMessage(`${target.name}: counter-offer of $${verdict.counter.toLocaleString()}.`);
      setTransferTargets(prev => prev.map(p => p.id === playerId ? { ...p, askingPrice: verdict.counter } : p));
      return;
    }
    // Fee agreed - does the player want to come?
    const wageOffer = wageDemand(target, club.prestige);
    const decision = playerAcceptsMove(target, club, { tier: world.playerTier, wageOffer, playingTime: true });
    if (!decision.accepts) {
      setTransferMessage(`Fee agreed, but ${target.name} rejected the move - it doesn't fit his career goal (${target.careerGoal}).`);
      return;
    }
    setClub(prev => ({
      ...prev,
      balance: prev.balance - amount,
      squad: [...prev.squad, { ...target, morale: settlingInMorale(target), contract: { ...target.contract, wage: wageOffer, years: 3, type: 'professional' } }]
    }));
    setTransferTargets(prev => prev.filter(p => p.id !== playerId));
    setTransferMessage(`${target.name} signs for $${amount.toLocaleString()} on $${wageOffer.toLocaleString()}/week!`);
  };

  const respondToOffer = (offerId, accept) => {
    const offer = (world.incomingOffers || []).find(o => o.id === offerId);
    if (!offer) return;
    if (accept) {
      const player = club.squad.find(p => p.id === offer.playerId);
      if (!player) return;
      setClub(prev => ({
        ...prev,
        balance: prev.balance + offer.amount,
        squad: prev.squad.filter(p => p.id !== offer.playerId),
        transferList: (prev.transferList || []).filter(id => id !== offer.playerId)
      }));
      setTransferMessage(`${offer.playerName} sold to ${offer.from} for $${offer.amount.toLocaleString()}${offer.sellOn ? ` with a ${offer.sellOn}% sell-on clause` : ''}.`);
    } else {
      setTransferMessage(`Offer from ${offer.from} rejected.`);
    }
    setWorld(prev => ({ ...prev, incomingOffers: (prev.incomingOffers || []).filter(o => o.id !== offerId) }));
  };

  const toggleTransferList = (playerId) => {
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

  const respondToAgentOffer = (accept) => {
    const offer = world.agentOffer;
    if (!offer) return;
    if (accept && club.balance >= offer.askingPrice && isTransferWindowOpen(week)) {
      setClub(prev => ({
        ...prev,
        balance: prev.balance - offer.askingPrice,
        squad: [...prev.squad, { ...offer.player, morale: settlingInMorale(offer.player) }]
      }));
      setTransferMessage(`${offer.player.name} signed via his agent for $${offer.askingPrice.toLocaleString()}.`);
    }
    setWorld(prev => ({ ...prev, agentOffer: null }));
  };

  const loanOutPlayer = (playerId) => {
    const player = club.academy.find(p => p.id === playerId);
    if (!player) return;
    const check = canLoanOut(player);
    if (!check.allowed) {
      setTransferMessage(check.reason);
      return;
    }
    const destination = loanDestination(world);
    setClub(prev => ({
      ...prev,
      academy: prev.academy.map(p => p.id === playerId ? { ...p, loanedTo: destination } : p)
    }));
    setTransferMessage(`${player.name} joins ${destination} on loan until the end of the season (+40% development).`);
  };

  // ---------- Contracts ----------

  const offerContract = (playerId, wage, years, isAcademy) => {
    const list = isAcademy ? club.academy : club.squad;
    const player = list.find(p => p.id === playerId);
    if (!player) return;
    const verdict = evaluateContractOffer(player, club, wage, years);
    if (verdict.verdict === 'agent-block') {
      setContractMessage(verdict.message);
      return;
    }
    if (verdict.verdict === 'reject' || verdict.verdict === 'counter') {
      setContractMessage(`${player.name}: ${verdict.message} (demand ~$${verdict.demand.toLocaleString()}/w)`);
      return;
    }
    const agentFee = verdict.agentFee || 0;
    if (club.balance < agentFee) {
      setContractMessage(`Deal agreed but you cannot afford the $${agentFee.toLocaleString()} agent fee.`);
      return;
    }
    const updatePlayerContract = (p) => p.id === playerId
      ? { ...p, contract: { ...p.contract, wage, years, type: 'professional' }, morale: Math.min(100, (p.morale ?? 75) + 8) }
      : p;
    setClub(prev => ({
      ...prev,
      balance: prev.balance - agentFee,
      squad: isAcademy ? prev.squad : prev.squad.map(updatePlayerContract),
      academy: isAcademy ? prev.academy.map(updatePlayerContract) : prev.academy
    }));
    setContractMessage(`${player.name} signed a ${years}-year ${player.contract?.type === 'professional' ? 'renewal' : 'professional contract'} at $${wage.toLocaleString()}/week${agentFee ? ` (agent fee $${agentFee.toLocaleString()})` : ''}.`);
  };

  // ---------- Staff ----------

  const hireStaff = (staffId) => {
    const candidate = (world.staffMarket || []).find(s => s.id === staffId);
    if (!candidate) return;
    setClub(prev => ({ ...prev, staffList: [...(prev.staffList || []), candidate] }));
    setWorld(prev => ({ ...prev, staffMarket: prev.staffMarket.filter(s => s.id !== staffId) }));
  };

  const fireStaff = (staffId) => {
    setClub(prev => ({ ...prev, staffList: (prev.staffList || []).filter(s => s.id !== staffId) }));
  };

  // ---------- Recruitment & protection ----------

  const findRecruitTargets = () => {
    if (!canRecruitExternally(club)) return;
    const count = 3;
    const targets = Array.from({ length: count }, (_, i) => createRecruitmentTarget(playerIdCounter + i, club));
    setPlayerIdCounter(prev => prev + count);
    setWorld(prev => ({
      ...prev,
      recruitmentTargets: [...(prev.recruitmentTargets || []).filter(t => t.status === 'monitoring' || t.status === 'battle'), ...targets]
    }));
    setRecruitMessage(`${count} new external prospects identified by your youth scouts.`);
  };

  const handleRecruitAction = (targetPlayerId, actionId) => {
    const target = (world.recruitmentTargets || []).find(t => t.player.id === targetPlayerId);
    if (!target) return;
    const outcome = applyRecruitAction(target, actionId, club);
    if (outcome.cost && club.balance < outcome.cost) {
      setRecruitMessage('Not enough funds for that action.');
      return;
    }
    if (outcome.cost) {
      setClub(prev => ({ ...prev, balance: prev.balance - outcome.cost }));
    }
    if (outcome.target.status === 'signed') {
      setClub(prev => ({ ...prev, academy: [...prev.academy, { ...outcome.target.player, scoutedLevel: 3 }] }));
      setWorld(prev => ({ ...prev, recruitmentTargets: prev.recruitmentTargets.filter(t => t.player.id !== targetPlayerId) }));
    } else {
      setWorld(prev => ({
        ...prev,
        recruitmentTargets: prev.recruitmentTargets.map(t => t.player.id === targetPlayerId ? outcome.target : t)
      }));
    }
    setRecruitMessage(outcome.message);
  };

  const handleProtectionAction = (playerId, actionId) => {
    const player = club.academy.find(p => p.id === playerId);
    if (!player) return;
    const hasMentor = hasStaff(club, 'mentor');
    const outcome = applyProtectionAction(player, actionId, { hasMentor, week, mentorId: 'club-mentor' });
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

  const handleInboxAction = (item, actionId) => {
    const outcome = applyInboxAction(club, world, item, actionId);
    setClub(outcome.club);
    setWorld(outcome.world);
  };

  // ---------- Finances / facilities ----------

  const acceptSponsor = (offerId) => {
    const offer = (world.sponsorOffers || []).find(o => o.id === offerId);
    if (!offer) return;
    setClub(prev => ({ ...prev, sponsorDeal: { name: offer.name, weekly: offer.weekly, expiresSeason: season + offer.seasons } }));
    setWorld(prev => ({ ...prev, sponsorOffers: null }));
  };

  const expandStadium = () => {
    const cost = stadiumExpansionCost(club.stadium.capacity);
    const seats = stadiumExpansionSeats(club.stadium.capacity);
    if (club.balance < cost || world.stadiumUpgrade) return;
    setClub(prev => ({ ...prev, balance: prev.balance - cost }));
    setWorld(prev => ({ ...prev, stadiumUpgrade: { seats, weeksLeft: 8 } }));
  };

  const upgradeAcademy = () => {
    const nextLevel = ACADEMY_LEVELS[club.academyLevel];
    if (!nextLevel || club.balance < nextLevel.cost || world.academyUpgrade) return;
    setClub(prev => ({ ...prev, balance: prev.balance - nextLevel.cost }));
    setWorld(prev => ({ ...prev, academyUpgrade: { targetLevel: nextLevel.level, weeksLeft: nextLevel.upgradeWeeks } }));
  };

  const updateTactics = (field, value) => {
    setClub(prev => {
      if (field === 'formation') {
        const prevLineup = prev.tactics?.lineup;
        const hadManualLineup = Array.isArray(prevLineup) && prevLineup.length === lineupSize(prev.tactics.formation) && prevLineup.some(id => id !== null);
        const nextLineup = hadManualLineup
          ? remapLineupForFormation(prevLineup, prev.tactics.formation, value, prev.squad)
          : [];
        return { ...prev, tactics: { ...prev.tactics, formation: value, lineup: nextLineup } };
      }
      return { ...prev, tactics: { ...prev.tactics, [field]: value } };
    });
  };

  const updateDna = (field, value) => {
    setClub(prev => ({
      ...prev,
      dna: { ...prev.dna, [field]: value }
    }));
  };

  // ---------- Youth tactics ----------

  const updateYouthTactics = (groupId, field, value) => {
    setClub(prev => {
      const groupTactics = prev.youthTactics?.[groupId] || { formation: '4-3-3', lineup: [] };
      if (field === 'formation') {
        const hadManualLineup = Array.isArray(groupTactics.lineup) && groupTactics.lineup.length === lineupSize(groupTactics.formation) && groupTactics.lineup.some(id => id !== null);
        const squad = splitAcademyByAgeGroup(prev.academy)[groupId.toUpperCase()] || [];
        const nextLineup = hadManualLineup
          ? remapLineupForFormation(groupTactics.lineup, groupTactics.formation, value, squad)
          : [];
        return { ...prev, youthTactics: { ...prev.youthTactics, [groupId]: { ...groupTactics, formation: value, lineup: nextLineup } } };
      }
      return { ...prev, youthTactics: { ...prev.youthTactics, [groupId]: { ...groupTactics, [field]: value } } };
    });
  };

  // Watches this week's fixture for one youth age group in full/highlights
  // mode; the result is cached in world.youth so the weekly tick reuses it.
  const previewYouthMatch = (groupId) => {
    const result = previewYouthFixture(groupId, club.academy, world.youth, week, club.youthTactics || {});
    if (!result.error) {
      setWorld(prev => ({ ...prev, youth: result.youth }));
    }
    return result;
  };

  // ---------- Training ----------

  const setTrainingFocus = (playerId, focus) => {
    const update = (p) => p.id === playerId ? { ...p, trainingFocus: focus } : p;
    setClub(prev => ({ ...prev, squad: prev.squad.map(update), academy: prev.academy.map(update) }));
  };

  const setMentor = (playerId, mentorId) => {
    const update = (p) => p.id === playerId ? { ...p, mentorId } : p;
    setClub(prev => ({ ...prev, squad: prev.squad.map(update), academy: prev.academy.map(update) }));
  };

  const upgradeFacility = (facilityKey) => {
    const currentLevel = club.facilities[facilityKey];
    const costMultiplier = club.hardcoreRules?.expensiveFacilityUpgrades ? 150000 : 75000;
    const cost = currentLevel * costMultiplier;
    if (club.balance < cost || currentLevel >= 5) return;
    setClub(prev => ({
      ...prev,
      balance: prev.balance - cost,
      facilities: {
        ...prev.facilities,
        [facilityKey]: currentLevel + 1
      },
      prestige: Math.min(100, prev.prestige + 2)
    }));
  };

  const updateClubName = (name) => {
    setClub(prev => ({ ...prev, name: name.trim() || prev.name }));
  };

  const getPlayerMatchForWeek = (weekNum) => {
    const weekSchedule = schedule.find(m => m.week === weekNum);
    if (!weekSchedule || !weekSchedule.matches) return null;
    const match = weekSchedule.matches.find(m => m.home === club.name || m.away === club.name);
    if (!match) return null;
    const opponent = match.home === club.name ? match.away : match.home;
    const resultString = match.played ? `${match.homeGoals} - ${match.awayGoals}` : null;
    return {
      ...match,
      opponent,
      result: resultString
    };
  };

  const currentWeekMatch = getPlayerCupMatchForWeek(week) || getPlayerMatchForWeek(week);
  const currentDayPlan = getDayPlan(day);
  const todaysTasks = getEffectiveTasksForDay(day, club.gameMode);
  const allTodaysTasksComplete = todaysTasks.every(task => completedTaskIds.has(task.id));
  const unreadInbox = (world.inbox || []).filter(i => !i.read).length;
  const financesPreview = computeWeeklyFinances(club, world, { incomeMultiplier: difficultyConfig(world).income });

  const allComparablePlayers = [...club.squad, ...club.academy];
  const comparePlayers = compareIds
    .map(id => allComparablePlayers.find(p => p.id === id))
    .filter(Boolean);

  const playerSchedule = schedule.map(w => {
    if (!w.matches) return { week: w.week, opponent: null, played: false, result: null };
    const match = w.matches.find(m => m.home === club.name || m.away === club.name);
    return {
      week: w.week,
      opponent: match ? (match.home === club.name ? match.away : match.home) : null,
      played: match ? match.played : false,
      result: match && match.played ? `${match.homeGoals} - ${match.awayGoals}` : null,
      isHome: match ? match.home === club.name : true,
      homeGoals: match ? match.homeGoals : null,
      awayGoals: match ? match.awayGoals : null
    };
  });

  // Thursday's "Opponent Analysis" activity in Tactics.
  const upcomingOpponentClub = currentWeekMatch && !currentWeekMatch.played
    ? world.aiClubs.find(c => c.name === currentWeekMatch.opponent)
    : null;

  // Real recent-form data for the Dashboard (most recent result first).
  const recentForm = playerSchedule
    .filter(m => m.played && m.result)
    .slice(-5)
    .reverse()
    .map(m => {
      const ourGoals = m.isHome ? m.homeGoals : m.awayGoals;
      const theirGoals = m.isHome ? m.awayGoals : m.homeGoals;
      if (ourGoals > theirGoals) return 'W';
      if (ourGoals < theirGoals) return 'L';
      return 'D';
    });

  if (!gameStarted) {
    const latestSave = savedGames.length > 0
      ? [...savedGames].sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt))[0]
      : null;

    return (
      <div id="home-screen">
        <div className="home-title-container">
          <span className="home-subtitle">Football Academy Simulator</span>
          <h1>Dynasty Academy Manager</h1>
          <div className="home-title-divider">
            <span className="divider-line"></span>
            <span className="divider-ball">⚽</span>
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
                    onChange={event => { importSavedGame(event.target.files[0]); event.target.value = ''; }}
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
                const summary = save.summary || {
                  season: save.data?.season ?? 1,
                  week: save.data?.week ?? 1,
                  mode: save.data?.club?.gameMode,
                  tier: save.data?.world?.playerTier,
                  balance: save.data?.club?.balance,
                  academyLevel: save.data?.club?.academyLevel
                };
                const leagueName = summary.tier ? LEAGUE_TIERS[summary.tier - 1]?.name : null;
                return (
                  <div key={save.id} className="save-slot">
                    <button className="save-slot-load" onClick={() => loadSavedGame(save.id)}>
                      <strong>{save.slotName}</strong>
                      <span>
                        {save.clubName || save.data?.club?.name || 'Unknown Club'}
                        {summary.mode ? ` • ${getModeLabel(summary.mode)}` : ''}
                      </span>
                      <small>
                        Season {summary.season}, Week {summary.week}
                        {leagueName ? ` • ${leagueName}` : ''}
                        {typeof summary.balance === 'number' ? ` • $${summary.balance.toLocaleString()}` : ''}
                        {summary.academyLevel ? ` • Academy Lv ${summary.academyLevel}` : ''}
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
          <div className="home-panel">
            <div className="home-panel-header">
              <h2>New Save Setup</h2>
              <button className="text-button" onClick={() => setHomeMode('menu')}>Back</button>
            </div>
            <div className="setup-grid">
              <label>
                Save Name
                <input className="text-input" value={newSaveForm.slotName} onChange={event => setNewSaveForm(prev => ({ ...prev, slotName: event.target.value }))} />
              </label>
              <label>
                Game Mode
                <select className="text-input" value={newSaveForm.gameMode} onChange={event => setNewSaveForm(prev => ({
                  ...prev,
                  gameMode: event.target.value,
                  startingBudget: event.target.value === GAME_MODES.FOUNDER ? 0 : (prev.startingBudget || defaultNewSaveForm.startingBudget),
                  academyFocus: event.target.value === GAME_MODES.FOUNDER ? 45 : prev.academyFocus
                }))}>
                  <option value={GAME_MODES.DYNASTY}>Dynasty Mode - Everything, long-term legacy</option>
                  <option value={GAME_MODES.MANAGER}>Manager Mode - First team; the academy runs itself</option>
                  <option value={GAME_MODES.COACH}>Coach Mode - Squad, tactics, matchday</option>
                  <option value={GAME_MODES.FOUNDER}>Founder Mode - League Two hardcore start</option>
                </select>
              </label>
              <label>
                Difficulty
                <select className="text-input" value={newSaveForm.difficulty} onChange={event => setNewSaveForm(prev => ({ ...prev, difficulty: event.target.value }))}>
                  {Object.entries(DIFFICULTIES).map(([id, d]) => (
                    <option key={id} value={id}>{d.name} - {d.description}</option>
                  ))}
                </select>
              </label>
              <label>
                Academy DNA
                <select className="text-input" value={newSaveForm.dnaType} onChange={event => setNewSaveForm(prev => ({ ...prev, dnaType: event.target.value }))}>
                  {Object.entries(DNA_TYPES).map(([id, d]) => (
                    <option key={id} value={id}>{d.name} - {d.description}</option>
                  ))}
                </select>
              </label>
              <label>
                Club Name
                <input className="text-input" value={newSaveForm.clubName} onChange={event => setNewSaveForm(prev => ({ ...prev, clubName: event.target.value }))} />
              </label>
              <label>
                Manager Name
                <input className="text-input" value={newSaveForm.managerName} onChange={event => setNewSaveForm(prev => ({ ...prev, managerName: event.target.value }))} />
              </label>
              <label>
                Stadium Name
                <input className="text-input" value={newSaveForm.stadiumName} onChange={event => setNewSaveForm(prev => ({ ...prev, stadiumName: event.target.value }))} />
              </label>
              <label>
                Starting Budget
                <select className="text-input" value={newSaveForm.startingBudget} disabled={newSaveForm.gameMode === GAME_MODES.FOUNDER} onChange={event => setNewSaveForm(prev => ({ ...prev, startingBudget: Number(event.target.value) }))}>
                  <option value={0}>Founder - $0</option>
                  <option value={500000}>Lean - $500,000</option>
                  <option value={1000000}>Standard - $1,000,000</option>
                  <option value={2500000}>Ambitious - $2,500,000</option>
                </select>
              </label>
              <label>
                Academy Focus
                <input type="range" min="40" max="95" value={newSaveForm.academyFocus} disabled={newSaveForm.gameMode === GAME_MODES.FOUNDER} onChange={event => setNewSaveForm(prev => ({ ...prev, academyFocus: Number(event.target.value) }))} />
                <span>{newSaveForm.academyFocus}</span>
              </label>
              <label>
                Attacking Style
                <input type="range" min="30" max="95" value={newSaveForm.attackingStyle} onChange={event => setNewSaveForm(prev => ({ ...prev, attackingStyle: Number(event.target.value) }))} />
                <span>{newSaveForm.attackingStyle}</span>
              </label>
            </div>
            <button className="home-menu-button primary" onClick={startNewSave}>
              Create Save
            </button>
          </div>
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
      <Sidebar
        activeView={view}
        gameMode={club.gameMode}
        availableViews={getAvailableViews(club.gameMode)}
        unreadCount={unreadInbox}
        onNavigate={navigateToView}
        onOpenCalendar={() => setShowCalendarModal(true)}
        onReturnHome={returnHome}
        onSaveGame={() => saveGame()}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <main id="main-content" className={settings.compactTables ? 'compact-tables' : ''}>
        <div className="mobile-header-bar">
          <button
            style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.2)', color: 'white', padding: '6px 12px', borderRadius: '8px', cursor: 'pointer', fontSize: '1.1rem' }}
            onClick={() => setMobileSidebarOpen(prev => !prev)}
          >
            ☰ Menu
          </button>
          <span style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--accent-color)' }}>{club.name}</span>
        </div>

        <header className="topbar">
          <div className="topbar-left">
            <div className="manager-profile">
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '4px' }}>
                  {getModeLabel(club.gameMode)} • {LEAGUE_TIERS[world.playerTier - 1].name} • Rep {world.managerRep ?? 40}
                </p>
                <p style={{ fontWeight: 800, fontSize: '1.25rem' }}>{club.managerName || 'Academy Director'}</p>
                {saveMessage && <p className="save-message">{saveMessage}</p>}
            </div>
          </div>
            <div className="topbar-actions">
                <button
                  className="topbar-button"
                  onClick={handleAdvanceDay}
                  disabled={!allTodaysTasksComplete}
                  title={allTodaysTasksComplete ? undefined : `Complete today's tasks first (${todaysTasks.filter(t => !completedTaskIds.has(t.id)).length} remaining)`}
                >
                  Advance Day
                </button>
                <div className="budget-badge">
                  <span>Budget</span>
                  <strong>${club.balance.toLocaleString()}</strong>
                </div>
            </div>
        </header>

        {view === 'dashboard' && <Dashboard club={club} nextMatch={currentWeekMatch} week={week} day={day} dayPlan={currentDayPlan} tasks={todaysTasks} completedTaskIds={completedTaskIds} recentForm={recentForm} scoutReportsCount={scoutReports.length} onNavigate={navigateToView} onPlayerClick={setSelectedPlayer} />}
        {view === 'inbox' && <Inbox inbox={world.inbox} onAction={handleInboxAction} />}
        {view === 'squad' && <Squad squad={club.squad} onPlayerClick={setSelectedPlayer} compareIds={compareIds} onToggleCompare={toggleCompareSelection} />}
        {view === 'academy' && <Academy academy={club.academy} onPlayerClick={setSelectedPlayer} onPromote={promotePlayer} compareIds={compareIds} onToggleCompare={toggleCompareSelection} />}
        {view === 'youth-competitions' && (
          <YouthCompetitions
            youth={world.youth}
            academy={club.academy}
            clubName={club.name}
            week={week}
            youthTactics={club.youthTactics || defaultYouthTactics()}
            onYouthTacticsChange={updateYouthTactics}
            onPreviewMatch={previewYouthMatch}
            onPlayerClick={setSelectedPlayer}
          />
        )}
        {view === 'recruitment' && (
          <Recruitment
            club={club}
            targets={world.recruitmentTargets || []}
            onFindTargets={findRecruitTargets}
            onRecruitAction={handleRecruitAction}
            onProtectionAction={handleProtectionAction}
            onPlayerClick={setSelectedPlayer}
            hasMentor={hasStaff(club, 'mentor')}
            message={recruitMessage}
          />
        )}
        {view === 'league' && <League schedule={schedule} clubName={club.name} currentWeek={week} leagueName={LEAGUE_TIERS[world.playerTier - 1].name} />}
        {view === 'competitions' && <Competitions world={world} clubName={club.name} />}
        {view === 'scouting' && <Scouting reports={scoutReports} onGenerateReports={generateScoutReports} onShortlist={addScoutTarget} onDismiss={dismissScoutedPlayer} transferTargets={transferTargets} recruitmentTargets={world.recruitmentTargets || []} staffRevealLevel={scoutRevealLevel(club)} onPlayerClick={setSelectedPlayer} />}
        {view === 'shortlist' && <Shortlist targets={transferTargets} balance={club.balance} week={week} onBid={bidOnTarget} onDismiss={dismissScoutedPlayer} staffRevealLevel={scoutRevealLevel(club)} onPlayerClick={setSelectedPlayer} />}
        {view === 'tactics' && <Tactics club={club} dna={club.dna} squad={club.squad} tactics={club.tactics || DEFAULT_TACTICS} opponent={upcomingOpponentClub} onChange={updateTactics} onDnaChange={updateDna} onPlayerClick={setSelectedPlayer} />}
        {view === 'training' && (
          <Training
            club={club}
            onSetFocus={setTrainingFocus}
            onSetMentor={setMentor}
            onPlayerClick={setSelectedPlayer}
            mentors={(club.staffList || []).filter(s => s.role === 'mentor').map(s => ({ id: s.id, name: s.name }))}
          />
        )}
        {view === 'matchday' && (
          liveMatchActive && liveMatchRef.current ? (
            <LiveMatch live={liveMatchRef.current} onFinish={finishLiveMatch} />
          ) : (
            <Matchday club={club} nextMatch={currentWeekMatch} week={week} day={day} schedule={playerSchedule} onPlayMatch={startMatchday} autoAdvance={settings.autoAdvanceAfterMatch} lastReport={lastMatchReport} />
          )
        )}
        {view === 'transfers' && (
          <Transfers
            club={club}
            balance={club.balance}
            week={week}
            incomingOffers={world.incomingOffers || []}
            onRespondOffer={respondToOffer}
            transferList={club.transferList || []}
            onToggleList={toggleTransferList}
            agentOffer={world.agentOffer}
            onAgentOfferResponse={respondToAgentOffer}
            onLoanOut={loanOutPlayer}
            onPlayerClick={setSelectedPlayer}
            message={transferMessage}
          />
        )}
        {view === 'contracts' && <Contracts club={club} onOffer={offerContract} onPlayerClick={setSelectedPlayer} message={contractMessage} />}
        {view === 'staff' && <StaffScreen club={club} staffMarket={world.staffMarket || []} onHire={hireStaff} onFire={fireStaff} />}
        {view === 'finances' && <Finances club={club} world={world} finances={world.weeklyReport?.finance || financesPreview} onAcceptSponsor={acceptSponsor} onExpandStadium={expandStadium} />}
        {view === 'analytics' && <Analytics club={club} schedule={playerSchedule} weeklyWageBill={calculateWageBill()} report={world.weeklyReport} onPlayerClick={setSelectedPlayer} />}
        {view === 'facilities' && (
          <Facilities
            facilities={club.facilities}
            balance={club.balance}
            costMultiplier={club.hardcoreRules?.expensiveFacilityUpgrades ? 150000 : 75000}
            onUpgrade={upgradeFacility}
            academyLevel={club.academyLevel || 1}
            academyUpgrade={world.academyUpgrade}
            onUpgradeAcademy={upgradeAcademy}
          />
        )}
        {view === 'legacy' && <Legacy world={world} club={club} />}
        {view === 'settings' && <Settings clubName={club.name} gameMode={club.gameMode} difficulty={world.difficulty} settings={settings} onClubNameChange={updateClubName} onSettingsChange={setSettings} />}
      </main>

      {compareIds.length > 0 && !showCompareModal && (
        <div className="compare-bar">
          {comparePlayers.map(p => (
            <div key={p.id} className="compare-bar-chip">
              <span>{p.name}</span>
              <button onClick={() => removeFromCompare(p.id)} title="Remove">&times;</button>
            </div>
          ))}
          <button
            className="compare-bar-btn primary"
            disabled={compareIds.length < 2}
            onClick={() => setShowCompareModal(true)}
          >
            📊 Compare ({compareIds.length})
          </button>
          <button className="compare-bar-btn secondary" onClick={clearCompareSelection}>Clear</button>
        </div>
      )}

      <PlayerModal
        player={selectedPlayer}
        onClose={() => setSelectedPlayer(null)}
        isInCompare={selectedPlayer ? compareIds.includes(selectedPlayer.id) : false}
        onToggleCompare={toggleCompareSelection}
      />
      {showCompareModal && (
        <PlayerCompareModal
          players={comparePlayers}
          onClose={() => setShowCompareModal(false)}
          onRemove={removeFromCompare}
        />
      )}
      <CalendarModal
        show={showCalendarModal}
        onClose={() => setShowCalendarModal(false)}
        schedule={schedule}
        clubName={club.name}
        currentWeek={week}
        currentDay={day}
      />
    </div>
  );
}

export default App;
