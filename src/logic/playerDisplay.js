// Shared display helpers for player attribute/personality rendering,
// used by both the single-player profile and the comparison view so the
// two stay visually and numerically consistent.

export const GROUP_LABELS = { technical: 'Technical', physical: 'Physical', mental: 'Mental', goalkeeping: 'Goalkeeping' };

export const ATTRIBUTE_LABELS = {
    pace: 'Pace', shooting: 'Shooting', passing: 'Passing', dribbling: 'Dribbling', defending: 'Defending',
    physical: 'Physicality', goalkeeping: 'Goalkeeping', mentality: 'Mentality', ballControl: 'Ball Control',
    crossing: 'Crossing', stamina: 'Stamina', strength: 'Strength', agility: 'Agility', decisions: 'Decisions',
    concentration: 'Concentration', bravery: 'Bravery', teamwork: 'Teamwork'
};

export const PERSONALITY_LABELS = {
    professionalism: 'Professionalism', ambition: 'Ambition', loyalty: 'Loyalty',
    discipline: 'Discipline', leadership: 'Leadership', composure: 'Composure',
    consistency: 'Consistency', adaptability: 'Adaptability', versatility: 'Versatility'
};

export const attrColor = (score) => (score >= 15 ? 'var(--success-color)' : score >= 10 ? 'var(--text-color)' : 'var(--danger-color)');
