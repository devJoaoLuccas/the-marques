import { Controller, Get, Inject } from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ApiErrors, CurrentSession } from '../../shared/http/decorators.js';
import type { AuthenticatedSession } from '../../shared/http/request.js';
import { taskResponse, TasksReader } from '../tarefas/tarefas.public.js';

const todayResponse = z
  .object({
    date: z.string(),
    /** Abertas de dias anteriores ou com o prazo até hoje, planejadas para outro dia. */
    pending: z.array(taskResponse),
    /** Abertas que vencem nos próximos dias, na ordem do prazo. */
    upcoming: z.array(taskResponse),
    tasks: z.array(taskResponse),
  })
  .meta({ id: 'Today' });

/** Junta a leitura dos outros módulos. Não tem regras nem tabelas próprias. */
@ApiTags('Hoje')
@Controller('today')
export class TodayController {
  constructor(@Inject(TasksReader) private readonly tasks: TasksReader) {}

  @Get()
  @ApiResponse({ status: 200, standardSchema: todayResponse })
  @ApiErrors(401)
  get(@CurrentSession() { userId }: AuthenticatedSession): Promise<z.output<typeof todayResponse>> {
    return this.tasks.today(userId);
  }
}
