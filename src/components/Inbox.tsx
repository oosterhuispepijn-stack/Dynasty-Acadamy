import React, { useState } from 'react';
import Icon from './Icon';
import { ownLookup } from '../logic/constants';

const TYPE_ICONS: Record<string, string> = {
    media: 'bell',
    'private-life': 'home',
    poaching: 'shield',
    transfer: 'transfers',
    board: 'legacy',
    award: 'trophy',
    result: 'matchday',
    press: 'star',
    story: 'contracts',
    promise: 'handshake',
    scouting: 'scouting'
};

interface InboxAction {
    id: string;
    label: string;
}

interface InboxItem {
    id: string | number;
    type?: string;
    title: string;
    body: string;
    season?: number;
    week?: number;
    actions?: InboxAction[];
    resolved?: boolean;
}

interface InboxProps {
    inbox?: InboxItem[];
    onAction: (item: InboxItem, actionId: string) => void;
    onMarkRead?: (itemId: string | number) => void;
    message?: string;
}

const Inbox = ({ inbox, onAction, message }: InboxProps) => {
    const [filter, setFilter] = useState('all');
    const items = (inbox || []).filter(item => filter === 'all' || item.type === filter);
    const unresolved = (inbox || []).filter(i => i.actions && !i.resolved).length;

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <div>
                    <h2 style={{ marginBottom: '8px' }}>Inbox</h2>
                    <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
                        Club news, media, and decisions.{unresolved > 0 ? ` ${unresolved} item(s) need a response.` : ''}
                    </p>
                </div>
                <select className="text-input" aria-label="Filter messages" style={{ maxWidth: '220px' }} value={filter} onChange={e => setFilter(e.target.value)}>
                    <option value="all">All messages</option>
                    <option value="press">Press conferences</option>
                    <option value="private-life">Player welfare</option>
                    <option value="poaching">Recruitment & poaching</option>
                    <option value="transfer">Transfers</option>
                    <option value="result">Results</option>
                    <option value="media">Media</option>
                    <option value="board">Board</option>
                    <option value="award">Awards</option>
                    <option value="story">Player stories</option>
                    <option value="promise">Promises</option>
                    <option value="scouting">Scouting reports</option>
                </select>
            </div>

            {message && <p className="screen-message" role="status">{message}</p>}

            {items.length === 0 ? (
                <div className="card"><h3>No messages</h3><p style={{ color: 'var(--text-secondary)' }}>News and events will land here as weeks pass.</p></div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {items.map(item => (
                        <div key={item.id} className="card" style={{ opacity: item.resolved && item.actions ? 0.65 : 1 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                                <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <Icon name={ownLookup(TYPE_ICONS, item.type) || 'inbox'} size={16} style={{ color: 'var(--spot-bright)' }} />
                                    {item.title}
                                </h3>
                                <span style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', whiteSpace: 'nowrap' }}>S{item.season} W{item.week}</span>
                            </div>
                            <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6, margin: '12px 0' }}>{item.body}</p>
                            {item.actions && !item.resolved && (
                                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                                    {item.actions.map(action => (
                                        <button key={action.id} className="table-action" onClick={() => onAction(item, action.id)}>
                                            {action.label}
                                        </button>
                                    ))}
                                </div>
                            )}
                            {item.actions && item.resolved && (
                                <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--success-color)', fontWeight: 700 }}>Handled</p>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default Inbox;
