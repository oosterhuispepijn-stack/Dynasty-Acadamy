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
                        <th>Pot</th>
                    </tr>
                </thead>
                <tbody>
                    {squad.map(p => (
                        <tr key={p.id} onClick={() => onPlayerClick(p)}>
                            <td>{p.name}</td>
                            <td>{p.position}</td>
                            <td>{p.age}</td>
                            <td>{p.skill}</td>
                            <td>{p.potential}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export default Squad;
