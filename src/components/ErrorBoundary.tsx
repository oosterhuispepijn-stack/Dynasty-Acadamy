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
                    <button className="home-menu-button primary" onClick={() => window.location.reload()}>
                        Reload to main menu
                    </button>
                </div>
            </div>
        );
    }
}
