// Pitch coordinates (percent, 0-100) for each formation's 11 detailed slots.
// y=0 is the attacking end (opponent's goal), y=100 is the own goal.
export interface FormationSlot {
    role: string;
    x: number;
    y: number;
}

export const FORMATION_LAYOUTS: Record<string, FormationSlot[]> = {
    '4-3-3': [
        { role: 'GK', x: 50, y: 93 },
        { role: 'LB', x: 15, y: 72 }, { role: 'CB', x: 38, y: 75 }, { role: 'CB', x: 62, y: 75 }, { role: 'RB', x: 85, y: 72 },
        { role: 'CM', x: 25, y: 50 }, { role: 'CDM', x: 50, y: 55 }, { role: 'CM', x: 75, y: 50 },
        { role: 'LW', x: 20, y: 16 }, { role: 'ST', x: 50, y: 12 }, { role: 'RW', x: 80, y: 16 }
    ],
    '4-2-3-1': [
        { role: 'GK', x: 50, y: 93 },
        { role: 'LB', x: 15, y: 72 }, { role: 'CB', x: 38, y: 75 }, { role: 'CB', x: 62, y: 75 }, { role: 'RB', x: 85, y: 72 },
        { role: 'CDM', x: 35, y: 58 }, { role: 'CDM', x: 65, y: 58 },
        { role: 'LW', x: 20, y: 36 }, { role: 'CAM', x: 50, y: 32 }, { role: 'RW', x: 80, y: 36 },
        { role: 'ST', x: 50, y: 12 }
    ],
    '4-4-2': [
        { role: 'GK', x: 50, y: 93 },
        { role: 'LB', x: 15, y: 72 }, { role: 'CB', x: 38, y: 75 }, { role: 'CB', x: 62, y: 75 }, { role: 'RB', x: 85, y: 72 },
        { role: 'LM', x: 12, y: 48 }, { role: 'CM', x: 37, y: 50 }, { role: 'CM', x: 63, y: 50 }, { role: 'RM', x: 88, y: 48 },
        { role: 'ST', x: 35, y: 15 }, { role: 'ST', x: 65, y: 15 }
    ],
    '3-5-2': [
        { role: 'GK', x: 50, y: 93 },
        { role: 'CB', x: 25, y: 75 }, { role: 'CB', x: 50, y: 78 }, { role: 'CB', x: 75, y: 75 },
        { role: 'LWB', x: 8, y: 50 }, { role: 'CM', x: 29, y: 52 }, { role: 'CDM', x: 50, y: 55 }, { role: 'CM', x: 71, y: 52 }, { role: 'RWB', x: 92, y: 50 },
        { role: 'ST', x: 35, y: 15 }, { role: 'ST', x: 65, y: 15 }
    ],
    '5-3-2': [
        { role: 'GK', x: 50, y: 93 },
        { role: 'LWB', x: 8, y: 74 }, { role: 'CB', x: 29, y: 77 }, { role: 'CB', x: 50, y: 79 }, { role: 'CB', x: 71, y: 77 }, { role: 'RWB', x: 92, y: 74 },
        { role: 'CM', x: 25, y: 48 }, { role: 'CDM', x: 50, y: 52 }, { role: 'CM', x: 75, y: 48 },
        { role: 'ST', x: 35, y: 15 }, { role: 'ST', x: 65, y: 15 }
    ],
    '4-1-2-1-2': [
        { role: 'GK', x: 50, y: 93 },
        { role: 'LB', x: 15, y: 72 }, { role: 'CB', x: 38, y: 75 }, { role: 'CB', x: 62, y: 75 }, { role: 'RB', x: 85, y: 72 },
        { role: 'CDM', x: 50, y: 60 },
        { role: 'CM', x: 25, y: 44 }, { role: 'CM', x: 75, y: 44 },
        { role: 'CAM', x: 50, y: 28 },
        { role: 'ST', x: 35, y: 12 }, { role: 'ST', x: 65, y: 12 }
    ],
    '4-5-1': [
        { role: 'GK', x: 50, y: 93 },
        { role: 'LB', x: 15, y: 72 }, { role: 'CB', x: 38, y: 75 }, { role: 'CB', x: 62, y: 75 }, { role: 'RB', x: 85, y: 72 },
        { role: 'LM', x: 8, y: 47 }, { role: 'CM', x: 29, y: 50 }, { role: 'CDM', x: 50, y: 52 }, { role: 'CM', x: 71, y: 50 }, { role: 'RM', x: 92, y: 47 },
        { role: 'ST', x: 50, y: 15 }
    ],
    '4-3-1-2': [
        { role: 'GK', x: 50, y: 93 },
        { role: 'LB', x: 15, y: 72 }, { role: 'CB', x: 38, y: 75 }, { role: 'CB', x: 62, y: 75 }, { role: 'RB', x: 85, y: 72 },
        { role: 'CM', x: 25, y: 54 }, { role: 'CDM', x: 50, y: 58 }, { role: 'CM', x: 75, y: 54 },
        { role: 'CAM', x: 50, y: 34 },
        { role: 'ST', x: 35, y: 12 }, { role: 'ST', x: 65, y: 12 }
    ],
    '3-4-3': [
        { role: 'GK', x: 50, y: 93 },
        { role: 'CB', x: 25, y: 75 }, { role: 'CB', x: 50, y: 78 }, { role: 'CB', x: 75, y: 75 },
        { role: 'LM', x: 12, y: 48 }, { role: 'CM', x: 37, y: 50 }, { role: 'CM', x: 63, y: 50 }, { role: 'RM', x: 88, y: 48 },
        { role: 'LW', x: 20, y: 16 }, { role: 'ST', x: 50, y: 12 }, { role: 'RW', x: 80, y: 16 }
    ],
    '4-2-2-2': [
        { role: 'GK', x: 50, y: 93 },
        { role: 'LB', x: 15, y: 72 }, { role: 'CB', x: 38, y: 75 }, { role: 'CB', x: 62, y: 75 }, { role: 'RB', x: 85, y: 72 },
        { role: 'CDM', x: 35, y: 58 }, { role: 'CDM', x: 65, y: 58 },
        { role: 'CAM', x: 35, y: 36 }, { role: 'CAM', x: 65, y: 36 },
        { role: 'ST', x: 35, y: 14 }, { role: 'ST', x: 65, y: 14 }
    ]
};

export const getFormationSlots = (formationId: string): FormationSlot[] => FORMATION_LAYOUTS[formationId] || FORMATION_LAYOUTS['4-3-3'];
