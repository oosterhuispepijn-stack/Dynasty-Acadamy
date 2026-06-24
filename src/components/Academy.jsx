import React from 'react';

const Academy = ({ academy, onPlayerClick, onPromote }) => {
    return (
        <div>
            <h2>Youth Academy</h2>
            <table>
                <thead>
                    <tr>
                        <th>Name</th>
                        <th>Pos</th>
                        <th>Age</th>
                        <th>Potential</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
                    {academy.map(p => (
                        <tr key={p.id} onClick={() => onPlayerClick(p)}>
                            <td>{p.name}</td>
                            <td><span className="stat-badge">{p.position}</span></td>
                            <td>{p.age}</td>
                            <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    <span style={{ minWidth: '20px' }}>{p.potential}</span>
                                    <div className="skill-bar">
                                        <div className="skill-progress" style={{ width: `${p.potential}%`, background: 'var(--success-color)' }}></div>
                                    </div>
                                </div>
                            </td>
                            <td>
                                <button
                                    style={{ borderRadius: '20px', padding: '6px 16px', fontSize: '0.8rem' }}
                                    onClick={(e) => { e.stopPropagation(); onPromote(p.id); }}
                                >
                                    Promote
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
