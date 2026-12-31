// Headless multi-season simulation runner for balance & regression baseline verification.
// Usage: npm run sim -- --seasons 20 --seeds 1-6 --mode dynasty --difficulty football-genius
// Pass --single-thread to disable worker_threads parallelism, or --workers N to cap concurrency.

import os from 'node:os';
import { Worker } from 'node:worker_threads';
import { pct, runSim, type SimRunConfig, type SimRunStats, type SimSeasonStats } from '../src/logic/sim.ts';

const MAX_SEEDS = 1000;

function parseSeeds(spec: string): number[] {
    if (spec.includes('-')) {
        const [a, b] = spec.split('-', 2).map(Number);
        if (Number.isInteger(a) && Number.isInteger(b) && a > 0 && b >= a) {
            const count = b - a + 1;
            if (count > MAX_SEEDS) {
                throw new Error(`Seed range exceeds maximum of ${MAX_SEEDS} seeds (got ${count}).`);
            }
            return Array.from({ length: count }, (_, i) => a + i);
        }
    }
    const parsed = spec
        .split(',')
        .map((n) => Number(n.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);
    if (parsed.length > MAX_SEEDS) {
        throw new Error(`Seed list exceeds maximum of ${MAX_SEEDS} seeds (got ${parsed.length}).`);
    }
    return parsed;
}

function parseArgs(argv: string[]) {
    let seasons = 20;
    let seeds = [1, 2, 3, 4, 5, 6];
    let mode = 'dynasty';
    let difficulty = 'academy-director';
    let tier = 2;
    let singleThread = false;
    let workers = 0;

    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        const next = argv[i + 1];
        if (arg === '--seasons' && next) {
            seasons = Math.max(1, Number(next) || 20);
            i += 1;
        } else if (arg === '--seeds' && next) {
            const parsed = parseSeeds(next);
            if (parsed.length > 0) seeds = parsed;
            i += 1;
        } else if (arg === '--mode' && next) {
            mode = next;
            i += 1;
        } else if (arg === '--difficulty' && next) {
            difficulty = next;
            i += 1;
        } else if (arg === '--tier' && next) {
            tier = Math.min(4, Math.max(1, Math.round(Number(next)) || 2));
            i += 1;
        } else if (arg === '--single-thread') {
            singleThread = true;
        } else if (arg === '--workers' && next) {
            workers = Math.max(1, Math.round(Number(next)) || 1);
            i += 1;
        }
    }

    return { seasons, seeds, mode, difficulty, tier, singleThread, workers };
}

const WORKER_URL = new URL('./sim-worker.ts', import.meta.url);
const EXT_HOOK_URL = new URL('./ext-hook.mjs', import.meta.url).href;

async function runParallel(configs: SimRunConfig[], maxWorkers: number): Promise<Array<{ seed: number; stats: SimRunStats }>> {
    const total = configs.length;
    const results = new Array<{ seed: number; stats: SimRunStats }>(total);
    // Main thread joins the SharedArrayBuffer work-stealing pool so seed 0 starts at t=0ms
    // with zero worker startup delay while background workers spin up and steal remaining seeds.
    const workerCount = Math.min(total - 1, maxWorkers - 1);
    const sab = new SharedArrayBuffer(4);
    const nextIdx = new Int32Array(sab);

    const workerPromises: Array<Promise<Array<{ idx: number; seed: number; stats: SimRunStats }>>> = [];
    for (let i = 0; i < workerCount; i++) {
        workerPromises.push(
            new Promise((resolve, reject) => {
                const worker = new Worker(WORKER_URL, {
                    workerData: { configs, sab },
                    execArgv: ['--import', EXT_HOOK_URL]
                });
                let settled = false;
                worker.once('message', (batch: Array<{ idx: number; seed: number; stats: SimRunStats }>) => {
                    settled = true;
                    resolve(batch);
                });
                worker.once('error', (err) => {
                    settled = true;
                    reject(err);
                });
                worker.once('exit', (code) => {
                    if (!settled) {
                        reject(new Error(`sim worker exited unexpectedly with code ${code}`));
                    }
                });
            })
        );
    }

    // Yield once so libuv dispatches worker OS thread creation before main thread blocks on runSim.
    if (workerCount > 0) {
        await new Promise<void>((resolve) => setImmediate(resolve));
    }

    while (true) {
        const idx = Atomics.add(nextIdx, 0, 1);
        if (idx >= total) break;
        const cfg = configs[idx];
        results[idx] = { seed: cfg.seed, stats: runSim(cfg) };
    }

    const batches = await Promise.all(workerPromises);
    for (let b = 0; b < batches.length; b++) {
        const batch = batches[b];
        for (let j = 0; j < batch.length; j++) {
            const item = batch[j];
            results[item.idx] = { seed: item.seed, stats: item.stats };
        }
    }

    return results;
}

async function main(): Promise<void> {
    const { seasons, seeds, mode, difficulty, tier, singleThread, workers } = parseArgs(process.argv.slice(2));
    const configs: SimRunConfig[] = seeds.map((seed) => ({
        seed,
        seasons,
        mode,
        difficulty,
        startTier: tier
    }));

    const started = performance.now();
    // Estimate physical cores on SMT/hyperthreaded hosts (>=6 logical CPUs) to avoid
    // HT contention and excess worker startup overhead in CPU-bound V8 simulations.
    const avail = os.availableParallelism ? os.availableParallelism() : os.cpus().length;
    const defaultWorkers = Math.max(1, avail >= 6 ? Math.ceil(avail / 2) : avail);
    const maxWorkers = workers > 0 ? workers : defaultWorkers;
    const useParallel = !singleThread && configs.length > 1 && maxWorkers > 1;
    const runs = useParallel
        ? await runParallel(configs, maxWorkers)
        : configs.map((cfg) => ({ seed: cfg.seed, stats: runSim(cfg) }));
    const secs = (performance.now() - started) / 1000;

    console.log(
        `## Simulation: ${mode}, ${difficulty}, tier ${tier}, ${runs.length} seeds x ${seasons} seasons (${secs.toFixed(2)}s${useParallel ? `, ${Math.min(configs.length, maxWorkers)} workers` : ', single-thread'})\n`
    );

    const errors = runs.filter((r) => r.stats.error !== null);
    const sacked = runs.filter((r) => r.stats.sacked).length;
    const all: SimSeasonStats[] = runs.flatMap((r) => r.stats.seasons);
    console.log(
        `- Seasons completed: ${all.length}; errors: ${errors.length}; sackings: ${sacked}`
    );
    for (const r of errors) {
        console.log(`  - seed ${r.seed} error: ${r.stats.error}`);
    }

    const clashes = all.reduce((s, x) => s + x.sameDayClashes, 0);
    const noXi = all.reduce((s, x) => s + x.noLegalXiDays, 0);
    const fixtures = all.reduce((s, x) => s + x.leagueFixtures, 0);
    const cup = all.reduce((s, x) => s + x.cupTies, 0);
    const overdue = all.reduce((s, x) => s + x.overdueDays, 0);
    const continental = all.reduce((s, x) => s + x.continentalPlayed, 0);
    const unplayed = all.reduce((s, x) => s + Math.max(0, x.leagueFixtures - x.leaguePlayed), 0);
    const admin = all.filter((x) => x.administration).length;

    console.log(
        `- League fixtures scheduled: ${fixtures}; unplayed at season end: ${unplayed}; cup ties played: ${cup}; continental games: ${continental}; match pairs without a rest day: ${clashes}; fixture-days overdue: ${overdue}`
    );
    console.log(
        `- Days with fewer than 11 available seniors: ${noXi}; seasons ending in administration: ${admin}\n`
    );

    const intake = runs.flatMap((r) => Array.from(r.stats.intake.values()));
    console.log(`### Academy intake (${intake.length} players)\n`);
    console.log('| Potential | 60+ | 70+ | 80+ | 90+ |');
    console.log('|---|---|---|---|---|');
    console.log(
        `| Share | ${pct(intake, (t) => t.intakePotential >= 60).toFixed(1)}% | ${pct(intake, (t) => t.intakePotential >= 70).toFixed(1)}% | ${pct(intake, (t) => t.intakePotential >= 80).toFixed(1)}% | ${pct(intake, (t) => t.intakePotential >= 90).toFixed(1)}% |\n`
    );

    console.log('### Squads and money per tier (season averages)\n');
    console.log(
        '| Tier | Seasons | Squad | Academy | AI squad min-max | Income/season | Senior wages/season | Wages % income | All costs/season | End balance | End debt | In debt |'
    );
    console.log('|---|---|---|---|---|---|---|---|---|---|---|---|');

    const byTier = new Map<number, SimSeasonStats[]>();
    for (const s of all) {
        const list = byTier.get(s.tier) || [];
        list.push(s);
        byTier.set(s.tier, list);
    }

    for (const tier of Array.from(byTier.keys()).sort((a, b) => a - b)) {
        const list = byTier.get(tier)!;
        const avg = (fn: (s: SimSeasonStats) => number) =>
            list.reduce((sum, x) => sum + fn(x), 0) / list.length;
        const income = avg((s) => s.income);
        const wages = avg((s) => s.squadWages);
        const wagesPct = income > 0 ? (wages * 100) / income : 0;
        const aiMin = Math.min(...list.map((s) => s.aiSquadMin));
        const aiMax = Math.max(...list.map((s) => s.aiSquadMax));
        console.log(
            `| ${tier} | ${list.length} | ${avg((s) => s.squad).toFixed(1)} | ${avg((s) => s.academy).toFixed(1)} | ${aiMin}-${aiMax} | ${(income / 1000).toFixed(0)}k | ${(wages / 1000).toFixed(0)}k | ${wagesPct.toFixed(0)}% | ${(avg((s) => s.allExpenses) / 1000).toFixed(0)}k | ${(avg((s) => s.balance) / 1000).toFixed(0)}k | ${(avg((s) => s.debt) / 1000).toFixed(0)}k | ${pct(list, (s) => s.debt > 0).toFixed(0)}% |`
        );
    }

    if (errors.length > 0) {
        process.exitCode = 1;
    }
}

main();
