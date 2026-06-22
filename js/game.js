class Club {
    constructor(name, balance) {
        this.name = name;
        this.balance = balance;
        this.squad = [];
        this.academy = [];
        this.stadium = {
            name: "Community Stadium",
            capacity: 2500,
            expansionCost: 1000000
        };
        this.staff = {
            headOfYouth: { name: "None", skill: 0, wage: 0 },
            coach: { name: "None", skill: 0, wage: 0 },
            sportsScientist: { name: "None", skill: 0, wage: 0 },
            psychologist: { name: "None", skill: 0, wage: 0 }
        };
        this.dna = {
            academyFocus: 80,
            attackingStyle: 50,
            discipline: 50
        };
    }
}

const game = {
    week: 1,
    season: 1,
    club: null,
    schedule: [],
    ui: UI,
    playerIdCounter: 1,

    init() {
        this.club = new Club("My Academy Club", 1000000);

        // Generate initial squad
        for (let i = 0; i < 20; i++) {
            this.club.squad.push(generateRandomPlayer(this.playerIdCounter++, 18, 32));
        }

        // Generate initial academy
        for (let i = 0; i < 6; i++) {
            this.club.academy.push(generateRandomPlayer(this.playerIdCounter++, 14, 16, true));
        }

        this.generateSchedule();

        this.ui.updateSidebar();
        this.ui.showView('dashboard');
    },

    generateSchedule() {
        this.schedule = [];
        const opponents = ["Rival FC", "City United", "Town Rovers", "Athletic Park", "Dynasty City"];
        for (let i = 1; i <= 40; i++) {
            const opponent = opponents[Math.floor(Math.random() * opponents.length)];
            this.schedule.push({ week: i, opponent: opponent, played: false, result: null });
        }
    },

    nextWeek() {
        this.processEconomy();
        this.processMatch();
        this.updatePlayers();
        this.processAcademy();
        this.week++;
        if (this.week > 40) {
            this.week = 1;
            this.season++;
            this.generateSchedule();
            this.academyAnnualIntake();
        }
        this.ui.updateSidebar();
        this.ui.showView(this.ui.activeView || 'dashboard');
    },

    processEconomy() {
        const wages = this.calculateWageBill();
        const ticketIncome = this.club.stadium.capacity * 15; // $15 per ticket
        const sponsors = 10000;
        const totalIncome = ticketIncome + sponsors;
        this.club.balance += (totalIncome - wages);
    },

    calculateWageBill() {
        let squadWages = this.club.squad.reduce((sum, p) => sum + p.contract.wage, 0);
        let staffWages = Object.values(this.club.staff).reduce((sum, s) => sum + s.wage, 0);
        return squadWages + staffWages;
    },

    processMatch() {
        const match = this.schedule.find(m => m.week === this.week);
        if (match && !match.played) {
            const rivalSquad = Array(11).fill(null).map((_, i) => generateRandomPlayer(0, 20, 30));
            const result = MatchEngine.simulate(this.club, { squad: rivalSquad });
            match.played = true;
            match.result = `${result.homeGoals} - ${result.awayGoals}`;
            alert(`Match Day! ${this.club.name} ${result.homeGoals} - ${result.awayGoals} ${match.opponent}`);
        }
    },

    updatePlayers() {
        // Aging
        if (this.week === 1 && this.season > 1) {
            this.club.squad.forEach(p => p.age++);
            this.club.academy.forEach(p => p.age++);
        }

        // Development
        this.club.squad.forEach(p => {
            if (p.skill < p.dynamicPotential && Math.random() < 0.05) {
                p.skill++;
            }
        });
        this.club.academy.forEach(p => {
            if (p.skill < p.dynamicPotential && Math.random() < 0.1) {
                p.skill++;
            }
        });
    },

    processAcademy() {
        // Occasionally discover a new talent
        if (Math.random() < 0.05) {
            const newTalent = generateRandomPlayer(this.playerIdCounter++, 14, 15, true);
            this.club.academy.push(newTalent);
            console.log(`New talent discovered: ${newTalent.name}`);
        }
    },

    academyAnnualIntake() {
        const intake = generateAcademyIntake(this.playerIdCounter, 5);
        this.playerIdCounter += 5;
        this.club.academy.push(...intake);
        alert("New Youth Intake has arrived at the academy!");
    },

    promotePlayer(playerId) {
        const index = this.club.academy.findIndex(p => p.id === playerId);
        if (index !== -1) {
            const player = this.club.academy.splice(index, 1)[0];
            this.club.squad.push(player);
            this.ui.showView('academy');
        }
    }
};

window.onload = () => game.init();
