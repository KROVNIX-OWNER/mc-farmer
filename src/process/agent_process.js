import { spawn } from 'child_process';
import { createWriteStream, mkdirSync, statSync, renameSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { logoutAgent } from '../mindcraft/mindserver.js';

const init_agent_path = fileURLToPath(new URL('./init_agent.js', import.meta.url));
const MAX_LOG_BYTES = 2 * 1024 * 1024; // Rotate output.log at 2 MB so 1 GB VPS disk stays safe

export class AgentProcess {
    constructor(name, port) {
        this.name = name;
        this.port = port;
        this.consecutiveQuickExits = 0;
        this.manualStop = false;
    }

    /** What a restart prompts the agent with: what was set for the next one (restart_message), once, or that it was restarted. */
    takeRestartMessage() {
        const message = this.restart_message || 'Agent process restarted.';
        this.restart_message = null;
        return message;
    }

    start(load_memory=false, init_message=null, note=null) {
        this.manualStop = false;
        this.running = true;

        let args = ['--max-old-space-size=128', init_agent_path, this.name];
        args.push('-n', this.name);
        if (load_memory)
            args.push('-l', load_memory);
        if (init_message)
            args.push('-m', init_message);
        if (note)
            args.push('-q', note);
        args.push('-p', this.port);

        // Rotate oversized output.log before opening append stream
        const logFile = `./bots/${this.name}/output.log`;
        let output = null;
        try {
            mkdirSync(`./bots/${this.name}`, { recursive: true });
            if (existsSync(logFile) && statSync(logFile).size > MAX_LOG_BYTES) {
                renameSync(logFile, `${logFile}.1`);
            }
            output = createWriteStream(logFile, { flags: 'a' });
            output.on('error', () => { output = null; });
            output.write(`\n---- ${new Date().toISOString()} started ----\n`);
        } catch { output = null; }

        let recentOutput = '';
        const startedAt = Date.now();
        const agentProcess = spawn(process.execPath, args, { stdio: ['inherit', 'pipe', 'pipe'] });
        agentProcess.stdout.on('data', (data) => {
            const s = data.toString();
            recentOutput = (recentOutput + s).slice(-1200);
            process.stdout.write(data);
            output?.write(data);
        });
        agentProcess.stderr.on('data', (data) => {
            const s = data.toString();
            recentOutput = (recentOutput + s).slice(-1200);
            process.stderr.write(data);
            output?.write(data);
        });

        agentProcess.on('exit', (code, signal) => {
            console.log(`Agent process exited with code ${code} and signal ${signal}`);
            output?.end(`---- ${new Date().toISOString()} exited with code ${code} and signal ${signal} ----\n`);
            this.running = false;
            logoutAgent(this.name);

            if (!this.manualStop && signal !== 'SIGINT') {
                const uptimeMs = Date.now() - startedAt;
                if (uptimeMs >= 30000) {
                    this.consecutiveQuickExits = 0;
                } else {
                    this.consecutiveQuickExits++;
                }
                const low = recentOutput.toLowerCase();
                const isOfflineOrThrottle = /econnrefused|etimedout|offline|maintenance|throttl|not started|reset/.test(low);
                // Fast adaptive backoff: 10s -> 15s -> 25s max so farmer joins as soon as Aternos turns ON
                const backoffSchedule = [10000, 15000, 25000];
                const delayMs = (this.consecutiveQuickExits > 0 || isOfflineOrThrottle)
                    ? backoffSchedule[Math.min(backoffSchedule.length - 1, Math.max(0, this.consecutiveQuickExits - 1))]
                    : 10000;
                console.warn(`Agent ${this.name} reconnecting in ${Math.round(delayMs / 1000)}s (quickExits=${this.consecutiveQuickExits}, offlineSignal=${isOfflineOrThrottle})...`);
                setTimeout(() => {
                    if (!this.running && !this.manualStop) {
                        this.start(true, this.takeRestartMessage());
                    }
                }, delayMs);
            }
        });
    
        agentProcess.on('error', (err) => {
            console.error('Agent process error:', err);
        });

        this.process = agentProcess;
    }

    stop() {
        this.manualStop = true;
        if (!this.running) return;
        this.process.kill('SIGINT');
    }

    /** Stops the process and waits until it is gone, for at most this long. */
    async stopAndWait(ms = 5000) {
        if (!this.running) return;
        await new Promise(resolve => {
            const timer = setTimeout(resolve, ms);
            this.process.once('exit', () => { clearTimeout(timer); resolve(); });
            this.stop();
        });
    }

    forceRestart() {
        if (this.running && this.process && !this.process.killed) {
            console.log(`Agent process for ${this.name} is still running. Attempting to force restart.`);
            
            const restartTimeout = setTimeout(() => {
                console.warn(`Agent ${this.name} did not stop in time. It might be stuck.`);
            }, 5000); // 5 seconds to exit

            this.process.once('exit', () => {
                 clearTimeout(restartTimeout);
                 console.log(`Stopped hanging agent ${this.name}. Now restarting.`);
                 this.start(true, this.takeRestartMessage());
            });
            this.stop(); // sends SIGINT
        } else {
             this.start(true, this.takeRestartMessage());
        }
    }
}