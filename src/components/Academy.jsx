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
                        <th>Pot</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
                    {academy.map(p => (
                        <tr key={p.id} onClick={() => onPlayerClick(p)}>
                            <td>{p.name}</td>
                            <td>{p.position}</td>
                            <td>{p.age}</td>
                            <td>{p.potential}</td>
                            <td>
                                <button onClick={(e) => { e.stopPropagation(); onPromote(p.id); }}>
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
