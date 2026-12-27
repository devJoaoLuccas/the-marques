import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiErrors, CurrentSession } from '../../../../shared/http/decorators.js';
import type { AuthenticatedSession } from '../../../../shared/http/request.js';
import { idParam } from '../../../../shared/http/schemas.js';
import { Categories } from '../../application/categories.js';
import {
  categoriesResponse,
  categoryResponse,
  createCategoryBody,
  metricsQuery,
  metricsResponse,
  renameCategoryBody,
  type CategoriesResponse,
  type CategoryResponse,
  type CreateCategoryBody,
  type MetricsResponse,
  type RangeQuery,
  type RenameCategoryBody,
} from './schemas.js';

@ApiTags('Tarefas')
@Controller('task-categories')
export class CategoriesController {
  constructor(@Inject(Categories) private readonly categories: Categories) {}

  @Get()
  @ApiResponse({ status: 200, standardSchema: categoriesResponse })
  @ApiErrors(401)
  list(@CurrentSession() { userId }: AuthenticatedSession): Promise<CategoriesResponse> {
    return this.categories.list(userId);
  }

  @Get('metrics')
  @ApiResponse({ status: 200, standardSchema: metricsResponse })
  @ApiErrors(400, 401)
  metrics(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Query({ schema: metricsQuery }) { from, to }: RangeQuery,
  ): Promise<MetricsResponse> {
    return this.categories.metrics(userId, from, to);
  }

  @Post()
  @ApiResponse({ status: 201, standardSchema: categoryResponse })
  @ApiErrors(400, 401, 422)
  create(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Body({ schema: createCategoryBody }) body: CreateCategoryBody,
  ): Promise<CategoryResponse> {
    return this.categories.create(userId, body);
  }

  @Put(':id')
  @ApiResponse({ status: 200, standardSchema: categoryResponse })
  @ApiErrors(400, 401, 404)
  rename(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Param('id', { schema: idParam }) id: string,
    @Body({ schema: renameCategoryBody }) { name }: RenameCategoryBody,
  ): Promise<CategoryResponse> {
    return this.categories.rename(userId, id, name);
  }

  @Post(':id/deactivate')
  @HttpCode(200)
  @ApiResponse({ status: 200, standardSchema: categoryResponse })
  @ApiErrors(400, 401, 404)
  deactivate(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Param('id', { schema: idParam }) id: string,
  ): Promise<CategoryResponse> {
    return this.categories.setActive(userId, id, false);
  }

  @Post(':id/activate')
  @HttpCode(200)
  @ApiResponse({ status: 200, standardSchema: categoryResponse })
  @ApiErrors(400, 401, 404)
  activate(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Param('id', { schema: idParam }) id: string,
  ): Promise<CategoryResponse> {
    return this.categories.setActive(userId, id, true);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiResponse({ status: 204 })
  @ApiErrors(400, 401, 404, 409)
  remove(
    @CurrentSession() { userId }: AuthenticatedSession,
    @Param('id', { schema: idParam }) id: string,
  ): Promise<void> {
    return this.categories.remove(userId, id);
  }
}
