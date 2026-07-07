import { randInt, pick } from './rng';
import { STAFF_ROLES } from './constants';
import { randomName } from './player';

let staffIdCounter = 1;

export function createStaffMember(role, qualityMin = 30, qualityMax = 85) {
    const skill = randInt(qualityMin, qualityMax);
    return {
        id: `staff-${Date.now()}-${staffIdCounter++}`,
        name: randomName(),
        role,
        roleName: STAFF_ROLES[role]?.name || role,
        skill,
        wage: Math.round(skill * 80 + randInt(0, 1500)),
        age: randInt(30, 62)
    };
}

// A rolling market of hireable staff (GDD #24).
export function generateStaffMarket(count = 8) {
    const roles = Object.keys(STAFF_ROLES);
    return Array.from({ length: count }, () => createStaffMember(pick(roles)));
}

export function staffSkill(club, role) {
    const fromList = (club.staffList || []).filter(s => s.role === role);
    const legacy = club.staff?.[role];
    const best = Math.max(
        0,
        ...fromList.map(s => s.skill),
        legacy?.skill || 0
    );
    return best;
}

export function hasStaff(club, role) {
    return staffSkill(club, role) > 0;
}

// Staff grow slowly with experience.
export function developStaff(staffList) {
    return (staffList || []).map(s => (randInt(1, 40) === 1 && s.skill < 95 ? { ...s, skill: s.skill + 1 } : s));
}

// Scouting reveal level for hidden attributes (GDD #9).
export function scoutRevealLevel(club) {
    const analyst = staffSkill(club, 'talentAnalyst');
    const scout = staffSkill(club, 'youthScout');
    const best = Math.max(analyst, scout);
    if (best >= 75) return 3;
    if (best >= 55) return 2;
    if (best >= 30) return 1;
    return 0;
}
