import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Put } from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiErrors, CurrentSession } from '../../../../shared/http/decorators.js';
import type { AuthenticatedSession } from '../../../../shared/http/request.js';
import { idParam } from '../../../../shared/http/schemas.js';
import { Projects } from '../../application/projects.js';
import {
  projectBody,
  projectDetailResponse,
  projectResponse,
  projectsResponse,
  type ProjectBody,
  type ProjectDetailResponse,
  type ProjectResponse,
} from './schemas.js';

@ApiTags('Tarefas')
@Controller('projects')
export class ProjectsController {
  constructor(@Inject(Projects) private readonly projects: Projects) {}

  @Get()
  @ApiResponse({ status: 200, standardSchema: projectsResponse })
  @ApiErrors(401)
  list(@CurrentSession() { userId }: AuthenticatedSession): Promise<ProjectResponse[]> {
    return this.projects.list(userId);
  }

  @Post()
  @ApiResponse({ status: 201, standardSchema: projectResponse })
  @ApiErrors(400, 401)
  create(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Body({ schema: projectBody }) { name }: ProjectBody,
  ): Promise<ProjectResponse> {
    return this.projects.create(userId, name);
  }

  @Get(':id')
  @ApiResponse({ status: 200, standardSchema: projectDetailResponse })
  @ApiErrors(400, 401, 404)
  get(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Param('id', { schema: idParam }) id: string,
  ): Promise<ProjectDetailResponse> {
    return this.projects.get(userId, id);
  }

  @Put(':id')
  @ApiResponse({ status: 200, standardSchema: projectResponse })
  @ApiErrors(400, 401, 404)
  rename(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Param('id', { schema: idParam }) id: string,
    @Body({ schema: projectBody }) { name }: ProjectBody,
  ): Promise<ProjectResponse> {
    return this.projects.rename(userId, id, name);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiResponse({ status: 204 })
  @ApiErrors(400, 401, 404)
  remove(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Param('id', { schema: idParam }) id: string,
  ): Promise<void> {
    return this.projects.remove(userId, id);
  }
}
