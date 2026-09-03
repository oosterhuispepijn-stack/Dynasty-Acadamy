export class Player {
    constructor(id, name, age, position, skill, potential, clubId = 'dynasty_fc', isAcademy = false) {
        this.id = id;
        this.name = name;
        this.age = age;
        this.position = position;
        this.skill = skill;
        this.potential = potential;
        this.dynamicPotential = potential;
        this.form = 50;
        this.fitness = 100;
        this.happiness = 75;

        // Origin metadata
        this.originClubId = clubId;
        this.academyGraduate = isAcademy;
        this.joinedSeason = 1;
        this.promotedSeason = isAcademy ? null : 1;
        this.formerClubIds = [];

        // Career lifecycle metadata
        this.internationalCaps = 0;
        this.milestones = [];
        this.transferHistory = [];
        this.sellOnClause = null;
        this.retired = false;

        this.contract = {
            wage: Math.floor(skill * 80),
            years: 3,
            goal: 'Stay at club'
        };
        this.stats = {
            appearances: 0,
            goals: 0,
            assists: 0,
            cleanSheets: 0
        };
        this.story = this.generateInitialStory();
    }

    generateInitialStory() {
        const stories = [
            "Local talent from the academy.",
            "Discovered playing in a local park.",
            "Signed after a successful trial.",
            "Seeking to make a name for himself.",
            "A technical player with great vision.",
            "Son of a former club legend.",
            "Found during an open trial day.",
            "Spotted by the Head of Youth scouting locally."
        ];
        return stories[Math.floor(Math.random() * stories.length)];
    }
}

export const positions = ['GK', 'DEF', 'MID', 'FWD'];

export function generateRandomPlayer(id, minAge = 16, maxAge = 35, isAcademy = false, clubId = 'dynasty_fc') {
    const firstNames = ['John', 'James', 'Robert', 'Michael', 'William', 'David', 'Richard', 'Joseph', 'Thomas', 'Charles', 'Daniel', 'Matthew', 'Anthony', 'Mark', 'Donald', 'Steven', 'Paul', 'Andrew', 'Joshua', 'Kenneth'];
    const lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson', 'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin'];

    const name = `${firstNames[Math.floor(Math.random() * firstNames.length)]} ${lastNames[Math.floor(Math.random() * lastNames.length)]}`;
    const age = Math.floor(Math.random() * (maxAge - minAge + 1)) + minAge;
    const position = positions[Math.floor(Math.random() * positions.length)];

    let skill, potential;
    if (isAcademy) {
        skill = Math.floor(Math.random() * 20) + 25;
        potential = Math.floor(Math.random() * 50) + 50;
    } else {
        skill = Math.floor(Math.random() * 40) + 40;
        potential = Math.min(100, skill + Math.floor(Math.random() * 20));
    }

    return new Player(id, name, age, position, skill, potential, clubId, isAcademy);
}

export function generateAcademyIntake(startIndex, count = 3) {
    const intake = [];
    for (let i = 0; i < count; i++) {
        intake.push(generateRandomPlayer(startIndex + i, 14, 16, true));
    }
    return intake;
}

export function agePlayer(player) {
    const newAge = player.age + 1;
    const currentYears = player.contract ? player.contract.years : 3;
    const remainingYears = Math.max(0, currentYears - 1);

    return {
        ...player,
        age: newAge,
        contract: {
            ...player.contract,
            years: remainingYears
        }
    };
}
