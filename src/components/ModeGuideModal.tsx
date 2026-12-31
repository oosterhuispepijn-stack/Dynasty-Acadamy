import React from 'react';
import { useDialog } from './a11y';
import { getModeLabel } from '../logic/gameModes';
import { ownLookup } from '../logic/constants';

const MODE_BRIEFINGS: Record<string, { headline: string; goal: string; tips: string[] }> = {
    coach: {
        headline: 'Touchline & Matchday Focus',
        goal: 'Sharpen tactics, rotate fatigued players, and guide your squad through every fixture without boardroom clutter.',
        tips: [
            'Adjust formations, playing style, and tactical sliders before Saturday matchday.',
            'Watch live matches to react with half-time talks, substitutions, and tactical presets.',
            'Check player fitness and form regularly — rotated squads suffer far fewer injuries.'
        ]
    },
    manager: {
        headline: 'Full First-Team Operations',
        goal: 'Balance results, contracts, scouting, staff hires, and club finances across multiple divisions.',
        tips: [
            'Renew key expiring contracts before rivals approach them on free transfers.',
            'Keep senior wages within your league cost ratio to avoid spending blocks or administration.',
            'Plan squad business around the Summer (W1–W5) and Winter (W17–W20) transfer windows.'
        ]
    },
    dynasty: {
        headline: '100-Season Academy Empire',
        goal: 'Build a self-sustaining academy powerhouse that produces Ballon d\'Or stars and dominates across eras.',
        tips: [
            'Upgrade your Academy Infrastructure and align club DNA with your formation and playing style.',
            'Protect top prospects from poaching by building attachment, mentoring, and using Wonderkid Protection.',
            'Check the Retain/Release deadline by Week 30 each season so you never lose future stars.'
        ]
    },
    founder: {
        headline: 'Homegrown Champions League Challenge',
        goal: 'Win the Champions League with at least 80% homegrown players in your winning starting XI.',
        tips: [
            'Hardcore economics are active — avoid over-expanding early and rely on academy graduates.',
            'Every external signing reduces your homegrown share; develop and loan out U17+ prospects instead.',
            'Track your Founder Objective progress anytime inside Legacy & History.'
        ]
    }
};

export interface ModeGuideModalProps {
    gameMode: string;
    onClose: () => void;
}

const ModeGuideModal = ({ gameMode, onClose }: ModeGuideModalProps) => {
    const dialogRef = useDialog(onClose, true);
    const briefing = ownLookup(MODE_BRIEFINGS, gameMode) || MODE_BRIEFINGS.dynasty;

    return (
        <div className="modal" onClick={onClose}>
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="mode-guide-title"
                tabIndex={-1}
                className="modal-content"
                style={{ maxWidth: '680px', maxHeight: '88vh', overflowY: 'auto' }}
                onClick={e => e.stopPropagation()}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <div>
                        <p className="micro-label" style={{ margin: '0 0 4px' }}>{getModeLabel(gameMode)}</p>
                        <h2 id="mode-guide-title" style={{ margin: 0 }}>Manager&apos;s Guide</h2>
                    </div>
                    <button
                        type="button"
                        className="round-close-button"
                        aria-label="Close guide"
                        onClick={onClose}
                    >
                        &times;
                    </button>
                </div>

                <div className="card" style={{ marginBottom: '16px' }}>
                    <h3 style={{ marginTop: 0 }}>{briefing.headline}</h3>
                    <p style={{ color: 'var(--text-secondary)', lineHeight: 1.55, margin: '0 0 12px' }}>{briefing.goal}</p>
                    <ul style={{ margin: 0, paddingLeft: '18px', color: 'var(--paper-dim)', lineHeight: 1.65 }}>
                        {briefing.tips.map(tip => <li key={tip}>{tip}</li>)}
                    </ul>
                </div>

                <div className="card" style={{ marginBottom: '16px' }}>
                    <h3 style={{ marginTop: 0 }}>Weekly Rhythm</h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem', lineHeight: 1.6, margin: 0 }}>
                        <strong>Mon</strong> Training &bull; <strong>Tue</strong> Scouting &bull; <strong>Wed</strong> Academy Review &bull; <strong>Thu</strong> Tactics &bull; <strong>Fri</strong> Contracts &amp; Finances &bull; <strong>Sat</strong> Matchday &bull; <strong>Sun</strong> Weekly Report
                    </p>
                </div>

                <div className="card" style={{ marginBottom: '16px' }}>
                    <h3 style={{ marginTop: 0 }}>Scouting &amp; Fog-of-War</h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem', lineHeight: 1.6, margin: 0 }}>
                        U13–U14 prospects show letter grades only; U15–U16 prospects show potential ranges; 17+ club players reveal exact ratings. External targets sharpen automatically every week you leave them on your scouting list or shortlist — no cash fee required.
                    </p>
                </div>

                <div className="card">
                    <h3 style={{ marginTop: 0 }}>Shortcuts &amp; Power Tools</h3>
                    <ul style={{ margin: 0, paddingLeft: '18px', color: 'var(--text-secondary)', fontSize: '0.86rem', lineHeight: 1.7 }}>
                        <li><strong>Ctrl+K / Cmd+K</strong> — Quick Search across unlocked screens, squad, academy, and scouts.</li>
                        <li><strong>Escape</strong> — Close any modal dialog or the mobile navigation drawer.</li>
                        <li><strong>Compare</strong> — Check up to 4 players across Squad/Academy to open side-by-side comparison.</li>
                        <li><strong>Settings → Advisory daily checklist</strong> — Optional toggle to advance days without clicking every daily screen.</li>
                    </ul>
                </div>
            </div>
        </div>
    );
};

export default ModeGuideModal;
