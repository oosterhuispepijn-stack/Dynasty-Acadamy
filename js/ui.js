const UI = {
    showView(viewName) {
        const content = document.getElementById('main-content');
        this.activeView = viewName;
        switch(viewName) {
            case 'dashboard':
                content.innerHTML = '<h2>Dashboard</h2><div id="dashboard-info" class="grid-container"></div>';
                this.renderDashboard();
                break;
            case 'squad':
                content.innerHTML = '<h2>Squad</h2><div id="squad-list"></div>';
                this.renderSquad();
                break;
            case 'academy':
                content.innerHTML = '<h2>Youth Academy</h2><div id="academy-list"></div>';
                this.renderAcademy();
                break;
            case 'schedule':
                content.innerHTML = '<h2>Schedule</h2><div id="match-schedule"></div>';
                this.renderSchedule();
                break;
            case 'finances':
                content.innerHTML = '<h2>Finances</h2><div id="finance-details"></div>';
                this.renderFinances();
                break;
        }
    },

    renderDashboard() {
        const div = document.getElementById('dashboard-info');
        div.innerHTML = `
            <div class="card">
                <h3>Club DNA</h3>
                <p>Academy focus: ${game.club.dna.academyFocus}</p>
                <p>Attacking Style: ${game.club.dna.attackingStyle}</p>
            </div>
            <div class="card">
                <h3>Stadium: ${game.club.stadium.name}</h3>
                <p>Capacity: ${game.club.stadium.capacity.toLocaleString()}</p>
            </div>
            <div class="card">
                <h3>Staff</h3>
                <p>Head of Youth: ${game.club.staff.headOfYouth.name}</p>
                <p>Coach: ${game.club.staff.coach.name}</p>
            </div>
            <div class="card">
                <h3>Next Match</h3>
                <p>${this.getNextMatchInfo()}</p>
            </div>
        `;
    },

    getNextMatchInfo() {
        const nextMatch = game.schedule.find(m => m.week >= game.week && !m.played);
        return nextMatch ? `Week ${nextMatch.week} vs ${nextMatch.opponent}` : "No more matches this season";
    },

    renderSquad() {
        const div = document.getElementById('squad-list');
        let html = '<table><tr><th>Name</th><th>Pos</th><th>Age</th><th>Skill</th><th>Pot</th></tr>';
        game.club.squad.forEach(p => {
            html += `<tr onclick="game.ui.showPlayerDetail(${p.id})">
                <td>${p.name}</td>
                <td>${p.position}</td>
                <td>${p.age}</td>
                <td>${p.skill}</td>
                <td>${p.potential}</td>
            </tr>`;
        });
        html += '</table>';
        div.innerHTML = html;
    },

    renderAcademy() {
        const div = document.getElementById('academy-list');
        let html = '<table><tr><th>Name</th><th>Pos</th><th>Age</th><th>Pot</th><th>Action</th></tr>';
        game.club.academy.forEach(p => {
            html += `<tr onclick="game.ui.showPlayerDetail(${p.id})">
                <td>${p.name}</td>
                <td>${p.position}</td>
                <td>${p.age}</td>
                <td>${p.potential}</td>
                <td><button onclick="event.stopPropagation(); game.promotePlayer(${p.id})">Promote</button></td>
            </tr>`;
        });
        html += '</table>';
        div.innerHTML = html;
    },

    renderSchedule() {
        const div = document.getElementById('match-schedule');
        let html = '<table><tr><th>Week</th><th>Opponent</th><th>Result</th></tr>';
        game.schedule.forEach(m => {
            html += `<tr>
                <td>${m.week}</td>
                <td>${m.opponent}</td>
                <td>${m.played ? m.result : '-'}</td>
            </tr>`;
        });
        html += '</table>';
        div.innerHTML = html;
    },

    renderFinances() {
        const div = document.getElementById('finance-details');
        const wages = game.calculateWageBill();
        const ticketIncome = game.club.stadium.capacity * 15;
        div.innerHTML = `
            <div class="card">
                <h3>Weekly Balance Sheet</h3>
                <p>Ticket Income: +$${ticketIncome.toLocaleString()}</p>
                <p>Sponsorship: +$10,000</p>
                <p>Wage Bill: -$${wages.toLocaleString()}</p>
                <hr>
                <p><strong>Weekly Net: $${(ticketIncome + 10000 - wages).toLocaleString()}</strong></p>
            </div>
        `;
    },

    showPlayerDetail(playerId) {
        const player = game.club.squad.find(p => p.id === playerId) || game.club.academy.find(p => p.id === playerId);
        const modal = document.getElementById('player-modal');
        modal.style.display = 'block';
        modal.innerHTML = `
            <div class="modal-content">
                <span class="close" onclick="document.getElementById('player-modal').style.display='none'" style="float:right; cursor:pointer; font-size: 28px;">&times;</span>
                <h2>${player.name}</h2>
                <div class="grid-container">
                    <div>
                        <p><strong>Position:</strong> ${player.position}</p>
                        <p><strong>Age:</strong> ${player.age}</p>
                        <p><strong>Skill:</strong> ${player.skill}</p>
                        <p><strong>Potential:</strong> ${player.potential}</p>
                    </div>
                    <div>
                        <p><strong>Wage:</strong> $${player.contract.wage.toLocaleString()}</p>
                        <p><strong>Contract:</strong> ${player.contract.years} years</p>
                        <p><strong>Goal:</strong> ${player.contract.goal}</p>
                    </div>
                </div>
                <h3>Player Story</h3>
                <p>${player.story}</p>
                <h3>Stats</h3>
                <p>Appearances: ${player.stats.appearances}, Goals: ${player.stats.goals}, Assists: ${player.stats.assists}</p>
            </div>
        `;
    },

    updateSidebar() {
        document.getElementById('current-date').innerText = `Season ${game.season}, Week ${game.week}`;
        document.getElementById('balance').innerText = `Balance: $${game.club.balance.toLocaleString()}`;
    }
};
