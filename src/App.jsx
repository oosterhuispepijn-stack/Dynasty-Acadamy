import React, { useState, useEffect, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import Squad from './components/Squad';
import Academy from './components/Academy';
import Schedule from './components/Schedule';
import Finances from './components/Finances';
import PlayerModal from './components/PlayerModal';
import PlaceholderView from './components/PlaceholderView';
import StartScreen from './components/StartScreen';
import { generateRandomPlayer, generateAcademyIntake } from './logic/player';
import { MatchEngine } from './logic/match';
import './App.css';

function App() {
  const [gameStarted, setGameStarted] = useState(false);
  const [week, setWeek] = useState(1);
  const [season, setSeason] = useState(1);
  const [view, setView] = useState('dashboard');
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [playerIdCounter, setPlayerIdCounter] = useState(1);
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
    staff: {},
    dna: {}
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

    const headOfYouth = { name: "Marcus Thorne", skill: 75, wage: 5000 };
    const coach = { name: "Elena Rodriguez", skill: 82, wage: 8000 };
    const dna = { academyFocus: 80, attackingStyle: 65 };

    setPlayerIdCounter(currentId);
    setClub(prev => ({
      ...prev,
      squad: initialSquad,
      academy: initialAcademy,
      staff: { headOfYouth, coach },
      dna
    }));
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

  const processMatch = useCallback(() => {
    const currentMatch = schedule.find(m => m.week === week);
    if (currentMatch && !currentMatch.played) {
      const rivalSquad = Array(11).fill(null).map((_, i) => generateRandomPlayer(0, 20, 30));
      const result = MatchEngine.simulate(club, { squad: rivalSquad });

      const updatedSchedule = schedule.map(m =>
        m.week === week ? { ...m, played: true, result: `${result.homeGoals} - ${result.awayGoals}` } : m
      );
      setSchedule(updatedSchedule);

      // Update player stats without mutation
      setClub(prev => {
          const newSquad = prev.squad.map(p => {
              if (result.playedPlayers.includes(p.id)) {
                  const goalsInMatch = result.scorers.filter(id => id === p.id).length;
                  return {
                      ...p,
                      stats: {
                          ...p.stats,
                          appearances: p.stats.appearances + 1,
                          goals: p.stats.goals + goalsInMatch
                      }
                  };
              }
              return p;
          });
          return { ...prev, squad: newSquad };
      });
    }
  }, [club, week, schedule]);

  const updatePlayers = useCallback(() => {
    setClub(prev => {
      const newSquad = prev.squad.map(p => {
        let skill = p.skill;
        if (skill < p.dynamicPotential && Math.random() < 0.05) skill++;
        return { ...p, skill };
      });
      const newAcademy = prev.academy.map(p => {
        let skill = p.skill;
        if (skill < p.dynamicPotential && Math.random() < 0.1) skill++;
        return { ...p, skill };
      });
      return { ...prev, squad: newSquad, academy: newAcademy };
    });
  }, []);

  const nextWeek = () => {
    processEconomy();
    processMatch();
    updatePlayers();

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

  const nextMatch = schedule.find(m => m.week >= week && !m.played);

  if (!gameStarted) {
    return <StartScreen onStartGame={() => setGameStarted(true)} />;
  }

  return (
    <div id="app">
      <Sidebar
        week={week}
        season={season}
        balance={club.balance}
        activeView={view}
        onNavigate={setView}
        onNextWeek={nextWeek}
      />

      <main id="main-content">
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
            <div className="manager-profile">
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '4px' }}>Manager Level {club.level}</p>
                <p style={{ fontWeight: 800, fontSize: '1.25rem' }}>Academy Director</p>
            </div>
            <div style={{ display: 'flex', gap: '16px' }}>
                <button className="card" style={{ padding: '12px 24px', fontSize: '0.875rem', fontWeight: 700, cursor: 'pointer' }} onClick={() => setView('facilities')}>Upgrade Facilities</button>
                <button className="card" style={{ padding: '12px 24px', fontSize: '0.875rem', fontWeight: 700, background: 'var(--accent-color)', color: '#0a0e17', cursor: 'pointer' }} onClick={() => setView('academy')}>Youth Intake Report</button>
            </div>
        </header>

        {view === 'dashboard' && <Dashboard club={club} nextMatch={nextMatch} week={week} onNavigate={setView} />}
        {view === 'squad' && <Squad squad={club.squad} onPlayerClick={setSelectedPlayer} />}
        {view === 'academy' && <Academy academy={club.academy} onPlayerClick={setSelectedPlayer} onPromote={promotePlayer} />}
        {view === 'schedule' && <Schedule schedule={schedule} />}
        {view === 'finances' && <Finances club={club} weeklyWageBill={calculateWageBill()} />}
        {view === 'scouting' && <PlaceholderView title="Scouting" icon="🔍" />}
        {view === 'tactics' && <PlaceholderView title="Tactics" icon="📋" />}
        {view === 'matchday' && <PlaceholderView title="Matchday" icon="⚽" />}
        {view === 'transfers' && <PlaceholderView title="Transfers" icon="💸" />}
        {view === 'analytics' && <PlaceholderView title="Analytics" icon="📈" />}
        {view === 'facilities' && <PlaceholderView title="Club Facilities" icon="🏢" />}
        {view === 'settings' && <PlaceholderView title="Settings" icon="⚙️" />}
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
    </div>
  );
}

export default App;
