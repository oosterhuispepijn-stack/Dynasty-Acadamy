import React from 'react';

const PlayerModal = ({ player, onClose }) => {
    if (!player) return null;

    return (
        <div id="player-modal" className="modal" style={{ display: 'block' }}>
            <div className="modal-content">
                <span className="close" onClick={onClose} style={{ float: 'right', cursor: 'pointer', fontSize: '28px' }}>&times;</span>
                <h2>{player.name}</h2>
                <div className="grid-container">
                    <div>
                        <p><strong>Position:</strong> {player.position}</p>
                        <p><strong>Age:</strong> {player.age}</p>
                        <p><strong>Skill:</strong> {player.skill}</p>
                        <p><strong>Potential:</strong> {player.potential}</p>
                    </div>
                    <div>
                        <p><strong>Wage:</strong> ${player.contract.wage.toLocaleString()}</p>
                        <p><strong>Contract:</strong> {player.contract.years} years</p>
                        <p><strong>Goal:</strong> {player.contract.goal}</p>
                    </div>
                </div>
                <h3>Player Story</h3>
                <p>{player.story}</p>
                <h3>Stats</h3>
                <p>Appearances: {player.stats.appearances}, Goals: {player.stats.goals}, Assists: {player.stats.assists}</p>
            </div>
        </div>
    );
};

export default PlayerModal;
