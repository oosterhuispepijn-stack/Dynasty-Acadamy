import React, { useState, useEffect, useCallback, useRef } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import Squad from './components/Squad';
import Academy from './components/Academy';
import League from './components/League';
import PlayerModal from './components/PlayerModal';
import Scouting from './components/Scouting';
import Tactics from './components/Tactics';
import Matchday from './components/Matchday';
import Transfers from './components/Transfers';
import Analytics from './components/Analytics';
import Facilities from './components/Facilities';
import Settings from './components/Settings';
import { generateRandomPlayer, generateAcademyIntake, developPlayerAttributes } from './logic/player';
import { MatchEngine } from './logic/match';
import CalendarModal from './components/CalendarModal';
import { getDateForWeekAndDay } from './logic/dateUtils';
import './App.css';

const LEGACY_SAVE_KEY = 'dynasty-academy-save';
const SAVE_LIST_KEY = 'dynasty-academy-saves';

const GAME_MODES = {
  COACH: 'coach',
  FOUNDER: 'founder',
  DYNASTY: 'dynasty'
};

const COACH_MODE_VIEWS = ['dashboard', 'squad', 'league', 'tactics', 'matchday', 'settings'];

const getAvailableViews = (gameMode) => (
  gameMode === GAME_MODES.COACH ? COACH_MODE_VIEWS : null
);

const getSafeView = (targetView, gameMode) => {
  const availableViews = getAvailableViews(gameMode);
  if (!availableViews || availableViews.includes(targetView)) return targetView;
  return 'dashboard';
};

const getModeLabel = (gameMode) => {
  if (gameMode === GAME_MODES.COACH) return 'Coach Mode';
  if (gameMode === GAME_MODES.FOUNDER) return 'Founder Mode';
  return 'Dynasty Mode';
};

const createDefaultSettings = (gameMode = GAME_MODES.DYNASTY) => ({
  autoAdvanceAfterMatch: false,
  youthFocus: gameMode !== GAME_MODES.FOUNDER,
  compactTables: false,
  hardcoreRules: gameMode === GAME_MODES.FOUNDER
});

const createDefaultFacilities = () => ({
  trainingGround: 1,
  youthCampus: 1,
  medicalCenter: 1,
  dataHub: 1
});

const WEEKLY_GAMEPLAY_LOOP = [
  {
    day: 1,
    name: 'Monday',
    focus: 'Training Centre',
    summary: 'Plan training, individual sessions, mentoring, and recovery.',
    activities: [
      { id: 'training-plan', title: 'Plan Weekly Training', description: 'Review squad readiness and set the week up from the tactics room.', view: 'tactics', action: 'Open Tactics' },
      { id: 'recovery-check', title: 'Recovery Check', description: 'Check match fitness and form before the workload ramps up.', view: 'squad', action: 'Review Squad' },
      { id: 'mentor-review', title: 'Mentor Notes', description: 'Identify young players who need senior guidance this week.', view: 'academy', action: 'Review Academy' }
    ]
  },
  {
    day: 2,
    name: 'Tuesday',
    focus: 'Scouting Day',
    summary: 'Review reports, observe targets, and line up trials.',
    activities: [
      { id: 'scout-reports', title: 'Review Scout Reports', description: 'Send scouts out or shortlist the most interesting targets.', view: 'scouting', action: 'Open Scouting' },
      { id: 'trial-list', title: 'Trial Shortlist', description: 'Compare potential recruits before transfer action.', view: 'transfers', action: 'View Shortlist' }
    ]
  },
  {
    day: 3,
    name: 'Wednesday',
    focus: 'Academy Review',
    summary: 'Review academy progression and first-team readiness.',
    activities: [
      { id: 'academy-progress', title: 'Academy Age-Group Review', description: 'Check prospect ratings, potential, and promotion candidates.', view: 'academy', action: 'Open Academy' },
      { id: 'development-progress', title: 'Development Progress', description: 'Scan top prospects and squad value indicators.', view: 'analytics', action: 'Open Analytics' }
    ]
  },
  {
    day: 4,
    name: 'Thursday',
    focus: 'Tactics Day',
    summary: 'Prepare the match plan, opponent approach, and tactical identity.',
    activities: [
      { id: 'opponent-analysis', title: 'Opponent Analysis', description: 'Review the upcoming fixture and tune your attacking style.', view: 'tactics', action: 'Adjust Tactics' },
      { id: 'match-squad', title: 'Match Squad Check', description: 'Inspect the best available players before matchday.', view: 'squad', action: 'Manage Squad' }
    ]
  },
  {
    day: 5,
    name: 'Friday',
    focus: 'Club Day',
    summary: 'Handle contracts, finances, sponsors, and player conversations.',
    activities: [
      { id: 'club-finance', title: 'Financial Review', description: 'Check wage pressure, balance, and facility investment options.', view: 'facilities', action: 'Review Facilities' },
      { id: 'player-conversations', title: 'Player Conversations', description: 'Review contracts, happiness, form, and squad status.', view: 'squad', action: 'Review Squad' }
    ]
  },
  {
    day: 6,
    name: 'Saturday',
    focus: 'Matchday',
    summary: 'Play the league match and manage the result.',
    activities: [
      { id: 'play-match', title: 'First-Team Fixture', description: 'Play or review the scheduled senior league match.', view: 'matchday', action: 'Go To Matchday' },
      { id: 'league-table', title: 'League Context', description: 'Check fixtures, results, and the table around the match.', view: 'league', action: 'Open League' }
    ]
  },
  {
    day: 7,
    name: 'Sunday',
    focus: 'Weekly Report',
    summary: 'Review development, financial impact, results, and next steps.',
    activities: [
      { id: 'weekly-report', title: 'Weekly Report', description: 'Review record, top scorer, average age, wage bill, and key prospects.', view: 'analytics', action: 'Open Analytics' },
      { id: 'next-week', title: 'Plan Next Week', description: 'Save the game and advance to Monday when ready.', view: 'dashboard', action: 'Stay Dashboard' }
    ]
  }
];

const getDayPlan = (day) => WEEKLY_GAMEPLAY_LOOP.find(item => item.day === day) || WEEKLY_GAMEPLAY_LOOP[0];

const defaultNewSaveForm = {
  slotName: 'New Dynasty',
  gameMode: GAME_MODES.DYNASTY,
  clubName: 'Dynasty FC',
  managerName: 'Academy Director',
  stadiumName: 'Dynasty Arena',
  startingBudget: 1000000,
  academyFocus: 80,
  attackingStyle: 65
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
  const [playerIdCounter, setPlayerIdCounter] = useState(1);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [scoutReports, setScoutReports] = useState([]);
  const [transferTargets, setTransferTargets] = useState([]);
  const [settings, setSettings] = useState({
    ...createDefaultSettings()
  });
  const [club, setClub] = useState({
    name: "Dynasty FC",
    gameMode: GAME_MODES.DYNASTY,
    balance: 1000000,
    reputation: 72,
    level: 8,
    prestige: 68,
    academyLevel: 3,
    squad: [],
    academy: [],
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
    dna: {
      academyFocus: 80,
      attackingStyle: 65,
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
    for (let i = 0; i < 6; i++) {
      initialAcademy.push(generateRandomPlayer(currentId++, 14, 16, true));
    }

    return { initialSquad, initialAcademy, currentId };
  }, []);

  const generateSchedule = useCallback((seasonNum, playerClubName = 'Dynasty FC', leagueName = 'League Championship') => {
    const standardTeams = [
      playerClubName,
      "United FC",
      "City United",
      "Town Rovers",
      "Athletic Park",
      "Empire FC",
      "Westside FC",
      "North End",
      "Southside Albion",
      "Eastgate United",
      "Forest Green",
      "Coastal FC",
      "Riverside Ath",
      "Valley Rovers",
      "Summit City",
      "Metro FC",
      "Crown Rovers",
      "Apex United"
    ];
    const leagueTwoTeams = [
      playerClubName,
      "Harbor Town",
      "Ironbridge FC",
      "Old Mill Athletic",
      "Redbrick County",
      "Canal Rovers",
      "Stonefield United",
      "Market Town",
      "Ashford Vale",
      "Borough Rangers",
      "Northgate FC",
      "Southport Borough",
      "Eastmoor Athletic",
      "Westhaven FC",
      "Foundry United",
      "Meadow Park",
      "Riverside Borough",
      "Kingswell Town"
    ];
    const teamsList = leagueName === 'League Two' ? leagueTwoTeams : standardTeams;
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

    setPlayerIdCounter(currentId);
    setClub(prev => ({ 
      ...prev, 
      squad: initialSquad, 
      academy: initialAcademy,
      staff: {
        headOfYouth: { name: "Marcus Thorne", skill: 75, wage: 5000 },
        coach: { name: "Elena Rodriguez", skill: 82, wage: 8000 },
      },
      dna: {
        academyFocus: 80,
        attackingStyle: 65,
      }
    }));
    generateSchedule(1);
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
    const startingReputation = isFounderMode ? 12 : 72;
    const startingLevel = isFounderMode ? 1 : 8;
    const startingPrestige = isFounderMode ? 0 : 68;
    const startingAcademyLevel = isFounderMode ? 1 : 3;
    const startingFacilities = createDefaultFacilities();
    const startingStaff = isFounderMode
      ? {
        headOfYouth: { name: "Part-Time Youth Lead", skill: 42, wage: 1200 },
        coach: { name: "Local First-Team Coach", skill: 46, wage: 1500 },
      }
      : {
        headOfYouth: { name: "Marcus Thorne", skill: 75, wage: 5000 },
        coach: { name: "Elena Rodriguez", skill: 82, wage: 8000 },
      };
    const leagueName = isFounderMode ? 'League Two' : 'League Championship';

    setWeek(1);
    setSeason(1);
    setDay(1);
    setView('dashboard');
    setSelectedPlayer(null);
    setPlayerIdCounter(currentId);
    setShowCalendarModal(false);
    setScoutReports([]);
    setTransferTargets([]);
    setActiveSaveId(null);
    setSaveMessage('');
    setSettings(createDefaultSettings(gameMode));
    setClub({
      name: clubName,
      gameMode,
      managerName,
      balance: startingBudget,
      reputation: startingReputation,
      level: startingLevel,
      prestige: startingPrestige,
      academyLevel: startingAcademyLevel,
      leagueName,
      foundedSeason: 1,
      honors: [],
      history: [],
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
      facilities: startingFacilities,
      staff: startingStaff,
      dna: {
        academyFocus: isFounderMode ? 45 : Number(newSaveForm.academyFocus) || defaultNewSaveForm.academyFocus,
        attackingStyle: Number(newSaveForm.attackingStyle) || defaultNewSaveForm.attackingStyle,
      }
    });
    generateSchedule(1, clubName, leagueName);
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
      schedule
    };

    const saveRecord = {
      id: saveId,
      slotName,
      clubName: club.name,
      managerName: club.managerName || 'Academy Director',
      savedAt: new Date().toISOString(),
      data: saveData
    };

    const nextSavedGames = [
      saveRecord,
      ...savedGames.filter(save => save.id !== saveId)
    ];

    localStorage.setItem(SAVE_LIST_KEY, JSON.stringify(nextSavedGames));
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
    week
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
      const loadedClub = saveData.club;
      const loadedGameMode = loadedClub?.gameMode || GAME_MODES.DYNASTY;
      const loadedView = saveData.view === 'finances' ? 'dashboard' : saveData.view ?? 'dashboard';
      setView(getSafeView(loadedView, loadedGameMode));
      setSelectedPlayer(null);
      setPlayerIdCounter(saveData.playerIdCounter ?? 1);
      setShowCalendarModal(false);
      setScoutReports(saveData.scoutReports ?? []);
      setTransferTargets(saveData.transferTargets ?? []);
      setSettings(saveData.settings ?? {
        ...createDefaultSettings(loadedGameMode)
      });
      setClub({ ...loadedClub, gameMode: loadedGameMode });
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

  const continueLatestSave = () => {
    if (savedGames.length === 0) return;
    const latestSave = [...savedGames].sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt))[0];
    loadSavedGame(latestSave.id);
  };

  const calculateWageBill = useCallback(() => {
    const squadWages = club.squad.reduce((sum, p) => sum + p.contract.wage, 0);
    const staffWages = Object.values(club.staff).reduce((sum, s) => sum + (s.wage || 0), 0);
    return squadWages + staffWages;
  }, [club]);

  const processEconomy = useCallback(() => {
    const wages = calculateWageBill();
    const ticketYield = club.hardcoreRules?.reducedTicketYield ? 15 : 25;
    const ticketIncome = club.stadium.capacity * ticketYield;
    const sponsors = club.hardcoreRules?.reducedSponsorIncome ? 2500 : 15000;
    const totalIncome = ticketIncome + sponsors;
    setClub(prev => ({ ...prev, balance: prev.balance + totalIncome - wages }));
  }, [club, calculateWageBill]);

  const updatePlayers = useCallback(() => {
    setClub(prev => {
      const newSquad = prev.squad.map(p => developPlayerAttributes(p, 0.05));
      const academyGrowthChance = 0.08 + (prev.dna.academyFocus / 1000) + (prev.facilities.youthCampus * 0.01);
      const newAcademy = prev.academy.map(p => developPlayerAttributes(p, academyGrowthChance));
      return { ...prev, squad: newSquad, academy: newAcademy };
    });
  }, []);

  const finishWeek = useCallback(() => {
    if (Math.random() < 0.1) {
      const newTalent = generateRandomPlayer(playerIdCounter, 14, 15, true);
      setPlayerIdCounter(prev => prev + 1);
      setClub(prev => ({ ...prev, academy: [...prev.academy, newTalent] }));
    }

    if (week >= 34) {
      setWeek(1);
      const nextSeason = season + 1;
      setSeason(nextSeason);
      generateSchedule(nextSeason, club.name, club.leagueName || 'League Championship');

      const intake = generateAcademyIntake(playerIdCounter, 5);
      setPlayerIdCounter(prev => prev + 5);
      setClub(prev => ({ ...prev, academy: [...prev.academy, ...intake] }));
    } else {
      setWeek(prev => prev + 1);
    }
  }, [club.name, generateSchedule, playerIdCounter, season, week]);

  const advanceWeek = () => {
    processEconomy();
    updatePlayers();
    finishWeek();
  };

  const advanceDay = () => {
    if (day >= 7) {
      setDay(1);
      advanceWeek();
    } else {
      setDay(prev => prev + 1);
    }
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

  const playMatchday = () => {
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

    const opponentName = playerMatch.home === club.name ? playerMatch.away : playerMatch.home;
    const rivalSquad = Array(11).fill(null).map(() => generateRandomPlayer(0, 20, 30));

    const isPlayerHome = playerMatch.home === club.name;
    const homeTeamObj = isPlayerHome ? club : { name: opponentName, squad: rivalSquad };
    const awayTeamObj = isPlayerHome ? { name: opponentName, squad: rivalSquad } : club;

    const result = MatchEngine.simulate(homeTeamObj, awayTeamObj);

    const simulatedMatches = currentWeekSchedule.matches.map(m => {
      if (m.home === club.name || m.away === club.name) {
        return {
          ...m,
          played: true,
          homeGoals: result.homeGoals,
          awayGoals: result.awayGoals
        };
      } else {
        const homeGoalsComp = Math.floor(Math.random() * 4);
        const awayGoalsComp = Math.floor(Math.random() * 3);
        return {
          ...m,
          played: true,
          homeGoals: homeGoalsComp,
          awayGoals: awayGoalsComp
        };
      }
    });

    setSchedule(prev => prev.map(w =>
      w.week === week ? { ...w, matches: simulatedMatches } : w
    ));

    setClub(prev => {
      const newSquad = prev.squad.map(p => {
        if (result.playedPlayers.includes(p.id)) {
          const goalsInMatch = result.scorers.filter(id => id === p.id).length;
          const isWinner = (isPlayerHome && result.result === 'H') || (!isPlayerHome && result.result === 'A');
          const isDraw = result.result === 'D';
          return {
            ...p,
            form: Math.max(1, Math.min(100, p.form + (isWinner ? 5 : isDraw ? 1 : -3))),
            stats: {
              ...p.stats,
              appearances: p.stats.appearances + 1,
              goals: p.stats.goals + goalsInMatch
            }
          };
        }
        return p;
      });

      const isWinner = (isPlayerHome && result.result === 'H') || (!isPlayerHome && result.result === 'A');
      const isDraw = result.result === 'D';

      return {
        ...prev,
        squad: newSquad,
        reputation: Math.max(1, Math.min(100, prev.reputation + (isWinner ? 1 : isDraw ? 0 : -1)))
      };
    });

    processEconomy();
    updatePlayers();
    if (settings.autoAdvanceAfterMatch) {
      autosavePendingRef.current = true;
      advanceDay();
    }

    return {
      ok: true,
      message: `${playerMatch.home} ${result.homeGoals} - ${result.awayGoals} ${playerMatch.away}`
    };
  };

  const generateScoutReports = () => {
    const academyBiasCount = settings.youthFocus ? 3 : 1;
    const reports = Array.from({ length: 4 }, (_, index) => {
      const player = generateRandomPlayer(playerIdCounter + index, 15, 22, index < academyBiasCount);
      return {
        ...player,
        askingPrice: Math.max(20000, Math.floor(player.skill * player.potential * 55)),
        scoutGrade: Math.min(99, Math.floor((player.potential * 0.65) + (player.skill * 0.35))),
        watched: 1
      };
    });
    setPlayerIdCounter(prev => prev + reports.length);
    setScoutReports(reports);
  };

  const handleAdvanceDay = () => {
    autosavePendingRef.current = true;
    advanceDay();
    setSaveMessage('');
  };

  const requestYouthIntakeReport = () => {
    const intake = generateAcademyIntake(playerIdCounter, 3);
    setPlayerIdCounter(prev => prev + intake.length);
    setClub(prev => ({ ...prev, academy: [...prev.academy, ...intake] }));
    setView('academy');
    setSaveMessage('Youth intake report added 3 academy prospects');
  };

  const returnHome = () => {
    setGameStarted(false);
    setHomeMode('menu');
    setSaveMessage('');
  };

  const navigateToView = (targetView) => {
    setView(getSafeView(targetView, club.gameMode));
  };

  const addScoutTarget = (playerId) => {
    const target = scoutReports.find(p => p.id === playerId);
    if (!target || transferTargets.some(p => p.id === playerId)) return;
    setTransferTargets(prev => [...prev, target]);
  };

  const signTransferTarget = (playerId) => {
    const target = transferTargets.find(p => p.id === playerId);
    if (!target || club.balance < target.askingPrice) return;
    setClub(prev => ({
      ...prev,
      balance: prev.balance - target.askingPrice,
      squad: [...prev.squad, target]
    }));
    setTransferTargets(prev => prev.filter(p => p.id !== playerId));
  };

  const updateTactics = (field, value) => {
    setClub(prev => ({
      ...prev,
      dna: {
        ...prev.dna,
        [field]: Number(value)
      }
    }));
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

  const currentWeekMatch = getPlayerMatchForWeek(week);
  const currentDayPlan = getDayPlan(day);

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

  if (!gameStarted) {
    const latestSave = savedGames.length > 0
      ? [...savedGames].sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt))[0]
      : null;

    return (
      <div id="home-screen">
        <h1>Dynasty Academy Manager</h1>
        {homeMode === 'menu' && (
          <div className="home-menu">
            <button className="home-menu-button" onClick={() => setHomeMode('load')} disabled={savedGames.length === 0}>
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
              <button className="text-button" onClick={() => setHomeMode('menu')}>Back</button>
            </div>
            <div className="save-list">
              {savedGames.map(save => (
                <button key={save.id} className="save-slot" onClick={() => loadSavedGame(save.id)}>
                  <strong>{save.slotName}</strong>
                  <span>{save.clubName || save.data?.club?.name || 'Unknown Club'}</span>
                  <small>Season {save.data?.season ?? 1}, Week {save.data?.week ?? 1} - {new Date(save.savedAt).toLocaleString()}</small>
                </button>
              ))}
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
                  <option value={GAME_MODES.DYNASTY}>Dynasty Mode - Full MVP</option>
                  <option value={GAME_MODES.COACH}>Coach Mode - Squad, tactics, matchday</option>
                  <option value={GAME_MODES.FOUNDER}>Founder Mode - League Two hardcore start</option>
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

  return (
    <div id="app">
      <Sidebar
        week={week}
        season={season}
        day={day}
        activeView={view}
        gameMode={club.gameMode}
        dayPlan={currentDayPlan}
        availableViews={getAvailableViews(club.gameMode)}
        onNavigate={navigateToView}
        onNextWeek={handleAdvanceDay}
        onOpenCalendar={() => setShowCalendarModal(true)}
        onReturnHome={returnHome}
        onSaveGame={() => saveGame()}
      />

      <main id="main-content" className={settings.compactTables ? 'compact-tables' : ''}>
        <header className="topbar">
          <div className="topbar-left">
            <div className="manager-profile">
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '4px' }}>{club.gameMode === GAME_MODES.DYNASTY ? 'Manager Level ' + club.level : getModeLabel(club.gameMode)}</p>
                <p style={{ fontWeight: 800, fontSize: '1.25rem' }}>{club.managerName || 'Academy Director'}</p>
                {saveMessage && <p className="save-message">{saveMessage}</p>}
            </div>
          </div>
            <div className="topbar-actions">
                <button className="topbar-button" onClick={handleAdvanceDay}>Advance Day</button>
                <div className="budget-badge">
                  <span>Budget</span>
                  <strong>${club.balance.toLocaleString()}</strong>
                </div>
            </div>
        </header>

        {view === 'dashboard' && <Dashboard club={club} nextMatch={currentWeekMatch} week={week} day={day} dayPlan={currentDayPlan} onNavigate={navigateToView} />}
        {view === 'squad' && <Squad squad={club.squad} onPlayerClick={setSelectedPlayer} />}
        {view === 'academy' && <Academy academy={club.academy} onPlayerClick={setSelectedPlayer} onPromote={promotePlayer} />}
        {view === 'league' && <League schedule={schedule} clubName={club.name} currentWeek={week} leagueName={club.leagueName} />}
        {view === 'scouting' && <Scouting reports={scoutReports} onGenerateReports={generateScoutReports} onShortlist={addScoutTarget} transferTargets={transferTargets} />}
        {view === 'tactics' && <Tactics dna={club.dna} squad={club.squad} onChange={updateTactics} />}
        {view === 'matchday' && <Matchday club={club} nextMatch={currentWeekMatch} week={week} day={day} schedule={playerSchedule} onPlayMatch={playMatchday} autoAdvance={settings.autoAdvanceAfterMatch} />}
        {view === 'transfers' && <Transfers targets={transferTargets} balance={club.balance} onSign={signTransferTarget} onScout={generateScoutReports} />}
        {view === 'analytics' && <Analytics club={club} schedule={playerSchedule} weeklyWageBill={calculateWageBill()} />}
        {view === 'facilities' && <Facilities facilities={club.facilities} balance={club.balance} costMultiplier={club.hardcoreRules?.expensiveFacilityUpgrades ? 150000 : 75000} onUpgrade={upgradeFacility} />}
        {view === 'settings' && <Settings clubName={club.name} gameMode={club.gameMode} settings={settings} onClubNameChange={updateClubName} onSettingsChange={setSettings} />}
      </main>

      {false && (
      <aside id="insights-panel">
        <h3 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: '24px' }}>Club Intelligence</h3>
        <div className="card" style={{ background: 'rgba(6, 182, 212, 0.1)', borderColor: 'var(--accent-color)', marginBottom: '24px' }}>
            <h4 style={{ color: 'var(--accent-color)', fontSize: '0.875rem', fontWeight: 800, marginBottom: '8px', textTransform: 'uppercase' }}>Golden Generation Incoming!</h4>
            <p style={{ fontSize: '0.875rem', lineHeight: 1.5, color: 'rgba(255,255,255,0.8)' }}>Our U17 squad is currently on a winning streak. 3 wonderkids are developing rapidly.</p>
        </div>
        <div style={{ padding: '0 8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem', marginBottom: '20px' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Academy Prestige</span>
                <span style={{ fontWeight: 700 }}>⭐ {club.prestige}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem', marginBottom: '20px' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Reputation</span>
                <span style={{ fontWeight: 700 }}>📈 {club.reputation}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem', marginBottom: '20px' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Current Form</span>
                <span style={{ fontWeight: 700, color: 'var(--success-color)' }}>🔥 5 Wins</span>
            </div>
        </div>
      </aside>
      )}

      <PlayerModal player={selectedPlayer} onClose={() => setSelectedPlayer(null)} />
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
