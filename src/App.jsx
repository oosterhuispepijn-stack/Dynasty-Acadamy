import React, { useState, useEffect, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import Squad from './components/Squad';
import Academy from './components/Academy';
import Schedule from './components/Schedule';
import Finances from './components/Finances';
import PlayerModal from './components/PlayerModal';
import { generateRandomPlayer, generateAcademyIntake } from './logic/player';
import { MatchEngine } from './logic/match';
import './App.css';

function App() {
  const [week, setWeek] = useState(1);
  const [season, setSeason] = useState(1);
  const [view, setView] = useState('dashboard');
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [playerIdCounter, setPlayerIdCounter] = useState(1);
  const [club, setClub] = useState({
    name: "My Academy Club",
    balance: 1000000,
    squad: [],
    academy: [],
    stadium: {
      name: "Community Stadium",
      capacity: 2500,
    },
    staff: {
      headOfYouth: { name: "None", skill: 0, wage: 0 },
      coach: { name: "None", skill: 0, wage: 0 },
    },
    dna: {
      academyFocus: 80,
      attackingStyle: 50,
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
    const opponents = ["Rival FC", "City United", "Town Rovers", "Athletic Park", "Dynasty City"];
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
    const ticketIncome = club.stadium.capacity * 15;
    const sponsors = 10000;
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
      alert(`Match Day! ${club.name} ${result.homeGoals} - ${result.awayGoals} ${currentMatch.opponent}`);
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

    // Academy discovery
    if (Math.random() < 0.05) {
      const newTalent = generateRandomPlayer(playerIdCounter, 14, 15, true);
      setPlayerIdCounter(prev => prev + 1);
      setClub(prev => ({ ...prev, academy: [...prev.academy, newTalent] }));
      console.log(`New talent discovered: ${newTalent.name}`);
    }

    if (week >= 40) {
      setWeek(1);
      setSeason(prev => prev + 1);
      generateSchedule(season + 1);

      // Annual intake
      const intake = generateAcademyIntake(playerIdCounter, 5);
      setPlayerIdCounter(prev => prev + 5);
      setClub(prev => ({ ...prev, academy: [...prev.academy, ...intake] }));
      alert("New Youth Intake has arrived at the academy!");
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
        {view === 'dashboard' && <Dashboard club={club} nextMatch={nextMatch} />}
        {view === 'squad' && <Squad squad={club.squad} onPlayerClick={setSelectedPlayer} />}
        {view === 'academy' && <Academy academy={club.academy} onPlayerClick={setSelectedPlayer} onPromote={promotePlayer} />}
        {view === 'schedule' && <Schedule schedule={schedule} />}
        {view === 'finances' && <Finances club={club} weeklyWageBill={calculateWageBill()} />}
      </main>
      <PlayerModal player={selectedPlayer} onClose={() => setSelectedPlayer(null)} />
    </div>
  );
}

export default App;
