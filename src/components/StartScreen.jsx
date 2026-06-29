import React from 'react';

const StartScreen = ({ onStartGame }) => {
    return (
        <div className="start-screen">
            <div className="start-screen-content">
                <div className="logo-container">
                    <span className="logo-icon">⚽</span>
                    <h1 className="logo-text">Dynasty Academy</h1>
                    <p className="logo-subtext">MANAGER</p>
                </div>

                <div className="menu-container">
                    <button className="menu-btn primary" onClick={onStartGame}>
                        <span className="btn-label">START NEW DYNASTY</span>
                        <span className="btn-sub">Build your legacy from scratch</span>
                    </button>

                    <button className="menu-btn secondary" onClick={() => alert('Load Career coming soon!')}>
                        <span className="btn-label">LOAD CAREER</span>
                        <span className="btn-sub">Continue your journey</span>
                    </button>

                    <button className="menu-btn secondary" onClick={() => alert('Settings coming soon!')}>
                        <span className="btn-label">SETTINGS</span>
                        <span className="btn-sub">Configuration & Accessibility</span>
                    </button>

                    <button className="menu-btn ghost" onClick={() => window.close()}>
                        QUIT GAME
                    </button>
                </div>

                <div className="start-screen-footer">
                    <p>MVP v1.1 • Dynasty FC • 2026</p>
                </div>
            </div>
        </div>
    );
};

export default StartScreen;
