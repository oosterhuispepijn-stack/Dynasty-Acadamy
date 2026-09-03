import React from 'react';

const Schedule = ({ schedule, cachedResults = {} }) => {
    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <h2>Schedule & Fixtures</h2>
                <span className="stat-badge" style={{ fontSize: '0.85rem' }}>34-Week Regional Calendar</span>
            </div>
            <table>
                <thead>
                    <tr>
                        <th>Week</th>
                        <th>Opponent</th>
                        <th>Status</th>
                        <th>Result</th>
                    </tr>
                </thead>
                <tbody>
                    {schedule.map((m, i) => {
                        const cached = cachedResults[m.week];
                        let resultText = '-';
                        let statusText = 'Upcoming';
                        let statusColor = 'var(--text-secondary)';

                        if (m.played) {
                            resultText = m.result;
                            statusText = 'Completed';
                            statusColor = 'var(--success-color)';
                        } else if (cached) {
                            resultText = `${cached.resultStr} (Cached Live Match)`;
                            statusText = 'Pre-Watched';
                            statusColor = 'var(--accent-color)';
                        }

                        return (
                            <tr key={i}>
                                <td style={{ fontWeight: 800 }}>Week {m.week}</td>
                                <td>{m.opponent}</td>
                                <td><span className="stat-badge" style={{ background: 'rgba(255,255,255,0.05)', color: statusColor }}>{statusText}</span></td>
                                <td style={{ fontWeight: 800 }}>{resultText}</td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
};

export default Schedule;
