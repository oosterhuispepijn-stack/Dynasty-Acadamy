import React, { useState, useEffect, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import Squad from './components/Squad';
import Academy from './components/Academy';
import Schedule from './components/Schedule';
import Finances from './components/Finances';
import PlayerModal from './components/PlayerModal';
import Scouting from './components/Scouting';
import Tactics from './components/Tactics';
import Matchday from './components/Matchday';
import Transfers from './components/Transfers';
import Analytics from './components/Analytics';
import Facilities from './components/Facilities';
import Settings from './components/Settings';
import CalendarSidebar from './components/CalendarSidebar';
import { generateRandomPlayer, generateAcademyIntake, developPlayerAttributes } from './logic/player';
import { MatchEngine } from './logic/match';
import './App.css';

function App() {
  const [week, setWeek] = useState(1);
  const [season, setSeason] = useState(1);
  const [day, setDay] = useState(1);
  const [view, setView] = useState('dashboard');
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [playerIdCounter, setPlayerIdCounter] = useState(1);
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

  // Initialize game
  useEffect(() => {
    let currentId = 1;
    const initialSquad = [];
    for (let i = 0; i < 20; i++) {
      initialSquad.push(generateRandomPlayer(currentId++, 18, 32));
    }
    const initialAcademy = [];
    for (let i = 0; i < 6; i++) {
      initialAcademy.push(generateRandomPlayer(currentId++, 14, 16, true));
    }
    setPlayerIdCounter(currentId);
    setClub(prev => ({ ...prev, squad: initialSquad, academy: initialAcademy }));
    generateSchedule(1);
  }, []);

  const generateSchedule = useCallback((seasonNum) => {
    const newSchedule = [];
    const opponents = ["United FC", "City United", "Town Rovers", "Athletic Park", "Empire FC"];
    for (let i = 1; i <= 40; i++) {
      const opponent = opponents[Math.floor(Math.random() * opponents.length)];
      newSchedule.push({ week: i, opponent: opponent, played: false, result: null });
    }
    setSchedule(newSchedule);
  }, []);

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

    if (week >= 40) {
      setWeek(1);
      setSeason(prev => prev + 1);
      generateSchedule(season + 1);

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
    const currentMatch = schedule.find(m => m.week === week);
    if (!currentMatch) {
      return { ok: false, message: 'No match scheduled this week.' };
    }
    if (currentMatch.played) {
      return { ok: false, message: 'This match has already been played.' };
    }

    const rivalSquad = Array(11).fill(null).map(() => generateRandomPlayer(0, 20, 30));
    const result = MatchEngine.simulate(club, { squad: rivalSquad });

    setSchedule(prev => prev.map(m =>
      m.week === week ? { ...m, played: true, result: `${result.homeGoals} - ${result.awayGoals}` } : m
    ));

    setClub(prev => {
      const newSquad = prev.squad.map(p => {
        if (result.playedPlayers.includes(p.id)) {
          const goalsInMatch = result.scorers.filter(id => id === p.id).length;
          return {
            ...p,
            form: Math.max(1, Math.min(100, p.form + (result.result === 'H' ? 5 : result.result === 'D' ? 1 : -3))),
            stats: {
              ...p.stats,
              appearances: p.stats.appearances + 1,
              goals: p.stats.goals + goalsInMatch
            }
          };
        }
        return p;
      });

      return {
        ...prev,
        squad: newSquad,
        reputation: Math.max(1, Math.min(100, prev.reputation + (result.result === 'H' ? 1 : result.result === 'A' ? -1 : 0)))
      };
    });

    processEconomy();
    updatePlayers();
    if (settings.autoAdvanceAfterMatch) advanceDay();

    return {
      ok: true,
      message: `${club.name} ${result.homeGoals} - ${result.awayGoals} ${currentMatch.opponent}`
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

  const currentWeekMatch = schedule.find(m => m.week === week);
  const nextMatch = currentWeekMatch && !currentWeekMatch.played
    ? currentWeekMatch
    : schedule.find(m => m.week > week && !m.played);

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
      />

      <main id="main-content" className={settings.compactTables ? 'compact-tables' : ''}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
            <div className="manager-profile">
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '4px' }}>Manager Level {club.level}</p>
                <p style={{ fontWeight: 800, fontSize: '1.25rem' }}>Academy Director</p>
            </div>
            <div style={{ display: 'flex', gap: '16px' }}>
                <button className="card" style={{ padding: '12px 24px', fontSize: '0.875rem', fontWeight: 700, cursor: 'pointer' }} onClick={advanceDay}>Advance Day</button>
                <button className="card" style={{ padding: '12px 24px', fontSize: '0.875rem', fontWeight: 700, background: 'var(--accent-color)', color: '#0a0e17', cursor: 'pointer' }} onClick={() => setView('academy')}>Youth Intake Report</button>
            </div>
        </header>

        {view === 'dashboard' && <Dashboard club={club} nextMatch={currentWeekMatch} week={week} day={day} onNavigate={setView} />}
        {view === 'squad' && <Squad squad={club.squad} onPlayerClick={setSelectedPlayer} />}
        {view === 'academy' && <Academy academy={club.academy} onPlayerClick={setSelectedPlayer} onPromote={promotePlayer} />}
        {view === 'schedule' && <Schedule schedule={schedule} />}
        {view === 'finances' && <Finances club={club} weeklyWageBill={calculateWageBill()} />}
        {view === 'scouting' && <Scouting reports={scoutReports} onGenerateReports={generateScoutReports} onShortlist={addScoutTarget} transferTargets={transferTargets} />}
        {view === 'tactics' && <Tactics dna={club.dna} squad={club.squad} onChange={updateTactics} />}
        {view === 'matchday' && <Matchday club={club} nextMatch={currentWeekMatch} week={week} schedule={schedule} onPlayMatch={playMatchday} autoAdvance={settings.autoAdvanceAfterMatch} />}
        {view === 'transfers' && <Transfers targets={transferTargets} balance={club.balance} onSign={signTransferTarget} onScout={generateScoutReports} />}
        {view === 'analytics' && <Analytics club={club} schedule={schedule} weeklyWageBill={calculateWageBill()} />}
        {view === 'facilities' && <Facilities facilities={club.facilities} balance={club.balance} onUpgrade={upgradeFacility} />}
        {view === 'settings' && <Settings clubName={club.name} settings={settings} onClubNameChange={updateClubName} onSettingsChange={setSettings} />}
      </main>

      <aside id="insights-panel">
        <CalendarSidebar
          season={season}
          week={week}
          day={day}
          currentMatch={currentWeekMatch}
          nextMatch={nextMatch}
          onNavigate={setView}
          onAdvanceDay={advanceDay}
        />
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
    </div>
  );
}

export default App;
