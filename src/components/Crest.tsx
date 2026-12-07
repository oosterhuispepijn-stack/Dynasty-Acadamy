import React, { useId } from 'react';
import { normalizeIdentity } from '../logic/clubCreation';

const SHAPES: Record<string, React.ReactNode> = {
    shield: <path d="M50 4 L92 15 V47 C92 73 73 89 50 97 C27 89 8 73 8 47 V15 Z" />,
    round: <circle cx="50" cy="50" r="45" />,
    diamond: <path d="M50 3 L97 50 L50 97 L3 50 Z" />,
    classic: <path d="M10 6 H90 V54 C90 79 71 91 50 97 C29 91 10 79 10 54 Z" />
};

function starPoints(cx: number, cy: number, outer: number, inner: number) {
    const points: string[] = [];
    for (let i = 0; i < 10; i += 1) {
        const r = i % 2 === 0 ? outer : inner;
        const angle = -Math.PI / 2 + (i * Math.PI) / 5;
        points.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
    }
    return points.join(' ');
}

interface CrestProps {
    identity: unknown;
    clubName?: string;
    size?: number;
    className?: string;
    /** Decorative by default; pass a label when the crest is the only content. */
    label?: string;
}

/** The club badge, drawn from the identity's shape, emblem and two colours. */
export default function Crest({ identity, clubName = 'Dynasty FC', size = 40, className, label }: CrestProps) {
    const id = normalizeIdentity(identity, clubName);
    const clipId = `crest-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
    const { primary, secondary } = id.colors;
    const shape = SHAPES[id.crest.shape] || SHAPES.shield;

    let emblem: React.ReactNode;
    switch (id.crest.emblem) {
        case 'star':
            emblem = <polygon points={starPoints(50, 50, 24, 10)} fill={secondary} />;
            break;
        case 'ball':
            emblem = (
                <g>
                    <circle cx="50" cy="50" r="21" fill={secondary} />
                    <polygon points="50,40 59.5,47 56,58 44,58 40.5,47" fill={primary} />
                </g>
            );
            break;
        case 'crown':
            emblem = <path d="M28 64 L25 36 L39 48 L50 30 L61 48 L75 36 L72 64 Z M28 68 H72 V74 H28 Z" fill={secondary} />;
            break;
        case 'tree':
            emblem = (
                <g fill={secondary}>
                    <circle cx="50" cy="40" r="17" />
                    <circle cx="37" cy="50" r="11" />
                    <circle cx="63" cy="50" r="11" />
                    <rect x="46" y="52" width="8" height="22" />
                </g>
            );
            break;
        case 'stripes':
            emblem = (
                <g fill={secondary} clipPath={`url(#${clipId})`}>
                    <rect x="22" y="0" width="12" height="100" />
                    <rect x="44" y="0" width="12" height="100" />
                    <rect x="66" y="0" width="12" height="100" />
                </g>
            );
            break;
        case 'lion':
            emblem = (
                <g fill={secondary}>
                    <path d="M26 34 L50 52 L74 34 V46 L50 64 L26 46 Z" />
                    <path d="M26 52 L50 70 L74 52 V62 L50 80 L26 62 Z" opacity="0.7" />
                </g>
            );
            break;
        default:
            emblem = (
                <text
                    x="50" y="50" textAnchor="middle" dominantBaseline="central"
                    fontFamily="var(--font-display, sans-serif)" fontWeight="800"
                    fontSize={id.shortName.length > 3 ? 22 : 28} fill={secondary}
                >
                    {id.shortName}
                </text>
            );
    }

    return (
        <svg
            viewBox="0 0 100 100"
            width={size}
            height={size}
            className={className}
            role={label ? 'img' : undefined}
            aria-label={label}
            aria-hidden={label ? undefined : true}
        >
            <defs>
                <clipPath id={clipId}>{shape}</clipPath>
            </defs>
            <g fill={primary}>{shape}</g>
            {emblem}
            <g fill="none" stroke={secondary} strokeWidth="5">{shape}</g>
        </svg>
    );
}
