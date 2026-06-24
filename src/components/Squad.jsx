import React from 'react';

const Squad = ({ squad, onPlayerClick }) => {
    return (
        <div>
            <h2>Squad</h2>
            <table>
                <thead>
                    <tr>
                        <th>Name</th>
                        <th>Pos</th>
                        <th>Age</th>
                        <th>Skill</th>
                        <th>Potential</th>
                    </tr>
                </thead>
                <tbody>
                    {squad.map(p => (
                        <tr key={p.id} onClick={() => onPlayerClick(p)}>
                            <td>{p.name}</td>
                            <td><span className="stat-badge">{p.position}</span></td>
                            <td>{p.age}</td>
                            <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    <span style={{ minWidth: '20px' }}>{p.skill}</span>
                                    <div className="skill-bar">
                                        <div className="skill-progress" style={{ width: `${p.skill}%` }}></div>
                                    </div>
                                </div>
                            </td>
                            <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    <span style={{ minWidth: '20px' }}>{p.potential}</span>
                                    <div className="skill-bar">
                                        <div className="skill-progress" style={{ width: `${p.potential}%`, background: 'var(--secondary-color)' }}></div>
                                    </div>
                                </div>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export default Squad;
