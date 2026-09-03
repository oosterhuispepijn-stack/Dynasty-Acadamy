import React, { useState, useEffect, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import Squad from './components/Squad';
import Academy from './components/Academy';
import Schedule from './components/Schedule';
import Finances from './components/Finances';
import PlayerModal from './components/PlayerModal';
import PlaceholderView from './components/PlaceholderView';
import { generateRandomPlayer, generateAcademyIntake } from './logic/player';
import { MatchEngine } from './logic/match';
import { getAgeBand, getAwardsForAgeBand, REGIONAL_YOUTH_STRUCTURE } from './logic/youth';
import { INITIAL_AI_CLUBS, promoteAcademyPlayer, executePlayerTransfer, processInternationalCallUp, checkPlayerMilestonesOnMatch, recordMilestone } from './logic/transfer';
import './App.css';

function App() {
  const [week, setWeek] = useState(1);
  const [season, setSeason] = useState(1);
  const [view, setView] = useState('dashboard');
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [playerIdCounter, setPlayerIdCounter] = useState(1);
  const [cachedMatchResults, setCachedMatchResults] = useState({});
  const [youthLineup, setYouthLineup] = useState({ starters: [], substitutes: [] });
  const [aiClubs, setAiClubs] = useState(INITIAL_AI_CLUBS);
  const [hallOfFame, setHallOfFame] = useState([]);
  const [legacyGraduatesCount, setLegacyGraduatesCount] = useState(0);
  const [club, setClub] = useState({
    id: "dynasty_fc",
    name: "Dynasty FC",
    balance: 1000000,
    reputation: 72,
    level: 8,
    prestige: 68,
    squad: [],
    academy: [],
    stadium: {
      name: "Dynasty Arena",
      capacity: 3500,
    },
    staff: {
      headOfYouth: { name: "Marcus Thorne", skill: 75, wage: 4000 },
      coach: { name: "Elena Rodriguez", skill: 82, wage: 6000 },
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
    for (let i = 0; i < 12; i++) {
      initialAcademy.push(generateRandomPlayer(currentId++, 14, 18, true));
    }
    setPlayerIdCounter(currentId);
    setClub(prev => ({ ...prev, squad: initialSquad, academy: initialAcademy }));
    setYouthLineup({
      starters: initialAcademy.slice(0, 11),
      substitutes: initialAcademy.slice(11)
    });
    generateSchedule(1);
  }, []);

  const generateSchedule = useCallback((seasonNum) => {
    const newSchedule = [];
    const opponents = ["United FC", "City United", "Town Rovers", "Athletic Park", "Empire FC"];
    // Aligned 34-week calendar
    for (let i = 1; i <= 34; i++) {
      const opponent = opponents[Math.floor(Math.random() * opponents.length)];
      newSchedule.push({ week: i, opponent: opponent, played: false, result: null });
    }
    setSchedule(newSchedule);
  }, []);

  const calculateWageBill = useCallback(() => {
    const squadWages = club.squad.reduce((sum, p) => sum + (p.contract ? p.contract.wage : 0), 0);
    const staffWages = Object.values(club.staff).reduce((sum, s) => sum + (s.wage || 0), 0);
    return squadWages + staffWages;
  }, [club]);

  const processEconomy = useCallback(() => {
    const wages = calculateWageBill();
    const ticketIncome = club.stadium.capacity * 25;
    const sponsors = 35000;
    const totalIncome = ticketIncome + sponsors;
    setClub(prev => ({ ...prev, balance: prev.balance + totalIncome - wages }));
  }, [club, calculateWageBill]);

  // Synchronize Manager Reputation based on ACTUAL academy graduates
  useEffect(() => {
    setClub(prev => {
      const baseReputation = 70;
      const bonus = legacyGraduatesCount * 2;
      return { ...prev, reputation: Math.min(99, baseReputation + bonus) };
    });
  }, [legacyGraduatesCount]);

  // Method to watch / pre-simulate a match (caching result so weekly processing never rerolls)
  const watchAndCacheMatch = useCallback((targetWeek) => {
    if (cachedMatchResults[targetWeek]) return cachedMatchResults[targetWeek];

    const currentMatch = schedule.find(m => m.week === targetWeek);
    if (!currentMatch) return null;

    const rivalSquad = Array(11).fill(null).map(() => generateRandomPlayer(0, 20, 30));
    const result = MatchEngine.simulate(
      club,
      { squad: rivalSquad },
      { homeLineup: youthLineup }
    );

    const resultObj = {
      resultStr: `${result.homeGoals} - ${result.awayGoals}`,
      resultData: result
    };

    setCachedMatchResults(prev => ({ ...prev, [targetWeek]: resultObj }));
    return resultObj;
  }, [cachedMatchResults, schedule, club, youthLineup]);

  const processMatch = useCallback(() => {
    const currentMatch = schedule.find(m => m.week === week);
    if (currentMatch && !currentMatch.played) {
      let resultData;
      let resultStr;

      // Preserve cached watched result if available
      if (cachedMatchResults[week]) {
        resultData = cachedMatchResults[week].resultData;
        resultStr = cachedMatchResults[week].resultStr;
      } else {
        const rivalSquad = Array(11).fill(null).map(() => generateRandomPlayer(0, 20, 30));
        resultData = MatchEngine.simulate(
          club,
          { squad: rivalSquad },
          { homeLineup: youthLineup }
        );
        resultStr = `${resultData.homeGoals} - ${resultData.awayGoals}`;
      }

      const updatedSchedule = schedule.map(m =>
        m.week === week ? { ...m, played: true, result: resultStr } : m
      );
      setSchedule(updatedSchedule);

      // Requirement 2: Only players who actually participate receive appearances, ratings, goals, and development
      const participatingIds = resultData.homeLineup
        ? resultData.homeLineup.participatingPlayerIds
        : resultData.playedPlayers;

      setClub(prev => {
        const newSquad = prev.squad.map(p => {
          if (participatingIds.includes(p.id)) {
            const goalsInMatch = resultData.scorers.filter(id => id === p.id).length;
            let updated = {
              ...p,
              stats: {
                ...p.stats,
                appearances: p.stats.appearances + 1,
                goals: p.stats.goals + goalsInMatch
              }
            };
            return checkPlayerMilestonesOnMatch(updated, season, week);
          }
          return p;
        });

        const newAcademy = prev.academy.map(p => {
          if (participatingIds.includes(p.id)) {
            const goalsInMatch = resultData.scorers.filter(id => id === p.id).length;
            let skill = p.skill;
            if (skill < p.dynamicPotential && Math.random() < 0.2) skill++;
            let updated = {
              ...p,
              skill,
              stats: {
                ...p.stats,
                appearances: p.stats.appearances + 1,
                goals: p.stats.goals + goalsInMatch
              }
            };
            return checkPlayerMilestonesOnMatch(updated, season, week);
          }
          return p;
        });

        return { ...prev, squad: newSquad, academy: newAcademy };
      });
    }
  }, [club, week, schedule, cachedMatchResults, youthLineup]);

  const updatePlayers = useCallback(() => {
    setClub(prev => {
      const newSquad = prev.squad.map(p => {
        let skill = p.skill;
        if (skill < p.dynamicPotential && Math.random() < 0.05) skill++;
        return { ...p, skill };
      });
      return { ...prev, squad: newSquad };
    });
  }, []);

  const nextWeek = () => {
    processEconomy();
    processMatch();
    updatePlayers();

    // Requirement 4: Random International Call-ups
    if (Math.random() < 0.15 && club.squad.length > 0) {
      const randomIndex = Math.floor(Math.random() * club.squad.length);
      const targetPlayer = club.squad[randomIndex];
      const updatedPlayer = processInternationalCallUp(targetPlayer, season, week);
      setClub(prev => ({
        ...prev,
        squad: prev.squad.map(p => p.id === updatedPlayer.id ? updatedPlayer : p)
      }));
    }

    // Academy intake probability (capped to avoid infinite overflow)
    if (club.academy.length < 25 && Math.random() < 0.1) {
      const newTalent = generateRandomPlayer(playerIdCounter, 14, 16, true, club.id);
      setPlayerIdCounter(prev => prev + 1);
      setClub(prev => ({ ...prev, academy: [...prev.academy, newTalent] }));
    }

    if (week >= 34) {
      // Season reset & rollover
      setWeek(1);
      setSeason(prev => prev + 1);
      generateSchedule(season + 1);

      // Requirement 5 & 10: Retirement check and Hall of Fame persistence
      setClub(prev => {
        const remainingSquad = [];
        const retiredPlayers = [];

        prev.squad.forEach(p => {
          const newAge = p.age + 1;
          const remainingYears = Math.max(0, (p.contract?.years || 1) - 1);

          // Retirement logic for players age >= 34
          if (newAge >= 35 && Math.random() < 0.5) {
            let retiredPlayer = recordMilestone(p, 'retirement', 'Retired from Professional Football', season + 1, 1);
            retiredPlayer.retired = true;
            retiredPlayers.push(retiredPlayer);
          } else {
            remainingSquad.push({
              ...p,
              age: newAge,
              contract: p.contract ? { ...p.contract, years: remainingYears } : p.contract
            });
          }
        });

        if (retiredPlayers.length > 0) {
          setHallOfFame(hof => [...hof, ...retiredPlayers]);
        }

        const agedAcademy = prev.academy.map(p => ({
          ...p,
          age: p.age + 1,
          contract: p.contract ? { ...p.contract, years: Math.max(0, (p.contract?.years || 1) - 1) } : p.contract
        }));

        const intake = generateAcademyIntake(playerIdCounter, 4);
        setPlayerIdCounter(c => c + 4);

        return {
          ...prev,
          squad: remainingSquad,
          academy: [...agedAcademy, ...intake]
        };
      });
    } else {
      setWeek(prev => prev + 1);
    }
  };

  const promotePlayer = (playerId) => {
    setClub(prev => {
      const index = prev.academy.findIndex(p => p.id === playerId);
      if (index !== -1) {
        const player = prev.academy[index];
        const { player: promoted, newlyGraduated } = promoteAcademyPlayer(player, club.id, season, week);

        if (newlyGraduated) {
          setLegacyGraduatesCount(count => count + 1);
        }

        const newAcademy = [...prev.academy];
        newAcademy.splice(index, 1);

        return {
          ...prev,
          squad: [...prev.squad, promoted],
          academy: newAcademy
        };
      }
      return prev;
    });
  };

  // Requirement 6, 7 & 9: Selling players to AI persistent clubs and processing sell-on clauses
  const sellPlayerToAI = (playerId, targetAIClubId, fee = 1500000, sellOnPercent = 15) => {
    const playerToSell = club.squad.find(p => p.id === playerId) || club.academy.find(p => p.id === playerId);
    if (!playerToSell) return;

    const targetAIClub = aiClubs.find(c => c.id === targetAIClubId) || aiClubs[0];

    const { player: transferredPlayer, sellOnPayout, sellOnRecipientId } = executePlayerTransfer(
      playerToSell,
      club,
      targetAIClub,
      fee,
      sellOnPercent,
      season,
      week
    );

    // Update Player Club Squads
    setClub(prev => ({
      ...prev,
      balance: prev.balance + fee + (sellOnRecipientId === club.id ? sellOnPayout : 0),
      squad: prev.squad.filter(p => p.id !== playerId),
      academy: prev.academy.filter(p => p.id !== playerId)
    }));

    // Requirement 6 & 9: Persist player into AI squad
    setAiClubs(prev => prev.map(ac => {
      if (ac.id === targetAIClub.id) {
        return { ...ac, squad: [...ac.squad, transferredPlayer] };
      }
      return ac;
    }));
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

        {view === 'dashboard' && (
          <Dashboard
            club={club}
            nextMatch={nextMatch}
            week={week}
            onNavigate={setView}
            onWatchLiveMatch={() => watchAndCacheMatch(week)}
            cachedResult={cachedMatchResults[week]}
          />
        )}
        {view === 'squad' && <Squad squad={club.squad} onPlayerClick={setSelectedPlayer} />}
        {view === 'academy' && (
          <Academy
            academy={club.academy}
            onPlayerClick={setSelectedPlayer}
            onPromote={promotePlayer}
            youthLineup={youthLineup}
            onUpdateYouthLineup={setYouthLineup}
          />
        )}
        {view === 'schedule' && <Schedule schedule={schedule} cachedResults={cachedMatchResults} />}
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
            <p style={{ fontSize: '0.875rem', lineHeight: 1.5, color: 'rgba(255,255,255,0.8)' }}>
              Regional Structure: {REGIONAL_YOUTH_STRUCTURE.formatDescription}
            </p>
        </div>
        <div style={{ padding: '0 8px' }}>
            <h4 style={{ fontSize: '0.85rem', color: 'var(--accent-color)', textTransform: 'uppercase', marginBottom: '12px' }}>
              U18 Season Honors
            </h4>
            {getAwardsForAgeBand('U18', club.academy).map(award => (
              <div key={award.awardId} style={{ marginBottom: '10px', fontSize: '0.8rem' }}>
                <span style={{ color: 'var(--text-secondary)' }}>{award.title}: </span>
                <span style={{ fontWeight: 700 }}>{award.winnerName}</span>
              </div>
            ))}

            <h4 style={{ fontSize: '0.85rem', color: 'var(--accent-color)', textTransform: 'uppercase', marginTop: '20px', marginBottom: '12px' }}>
              U21 Season Honors
            </h4>
            {getAwardsForAgeBand('U21', club.academy).map(award => (
              <div key={award.awardId} style={{ marginBottom: '10px', fontSize: '0.8rem' }}>
                <span style={{ color: 'var(--text-secondary)' }}>{award.title}: </span>
                <span style={{ fontWeight: 700 }}>{award.winnerName}</span>
              </div>
            ))}
        </div>
      </aside>

      <PlayerModal player={selectedPlayer} onClose={() => setSelectedPlayer(null)} />
    </div>
  );
}

export default App;
