import { Module } from '@nestjs/common';
import { TarefasModule } from '../tarefas/tarefas.module.js';
import { TodayController } from './today.controller.js';

@Module({ imports: [TarefasModule], controllers: [TodayController] })
export class HojeModule {}
