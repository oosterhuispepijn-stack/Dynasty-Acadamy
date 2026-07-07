import React from 'react';
import { STAFF_ROLES, money } from '../logic/constants';

const StaffScreen = ({ club, staffMarket, onHire, onFire }) => {
    const legacyStaff = Object.entries(club.staff || {}).filter(([, s]) => s && s.name);

    return (
        <div>
            <h2 style={{ marginBottom: '8px' }}>Staff</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>
                Staff skills feed directly into training, scouting reveals, injuries, welfare, and recruitment battles.
            </p>

            <h3 style={{ marginBottom: '16px' }}>Your Staff</h3>
            <table style={{ marginBottom: '40px' }}>
                <thead>
                    <tr><th>Name</th><th>Role</th><th>Skill</th><th>Wage</th><th>Effect</th><th></th></tr>
                </thead>
                <tbody>
                    {legacyStaff.map(([role, s]) => (
                        <tr key={`legacy-${role}`}>
                            <td><strong>{s.name}</strong></td>
                            <td>{STAFF_ROLES[role]?.name || role}</td>
                            <td>{s.skill}</td>
                            <td>{money(s.wage)}/w</td>
                            <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{STAFF_ROLES[role]?.effect || ''}</td>
                            <td><span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Founding staff</span></td>
                        </tr>
                    ))}
                    {(club.staffList || []).map(s => (
                        <tr key={s.id}>
                            <td><strong>{s.name}</strong></td>
                            <td>{s.roleName}</td>
                            <td>{s.skill}</td>
                            <td>{money(s.wage)}/w</td>
                            <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{STAFF_ROLES[s.role]?.effect || ''}</td>
                            <td><button className="table-action" onClick={() => onFire(s.id)}>Fire</button></td>
                        </tr>
                    ))}
                    {legacyStaff.length === 0 && (club.staffList || []).length === 0 && (
                        <tr><td colSpan="6" style={{ color: 'var(--text-secondary)' }}>No staff hired.</td></tr>
                    )}
                </tbody>
            </table>

            <h3 style={{ marginBottom: '16px' }}>Job Market <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 400 }}>(refreshes every 6 weeks)</span></h3>
            <table>
                <thead>
                    <tr><th>Name</th><th>Role</th><th>Age</th><th>Skill</th><th>Wage</th><th></th></tr>
                </thead>
                <tbody>
                    {(staffMarket || []).map(s => (
                        <tr key={s.id}>
                            <td><strong>{s.name}</strong></td>
                            <td>{s.roleName}</td>
                            <td>{s.age}</td>
                            <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <span style={{ fontWeight: 800, minWidth: '24px' }}>{s.skill}</span>
                                    <div className="progress-bar" style={{ flexGrow: 1, height: '6px' }}>
                                        <div className="progress-fill" style={{ width: `${s.skill}%` }}></div>
                                    </div>
                                </div>
                            </td>
                            <td>{money(s.wage)}/w</td>
                            <td><button className="table-action" onClick={() => onHire(s.id)}>Hire</button></td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export default StaffScreen;
