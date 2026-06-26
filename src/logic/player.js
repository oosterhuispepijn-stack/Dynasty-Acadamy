export class Player {
    constructor(id, name, age, position, attributes, potential) {
        this.id = id;
        this.name = name;
        this.age = age;
        this.position = position;
        this.attributes = attributes;
        this.skill = calculatePlayerRating(position, attributes);
        this.potential = potential;
        this.dynamicPotential = potential;
        this.form = 50;
        this.fitness = 100;
        this.happiness = 75;
        this.contract = {
            wage: Math.floor(this.skill * 100),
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

export const attributeNames = [
    'pace',
    'shooting',
    'passing',
    'dribbling',
    'defending',
    'physical',
    'goalkeeping',
    'mentality'
];

const ratingWeights = {
    GK: { goalkeeping: 0.42, mentality: 0.18, physical: 0.14, passing: 0.1, defending: 0.08, pace: 0.04, dribbling: 0.02, shooting: 0.02 },
    DEF: { defending: 0.32, physical: 0.2, pace: 0.14, mentality: 0.12, passing: 0.1, dribbling: 0.06, shooting: 0.04, goalkeeping: 0.02 },
    MID: { passing: 0.25, mentality: 0.18, dribbling: 0.16, physical: 0.12, defending: 0.12, pace: 0.1, shooting: 0.06, goalkeeping: 0.01 },
    FWD: { shooting: 0.3, pace: 0.18, dribbling: 0.17, mentality: 0.12, physical: 0.1, passing: 0.08, defending: 0.04, goalkeeping: 0.01 }
};

const clampRating = (value) => Math.max(1, Math.min(99, Math.round(value)));

const randomBetween = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

export function calculatePlayerRating(position, attributes) {
    const weights = ratingWeights[position] || ratingWeights.MID;
    const weightedRating = Object.entries(weights).reduce((sum, [attribute, weight]) => {
        return sum + (attributes[attribute] || 1) * weight;
    }, 0);
    return clampRating(weightedRating);
}

export function generateAttributes(position, baseRating) {
    const weights = ratingWeights[position] || ratingWeights.MID;
    return attributeNames.reduce((attributes, attribute) => {
        const positionalWeight = weights[attribute] || 0.05;
        const bonus = Math.round(positionalWeight * 30);
        const spread = randomBetween(-12, 12);
        attributes[attribute] = clampRating(baseRating + bonus + spread);
        return attributes;
    }, {});
}

export function developPlayerAttributes(player, growthChance) {
    if (player.skill >= player.dynamicPotential || Math.random() >= growthChance) {
        return player;
    }

    const currentAttributes = player.attributes || generateAttributes(player.position, player.skill || 50);
    const weightedAttributes = Object.entries(ratingWeights[player.position] || ratingWeights.MID)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([attribute]) => attribute);
    const attributeToImprove = weightedAttributes[Math.floor(Math.random() * weightedAttributes.length)];
    const attributes = {
        ...currentAttributes,
        [attributeToImprove]: clampRating((currentAttributes[attributeToImprove] || 1) + 1)
    };
    const skill = Math.min(player.dynamicPotential, calculatePlayerRating(player.position, attributes));

    return {
        ...player,
        attributes,
        skill,
        contract: {
            ...player.contract,
            wage: Math.max(player.contract.wage, Math.floor(skill * 100))
        }
    };
}

export function generateRandomPlayer(id, minAge = 16, maxAge = 35, isAcademy = false) {
    const firstNames = ['John', 'James', 'Robert', 'Michael', 'William', 'David', 'Richard', 'Joseph', 'Thomas', 'Charles', 'Daniel', 'Matthew', 'Anthony', 'Mark', 'Donald', 'Steven', 'Paul', 'Andrew', 'Joshua', 'Kenneth'];
    const lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson', 'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin'];

    const name = `${firstNames[Math.floor(Math.random() * firstNames.length)]} ${lastNames[Math.floor(Math.random() * lastNames.length)]}`;
    const age = Math.floor(Math.random() * (maxAge - minAge + 1)) + minAge;
    const position = positions[Math.floor(Math.random() * positions.length)];

    let baseRating, potential;
    if (isAcademy) {
        baseRating = randomBetween(24, 45);
        potential = randomBetween(Math.max(50, baseRating + 12), 99);
    } else {
        baseRating = randomBetween(40, 79);
        potential = Math.min(99, baseRating + randomBetween(5, 20));
    }
    const attributes = generateAttributes(position, baseRating);
    const skill = calculatePlayerRating(position, attributes);
    potential = Math.max(potential, skill);

    return new Player(id, name, age, position, attributes, potential);
}

export function generateAcademyIntake(startIndex, count = 3) {
    const intake = [];
    for (let i = 0; i < count; i++) {
        intake.push(generateRandomPlayer(startIndex + i, 14, 16, true));
    }
    return intake;
}
