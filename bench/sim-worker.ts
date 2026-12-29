import { parentPort } from 'node:worker_threads';
import { runSim, type SimRunConfig } from '../src/logic/sim.ts';

parentPort?.on('message', (msg: { idx: number; cfg: SimRunConfig }) => {
    const stats = runSim(msg.cfg);
    parentPort?.postMessage({ idx: msg.idx, seed: msg.cfg.seed, stats });
});
