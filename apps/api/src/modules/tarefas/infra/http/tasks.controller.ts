import { randomUUID } from 'node:crypto';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiErrors, CurrentSession } from '../../../../shared/http/decorators.js';
import type { AuthenticatedSession } from '../../../../shared/http/request.js';
import { idParam } from '../../../../shared/http/schemas.js';
import { ChangeTasks, type TaskInput } from '../../application/change-tasks.js';
import { ReadTasks } from '../../application/read-tasks.js';
import { ExportChecklist } from '../../application/export-checklist.js';
import {
  checkItemBody,
  createTaskBody,
  editTaskBody,
  planTaskBody,
  rangeQuery,
  scopeQuery,
  taskResponse,
  tasksResponse,
  trashResponse,
  type CheckItemBody,
  type CreateTaskBody,
  type EditTaskBody,
  type PlanTaskBody,
  type RangeQuery,
  type ScopeQuery,
  type TaskResponse,
  type TrashResponse,
} from './schemas.js';

const toInput = (body: CreateTaskBody): TaskInput => {
  const { title, notes, projectId, categoryId, date, period, time, dueDate, repeat } = body;
  const items = body.items.map((item) => ({ ...item, id: item.id ?? randomUUID() }));
  const content = { title, notes, items, projectId, categoryId };
  return { content, plan: { date, period, time }, dueDate, repeat };
};

@ApiTags('Tarefas')
@Controller('tasks')
export class TasksController {
  constructor(
    @Inject(ReadTasks) private readonly tasks: ReadTasks,
    @Inject(ChangeTasks) private readonly changes: ChangeTasks,
    @Inject(ExportChecklist) private readonly checklists: ExportChecklist,
  ) {}

  @Get()
  @ApiResponse({ status: 200, standardSchema: tasksResponse })
  @ApiErrors(400, 401)
  list(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Query({ schema: rangeQuery }) { from, to }: RangeQuery,
  ): Promise<TaskResponse[]> {
    return this.tasks.calendar(userId, from, to);
  }

  @Get('without-date')
  @ApiResponse({ status: 200, standardSchema: tasksResponse })
  @ApiErrors(401)
  withoutDate(@CurrentSession() { userId }: AuthenticatedSession): Promise<TaskResponse[]> {
    return this.tasks.withoutDate(userId);
  }

  @Get('trash')
  @ApiResponse({ status: 200, standardSchema: trashResponse })
  @ApiErrors(401)
  trash(@CurrentSession() { userId }: AuthenticatedSession): Promise<TrashResponse> {
    return this.tasks.trash(userId);
  }

  @Post()
  @ApiResponse({ status: 201, standardSchema: taskResponse })
  @ApiErrors(400, 401, 422)
  create(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Body({ schema: createTaskBody }) body: CreateTaskBody,
  ): Promise<TaskResponse> {
    return this.changes.create(userId, toInput(body));
  }

  @Put(':id')
  @ApiResponse({ status: 200, standardSchema: taskResponse })
  @ApiErrors(400, 401, 404, 409, 422)
  edit(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Param('id', { schema: idParam }) id: string,
    @Body({ schema: editTaskBody }) body: EditTaskBody,
  ): Promise<TaskResponse> {
    const { version, scope } = body;
    return this.changes.edit(userId, id, { ...toInput(body), version, scope });
  }

  @Patch(':id/plan')
  @ApiResponse({ status: 200, standardSchema: taskResponse })
  @ApiErrors(400, 401, 404, 409)
  replan(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Param('id', { schema: idParam }) id: string,
    @Body({ schema: planTaskBody }) { version, ...plan }: PlanTaskBody,
  ): Promise<TaskResponse> {
    return this.changes.replan(userId, id, plan, version);
  }

  @Patch(':id/items/:itemId')
  @ApiResponse({ status: 200, standardSchema: taskResponse })
  @ApiErrors(400, 401, 404)
  checkItem(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Param('id', { schema: idParam }) id: string,
    @Param('itemId', { schema: idParam }) itemId: string,
    @Body({ schema: checkItemBody }) { done }: CheckItemBody,
  ): Promise<TaskResponse> {
    return this.changes.checkItem(userId, id, itemId, done);
  }

  /** A lista em PDF. Uma tarefa sem lista não tem o que exportar. */
  @Get(':id/checklist')
  @ApiResponse({
    status: 200,
    content: { 'application/pdf': { schema: { type: 'string', format: 'binary' } } },
  })
  @ApiErrors(400, 401, 404)
  async checklist(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Param('id', { schema: idParam }) id: string,
  ): Promise<StreamableFile> {
    return new StreamableFile(await this.checklists.execute(userId, id), {
      type: 'application/pdf',
      disposition: 'attachment; filename="lista.pdf"',
    });
  }

  @Post(':id/complete')
  @HttpCode(200)
  @ApiResponse({ status: 200, standardSchema: taskResponse })
  @ApiErrors(400, 401, 404)
  complete(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Param('id', { schema: idParam }) id: string,
  ): Promise<TaskResponse> {
    return this.changes.complete(userId, id);
  }

  @Post(':id/reopen')
  @HttpCode(200)
  @ApiResponse({ status: 200, standardSchema: taskResponse })
  @ApiErrors(400, 401, 404)
  reopen(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Param('id', { schema: idParam }) id: string,
  ): Promise<TaskResponse> {
    return this.changes.reopen(userId, id);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiResponse({ status: 204 })
  @ApiErrors(400, 401, 404)
  remove(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Param('id', { schema: idParam }) id: string,
    @Query({ schema: scopeQuery }) { scope }: ScopeQuery,
  ): Promise<void> {
    return this.changes.remove(userId, id, scope);
  }

  @Post(':id/restore')
  @HttpCode(200)
  @ApiResponse({ status: 200, standardSchema: taskResponse })
  @ApiErrors(400, 401, 404)
  restore(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Param('id', { schema: idParam }) id: string,
  ): Promise<TaskResponse> {
    return this.changes.restore(userId, id);
  }
}
