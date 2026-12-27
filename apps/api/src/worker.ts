import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { createLogger } from './create-app.js';
import { loadEnv } from './shared/config/env.js';
import { WorkRunner } from './worker/work-runner.js';
import { WorkerModule } from './worker/worker.module.js';

const env = loadEnv();
const app = await NestFactory.create(WorkerModule.register({ env }), { logger: createLogger(env) });
app.enableShutdownHooks();
// Só responde /health, para o Docker saber se o worker está vivo.
await app.listen(env.WORKER_PORT);
app.get(WorkRunner).start();
