import React from 'react';

interface ErrorBoundaryProps {
    children: React.ReactNode;
}

interface ErrorBoundaryState {
    error: unknown;
}

// Last line of defence: a render error (for example from a damaged save) shows
// a recovery screen instead of a blank page. Saves in localStorage are untouched.
export default class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
    constructor(props: ErrorBoundaryProps) {
        super(props);
        this.state = { error: null };
    }

    static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
        return { error };
    }

    componentDidCatch(error: unknown, info: React.ErrorInfo): void {
        console.error('Dynasty Academy crashed:', error, info?.componentStack);
    }

    private backupAndResetSaves = (): void => {
        const confirmed = window.confirm(
            'Back up your saved data to a JSON file and reset browser storage so the game can reload cleanly?'
        );
        if (!confirmed) return;
        try {
            const backup: Record<string, string | null> = {
                'dynasty-academy-saves': localStorage.getItem('dynasty-academy-saves'),
                'dynasty-academy-save': localStorage.getItem('dynasty-academy-save')
            };
            const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `dynasty-academy-backup-${Date.now()}.json`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch {
            // Even if backup download fails (e.g. restricted storage), allow reset below.
        }
        try {
            localStorage.removeItem('dynasty-academy-saves');
            localStorage.removeItem('dynasty-academy-save');
        } catch {
            // Ignore storage removal errors and reload.
        }
        window.location.reload();
    };

    render(): React.ReactNode {
        if (!this.state.error) return this.props.children;
        const message = this.state.error instanceof Error
            ? this.state.error.message
            : String(this.state.error);
        return (
            <div id="home-screen" role="alert">
                <h1>Something went wrong</h1>
                <div className="home-panel" style={{ maxWidth: '560px' }}>
                    <p style={{ lineHeight: 1.6, marginBottom: '12px' }}>
                        The game hit an unexpected error and stopped. Your saved games have not been changed.
                    </p>
                    <p style={{ lineHeight: 1.6, marginBottom: '24px', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                        {message}
                    </p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <button className="home-menu-button primary" onClick={() => window.location.reload()}>
                            Reload to main menu
                        </button>
                        <button className="home-menu-button" onClick={this.backupAndResetSaves}>
                            Back up &amp; reset saves
                        </button>
                    </div>
                </div>
            </div>
        );
    }
}
