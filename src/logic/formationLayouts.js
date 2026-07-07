// Pitch coordinates (percent, 0-100) for each formation's 11 slots, listed
// in the same GK -> DEF -> MID -> FWD order that MatchEngine.getBestEleven
// fills its eleven in, so slot[i] always lines up with eleven[i]. y=0 is the
// attacking end (opponent's goal), y=100 is the own goal (GK's end).
export const FORMATION_LAYOUTS = {
    '4-3-3': [
        { role: 'GK', x: 50, y: 93 },
        { role: 'DEF', x: 15, y: 72 }, { role: 'DEF', x: 38, y: 75 }, { role: 'DEF', x: 62, y: 75 }, { role: 'DEF', x: 85, y: 72 },
        { role: 'MID', x: 25, y: 50 }, { role: 'MID', x: 50, y: 55 }, { role: 'MID', x: 75, y: 50 },
        { role: 'FWD', x: 20, y: 16 }, { role: 'FWD', x: 50, y: 12 }, { role: 'FWD', x: 80, y: 16 }
    ],
    '4-2-3-1': [
        { role: 'GK', x: 50, y: 93 },
        { role: 'DEF', x: 15, y: 72 }, { role: 'DEF', x: 38, y: 75 }, { role: 'DEF', x: 62, y: 75 }, { role: 'DEF', x: 85, y: 72 },
        { role: 'MID', x: 35, y: 58 }, { role: 'MID', x: 65, y: 58 },
        { role: 'MID', x: 20, y: 36 }, { role: 'MID', x: 50, y: 32 }, { role: 'MID', x: 80, y: 36 },
        { role: 'FWD', x: 50, y: 12 }
    ],
    '4-4-2': [
        { role: 'GK', x: 50, y: 93 },
        { role: 'DEF', x: 15, y: 72 }, { role: 'DEF', x: 38, y: 75 }, { role: 'DEF', x: 62, y: 75 }, { role: 'DEF', x: 85, y: 72 },
        { role: 'MID', x: 12, y: 48 }, { role: 'MID', x: 37, y: 50 }, { role: 'MID', x: 63, y: 50 }, { role: 'MID', x: 88, y: 48 },
        { role: 'FWD', x: 35, y: 15 }, { role: 'FWD', x: 65, y: 15 }
    ],
    '3-5-2': [
        { role: 'GK', x: 50, y: 93 },
        { role: 'DEF', x: 25, y: 75 }, { role: 'DEF', x: 50, y: 78 }, { role: 'DEF', x: 75, y: 75 },
        { role: 'MID', x: 8, y: 50 }, { role: 'MID', x: 29, y: 52 }, { role: 'MID', x: 50, y: 55 }, { role: 'MID', x: 71, y: 52 }, { role: 'MID', x: 92, y: 50 },
        { role: 'FWD', x: 35, y: 15 }, { role: 'FWD', x: 65, y: 15 }
    ],
    '5-3-2': [
        { role: 'GK', x: 50, y: 93 },
        { role: 'DEF', x: 8, y: 74 }, { role: 'DEF', x: 29, y: 77 }, { role: 'DEF', x: 50, y: 79 }, { role: 'DEF', x: 71, y: 77 }, { role: 'DEF', x: 92, y: 74 },
        { role: 'MID', x: 25, y: 48 }, { role: 'MID', x: 50, y: 52 }, { role: 'MID', x: 75, y: 48 },
        { role: 'FWD', x: 35, y: 15 }, { role: 'FWD', x: 65, y: 15 }
    ],
    '4-1-2-1-2': [
        { role: 'GK', x: 50, y: 93 },
        { role: 'DEF', x: 15, y: 72 }, { role: 'DEF', x: 38, y: 75 }, { role: 'DEF', x: 62, y: 75 }, { role: 'DEF', x: 85, y: 72 },
        { role: 'MID', x: 50, y: 60 },
        { role: 'MID', x: 25, y: 44 }, { role: 'MID', x: 75, y: 44 },
        { role: 'MID', x: 50, y: 28 },
        { role: 'FWD', x: 35, y: 12 }, { role: 'FWD', x: 65, y: 12 }
    ],
    '4-5-1': [
        { role: 'GK', x: 50, y: 93 },
        { role: 'DEF', x: 15, y: 72 }, { role: 'DEF', x: 38, y: 75 }, { role: 'DEF', x: 62, y: 75 }, { role: 'DEF', x: 85, y: 72 },
        { role: 'MID', x: 8, y: 47 }, { role: 'MID', x: 29, y: 50 }, { role: 'MID', x: 50, y: 52 }, { role: 'MID', x: 71, y: 50 }, { role: 'MID', x: 92, y: 47 },
        { role: 'FWD', x: 50, y: 15 }
    ],
    '4-3-1-2': [
        { role: 'GK', x: 50, y: 93 },
        { role: 'DEF', x: 15, y: 72 }, { role: 'DEF', x: 38, y: 75 }, { role: 'DEF', x: 62, y: 75 }, { role: 'DEF', x: 85, y: 72 },
        { role: 'MID', x: 25, y: 54 }, { role: 'MID', x: 50, y: 58 }, { role: 'MID', x: 75, y: 54 },
        { role: 'MID', x: 50, y: 34 },
        { role: 'FWD', x: 35, y: 12 }, { role: 'FWD', x: 65, y: 12 }
    ],
    '3-4-3': [
        { role: 'GK', x: 50, y: 93 },
        { role: 'DEF', x: 25, y: 75 }, { role: 'DEF', x: 50, y: 78 }, { role: 'DEF', x: 75, y: 75 },
        { role: 'MID', x: 12, y: 48 }, { role: 'MID', x: 37, y: 50 }, { role: 'MID', x: 63, y: 50 }, { role: 'MID', x: 88, y: 48 },
        { role: 'FWD', x: 20, y: 16 }, { role: 'FWD', x: 50, y: 12 }, { role: 'FWD', x: 80, y: 16 }
    ],
    '4-2-2-2': [
        { role: 'GK', x: 50, y: 93 },
        { role: 'DEF', x: 15, y: 72 }, { role: 'DEF', x: 38, y: 75 }, { role: 'DEF', x: 62, y: 75 }, { role: 'DEF', x: 85, y: 72 },
        { role: 'MID', x: 35, y: 58 }, { role: 'MID', x: 65, y: 58 },
        { role: 'MID', x: 35, y: 36 }, { role: 'MID', x: 65, y: 36 },
        { role: 'FWD', x: 35, y: 14 }, { role: 'FWD', x: 65, y: 14 }
    ]
};

export const getFormationSlots = (formationId) => FORMATION_LAYOUTS[formationId] || FORMATION_LAYOUTS['4-3-3'];
