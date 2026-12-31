import { parentPort, workerData } from 'node:worker_threads';
import { runSim, type SimRunConfig, type SimRunStats } from '../src/logic/sim.ts';

interface WorkerPayload {
    configs: SimRunConfig[];
    sab: SharedArrayBuffer;
}

const { configs, sab } = workerData as WorkerPayload;
const nextIdx = new Int32Array(sab);
const total = configs.length;
const batch: Array<{ idx: number; seed: number; stats: SimRunStats }> = [];

while (true) {
    const idx = Atomics.add(nextIdx, 0, 1);
    if (idx >= total) break;
    const cfg = configs[idx];
    batch.push({ idx, seed: cfg.seed, stats: runSim(cfg) });
}

parentPort?.postMessage(batch);
