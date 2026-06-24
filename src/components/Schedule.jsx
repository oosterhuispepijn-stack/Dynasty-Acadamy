import React from 'react';

const Schedule = ({ schedule }) => {
    return (
        <div>
            <h2>Schedule</h2>
            <table>
                <thead>
                    <tr>
                        <th>Week</th>
                        <th>Opponent</th>
                        <th>Result</th>
                    </tr>
                </thead>
                <tbody>
                    {schedule.map((m, i) => (
                        <tr key={i}>
                            <td>{m.week}</td>
                            <td>{m.opponent}</td>
                            <td>{m.played ? m.result : '-'}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export default Schedule;
