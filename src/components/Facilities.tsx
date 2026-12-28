import React from 'react';
import { ACADEMY_LEVELS, maxDnaStrands, money } from '../logic/constants';
import { facilityUpgradeWeeks } from '../logic/clubSystems';

const labels: Record<string, string> = {
    trainingGround: 'Training Ground',
    youthCampus: 'Youth Campus',
    medicalCenter: 'Medical Center',
    dataHub: 'Data Hub'
};

const descriptions: Record<string, string> = {
    trainingGround: 'Improves senior player growth.',
    youthCampus: 'Raises the quality of academy development.',
    medicalCenter: 'Supports fitness and availability.',
    dataHub: 'Improves scouting and analysis quality.'
};

export interface FacilitiesProps {
    facilities: Record<string, number>;
    balance: number;
    costMultiplier?: number;
    onUpgrade: (facilityKey: string) => void;
    academyLevel: number;
    academyUpgrade?: { targetLevel: number; weeksLeft: number } | null;
    onUpgradeAcademy: () => void;
    facilityUpgrade?: { facilityKey: string; targetLevel: number; weeksLeft: number } | null;
}

const Facilities = ({ facilities, balance, costMultiplier = 75000, onUpgrade, academyLevel, academyUpgrade, onUpgradeAcademy, facilityUpgrade }: FacilitiesProps) => {
    const currentAcademy = ACADEMY_LEVELS[(academyLevel || 1) - 1];
    const nextAcademy = ACADEMY_LEVELS[academyLevel] || null;
    const currentDnaSlots = maxDnaStrands(academyLevel || 1);
    const nextDnaSlots = nextAcademy ? maxDnaStrands(nextAcademy.level) : currentDnaSlots;

    return (
        <div>
            <h2>Club Facilities</h2>

            <div className="card" style={{ marginBottom: '32px', borderColor: 'var(--accent-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
                    <div>
                        <h3 style={{ margin: 0 }}>Academy Infrastructure — Level {academyLevel}: {currentAcademy.name}</h3>
                        <p style={{ color: 'var(--text-secondary)', margin: '8px 0 0', fontSize: '0.85rem' }}>
                            Current unlocks: {currentAcademy.unlocks}
                        </p>
                        <p style={{ color: 'var(--text-secondary)', margin: '4px 0 0', fontSize: '0.85rem' }}>
                            Academy DNA capacity: <strong style={{ color: 'var(--text-color)' }}>{currentDnaSlots}</strong> active strand{currentDnaSlots === 1 ? '' : 's'}
                            {nextAcademy && nextDnaSlots > currentDnaSlots ? ` - next level unlocks ${nextDnaSlots}` : ''}
                        </p>
                        {nextAcademy && (
                            <p style={{ color: 'var(--text-secondary)', margin: '4px 0 0', fontSize: '0.85rem' }}>
                                Next: <strong style={{ color: 'var(--text-color)' }}>{nextAcademy.name}</strong> — unlocks {nextAcademy.unlocks} ({money(nextAcademy.cost)}, {nextAcademy.upgradeWeeks} weeks of construction)
                            </p>
                        )}
                    </div>
                    {academyUpgrade ? (
                        <span style={{ color: 'var(--accent-color)', fontWeight: 800 }}>Upgrading — {academyUpgrade.weeksLeft} week(s) left</span>
                    ) : nextAcademy ? (
                        <button className="primary-action" disabled={balance < nextAcademy.cost} onClick={onUpgradeAcademy}>
                            {balance < nextAcademy.cost ? `Need ${money(nextAcademy.cost)}` : `Begin Upgrade — ${money(nextAcademy.cost)}`}
                        </button>
                    ) : (
                        <span style={{ color: 'var(--success-color)', fontWeight: 800 }}>Global Talent Centre — maxed</span>
                    )}
                </div>
                <div className="progress-bar" style={{ marginTop: '20px' }}>
                    <div className="progress-fill" style={{ width: `${(academyLevel / 5) * 100}%` }}></div>
                </div>
            </div>

            <div className="grid-container">
                {Object.entries(facilities).map(([key, level]) => {
                    const cost = level * costMultiplier;
                    const maxed = level >= 5;
                    const isActive = facilityUpgrade?.facilityKey === key;
                    const upgradeWeeks = facilityUpgradeWeeks(key, level + 1);
                    return (
                        <div className="card" key={key}>
                            <h3>{labels[key]}</h3>
                            <p className="stat-value">Level {level}</p>
                            <p style={{ color: 'var(--text-secondary)', minHeight: '40px' }}>{descriptions[key]}</p>
                            {!maxed && !isActive && <p style={{ color: 'var(--text-secondary)', fontSize: '0.78rem' }}>{upgradeWeeks} weeks of construction</p>}
                            {isActive && facilityUpgrade && <p style={{ color: 'var(--accent-color)', fontWeight: 800 }}>{facilityUpgrade.weeksLeft} week(s) remaining</p>}
                            <div className="progress-bar" style={{ margin: '20px 0' }}>
                                <div className="progress-fill" style={{ width: `${level * 20}%` }}></div>
                            </div>
                            <button
                                className="table-action"
                                disabled={maxed || balance < cost || Boolean(facilityUpgrade)}
                                onClick={() => onUpgrade(key)}
                            >
                                {maxed ? 'Max Level' : isActive ? 'Construction underway' : `Upgrade ${money(cost)}`}
                            </button>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default Facilities;
