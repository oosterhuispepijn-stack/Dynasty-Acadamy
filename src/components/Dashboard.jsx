import React from 'react';

const Dashboard = ({ club, nextMatch }) => {
    return (
        <div>
            <h2>Dashboard</h2>
            <div className="grid-container">
                <div className="card">
                    <h3>Club DNA</h3>
                    <p>Academy focus: {club.dna.academyFocus}</p>
                    <p>Attacking Style: {club.dna.attackingStyle}</p>
                </div>
                <div className="card">
                    <h3>Stadium: {club.stadium.name}</h3>
                    <p>Capacity: {club.stadium.capacity.toLocaleString()}</p>
                </div>
                <div className="card">
                    <h3>Staff</h3>
                    <p>Head of Youth: {club.staff.headOfYouth.name}</p>
                    <p>Coach: {club.staff.coach.name}</p>
                </div>
                <div className="card">
                    <h3>Next Match</h3>
                    <p>{nextMatch ? `Week ${nextMatch.week} vs ${nextMatch.opponent}` : "No more matches this season"}</p>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
