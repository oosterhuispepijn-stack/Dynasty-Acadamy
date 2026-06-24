import React from 'react';

const Academy = ({ academy, onPlayerClick, onPromote }) => {
    return (
        <div>
            <h2>Youth Academy</h2>
            <table>
                <thead>
                    <tr>
                        <th>Prospect</th>
                        <th>Pos</th>
                        <th>Age</th>
                        <th>Development</th>
                        <th>Potential</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
                    {academy.map(p => (
                        <tr key={p.id} onClick={() => onPlayerClick(p)}>
                            <td>
                                <div style={{ fontWeight: 700 }}>{p.name}</div>
                            </td>
                            <td><span className="stat-badge" style={{ background: 'rgba(45, 212, 191, 0.1)', color: 'var(--secondary-color)' }}>{p.position}</span></td>
                            <td>{p.age}</td>
                            <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    <span style={{ minWidth: '24px', fontWeight: 800 }}>{p.skill}</span>
                                    <div className="progress-bar" style={{ flexGrow: 1, height: '6px' }}>
                                        <div className="progress-fill" style={{ width: `${p.skill}%`, background: 'var(--secondary-color)' }}></div>
                                    </div>
                                </div>
                            </td>
                            <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    <span style={{ minWidth: '24px', fontWeight: 800, color: 'var(--accent-color)' }}>{p.potential}</span>
                                    <div className="progress-bar" style={{ flexGrow: 1, height: '6px', background: 'rgba(6, 182, 212, 0.05)' }}>
                                        <div className="progress-fill" style={{ width: `${p.potential}%`, background: 'var(--accent-color)' }}></div>
                                    </div>
                                </div>
                            </td>
                            <td>
                                <button
                                    style={{ background: 'var(--accent-color)', color: '#0a0e17', border: 'none', borderRadius: '10px', padding: '6px 14px', fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer' }}
                                    onClick={(e) => { e.stopPropagation(); onPromote(p.id); }}
                                >
                                    PROMOTE
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export default Academy;
