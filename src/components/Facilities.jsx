import React from 'react';

const labels = {
    trainingGround: 'Training Ground',
    youthCampus: 'Youth Campus',
    medicalCenter: 'Medical Center',
    dataHub: 'Data Hub'
};

const descriptions = {
    trainingGround: 'Improves senior player growth.',
    youthCampus: 'Raises the quality of academy development.',
    medicalCenter: 'Supports fitness and availability.',
    dataHub: 'Improves scouting and analysis quality.'
};

const Facilities = ({ facilities, balance, costMultiplier = 75000, onUpgrade }) => {
    return (
        <div>
            <h2>Club Facilities</h2>
            <div className="grid-container">
                {Object.entries(facilities).map(([key, level]) => {
                    const cost = level * costMultiplier;
                    const maxed = level >= 5;
                    return (
                        <div className="card" key={key}>
                            <h3>{labels[key]}</h3>
                            <p className="stat-value">Level {level}</p>
                            <p style={{ color: 'var(--text-secondary)', minHeight: '40px' }}>{descriptions[key]}</p>
                            <div className="progress-bar" style={{ margin: '20px 0' }}>
                                <div className="progress-fill" style={{ width: `${level * 20}%` }}></div>
                            </div>
                            <button
                                className="table-action"
                                disabled={maxed || balance < cost}
                                onClick={() => onUpgrade(key)}
                            >
                                {maxed ? 'Max Level' : `Upgrade $${cost.toLocaleString()}`}
                            </button>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default Facilities;
