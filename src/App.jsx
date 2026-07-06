import React, { useState, useEffect, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import Squad from './components/Squad';
import Academy from './components/Academy';
import League from './components/League';
import Finances from './components/Finances';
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

const SAVE_KEY = 'dynasty-academy-save';

function App() {
  const [gameStarted, setGameStarted] = useState(false);
  const [hasSavedGame, setHasSavedGame] = useState(() => Boolean(localStorage.getItem(SAVE_KEY)));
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
    autoAdvanceAfterMatch: false,
    youthFocus: true,
    compactTables: false
  });
  const [club, setClub] = useState({
    name: "Dynasty FC",
    balance: 1000000,
    reputation: 72,
    level: 8,
    prestige: 68,
    squad: [],
    academy: [],
    stadium: {
      name: "Dynasty Arena",
      capacity: 2500,
    },
    facilities: {
      trainingGround: 1,
      youthCampus: 1,
      medicalCenter: 1,
      dataHub: 1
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

  const generateSchedule = useCallback((seasonNum) => {
    const teamsList = [
      "Dynasty FC",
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

    setWeek(1);
    setSeason(1);
    setDay(1);
    setView('dashboard');
    setSelectedPlayer(null);
    setPlayerIdCounter(currentId);
    setShowCalendarModal(false);
    setScoutReports([]);
    setTransferTargets([]);
    setSettings({
      autoAdvanceAfterMatch: false,
      youthFocus: true,
      compactTables: false
    });
    setClub({
      name: "Dynasty FC",
      balance: 1000000,
      reputation: 72,
      level: 8,
      prestige: 68,
      squad: initialSquad,
      academy: initialAcademy,
      stadium: {
        name: "Dynasty Arena",
        capacity: 2500,
      },
      facilities: {
        trainingGround: 1,
        youthCampus: 1,
        medicalCenter: 1,
        dataHub: 1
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
    generateSchedule(1);
    setGameStarted(true);
  };

  const saveGame = () => {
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

    localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
    setHasSavedGame(true);
  };

  const loadSavedGame = () => {
    const savedGame = localStorage.getItem(SAVE_KEY);
    if (!savedGame) return;

    try {
      const saveData = JSON.parse(savedGame);
      setWeek(saveData.week ?? 1);
      setSeason(saveData.season ?? 1);
      setDay(saveData.day ?? 1);
      setView(saveData.view ?? 'dashboard');
      setSelectedPlayer(null);
      setPlayerIdCounter(saveData.playerIdCounter ?? 1);
      setShowCalendarModal(false);
      setScoutReports(saveData.scoutReports ?? []);
      setTransferTargets(saveData.transferTargets ?? []);
      setSettings(saveData.settings ?? {
        autoAdvanceAfterMatch: false,
        youthFocus: true,
        compactTables: false
      });
      setClub(saveData.club);
      setSchedule(saveData.schedule ?? []);
      setGameStarted(true);
      setHasSavedGame(true);
    } catch {
      localStorage.removeItem(SAVE_KEY);
      setHasSavedGame(false);
    }
  };

  const calculateWageBill = useCallback(() => {
    const squadWages = club.squad.reduce((sum, p) => sum + p.contract.wage, 0);
    const staffWages = Object.values(club.staff).reduce((sum, s) => sum + (s.wage || 0), 0);
    return squadWages + staffWages;
  }, [club]);

  const processEconomy = useCallback(() => {
    const wages = calculateWageBill();
    const ticketIncome = club.stadium.capacity * 25;
    const sponsors = 15000;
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
      generateSchedule(nextSeason);

      const intake = generateAcademyIntake(playerIdCounter, 5);
      setPlayerIdCounter(prev => prev + 5);
      setClub(prev => ({ ...prev, academy: [...prev.academy, ...intake] }));
    } else {
      setWeek(prev => prev + 1);
    }
  }, [generateSchedule, playerIdCounter, season, week]);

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
    if (settings.autoAdvanceAfterMatch) advanceDay();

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
    const cost = currentLevel * 75000;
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
    return (
      <div id="home-screen">
        <h1>Dynasty Academy Manager</h1>
        <div className="home-menu">
          <button className="home-menu-button" onClick={loadSavedGame} disabled={!hasSavedGame}>
            Load Save
          </button>
          <button className="home-menu-button" onClick={loadSavedGame} disabled={!hasSavedGame}>
            Continue Save
          </button>
          <button className="home-menu-button primary" onClick={startNewSave}>
            Start New Save
          </button>
        </div>
      </div>
    );
  }

  return (
    <div id="app">
      <Sidebar
        week={week}
        season={season}
        day={day}
        balance={club.balance}
        activeView={view}
        onNavigate={setView}
        onNextWeek={advanceDay}
        onOpenCalendar={() => setShowCalendarModal(true)}
      />

      <main id="main-content" className={settings.compactTables ? 'compact-tables' : ''}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
            <div className="manager-profile">
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '4px' }}>Manager Level {club.level}</p>
                <p style={{ fontWeight: 800, fontSize: '1.25rem' }}>Academy Director</p>
            </div>
            <div style={{ display: 'flex', gap: '16px' }}>
                <button className="card" style={{ padding: '12px 24px', fontSize: '0.875rem', fontWeight: 700, cursor: 'pointer' }} onClick={saveGame}>Save Game</button>
                <button className="card" style={{ padding: '12px 24px', fontSize: '0.875rem', fontWeight: 700, cursor: 'pointer' }} onClick={advanceDay}>Advance Day</button>
                <button className="card" style={{ padding: '12px 24px', fontSize: '0.875rem', fontWeight: 700, background: 'var(--accent-color)', color: '#0a0e17', cursor: 'pointer' }} onClick={() => setView('academy')}>Youth Intake Report</button>
            </div>
        </header>

        {view === 'dashboard' && <Dashboard club={club} nextMatch={currentWeekMatch} week={week} day={day} onNavigate={setView} />}
        {view === 'squad' && <Squad squad={club.squad} onPlayerClick={setSelectedPlayer} />}
        {view === 'academy' && <Academy academy={club.academy} onPlayerClick={setSelectedPlayer} onPromote={promotePlayer} />}
        {view === 'league' && <League schedule={schedule} clubName={club.name} currentWeek={week} />}
        {view === 'finances' && <Finances club={club} weeklyWageBill={calculateWageBill()} />}
        {view === 'scouting' && <Scouting reports={scoutReports} onGenerateReports={generateScoutReports} onShortlist={addScoutTarget} transferTargets={transferTargets} />}
        {view === 'tactics' && <Tactics dna={club.dna} squad={club.squad} onChange={updateTactics} />}
        {view === 'matchday' && <Matchday club={club} nextMatch={currentWeekMatch} week={week} day={day} schedule={playerSchedule} onPlayMatch={playMatchday} autoAdvance={settings.autoAdvanceAfterMatch} />}
        {view === 'transfers' && <Transfers targets={transferTargets} balance={club.balance} onSign={signTransferTarget} onScout={generateScoutReports} />}
        {view === 'analytics' && <Analytics club={club} schedule={playerSchedule} weeklyWageBill={calculateWageBill()} />}
        {view === 'facilities' && <Facilities facilities={club.facilities} balance={club.balance} onUpgrade={upgradeFacility} />}
        {view === 'settings' && <Settings clubName={club.name} settings={settings} onClubNameChange={updateClubName} onSettingsChange={setSettings} />}
      </main>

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
