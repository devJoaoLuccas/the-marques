import { Module, type DynamicModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { AvisosModule } from './modules/avisos/avisos.module.js';
import { ContasModule } from './modules/contas/contas.module.js';
import { SessionGuard } from './modules/contas/infra/http/session.guard.js';
import { HojeModule } from './modules/hoje/hoje.module.js';
import { TarefasModule } from './modules/tarefas/tarefas.module.js';
import { ConfigController } from './shared/config/config.controller.js';
import { ErrorFilter } from './shared/errors/error.filter.js';
import { createValidationPipe } from './shared/errors/validation.pipe.js';
import { OriginGuard } from './shared/http/origin.guard.js';
import { SharedModule, type SharedOptions } from './shared/shared.module.js';

@Module({})
export class AppModule {
  static register(options: SharedOptions): DynamicModule {
    return {
      module: AppModule,
      imports: [
        SharedModule.register(options),
        ContasModule,
        AvisosModule,
        TarefasModule,
        HojeModule,
      ],
      controllers: [ConfigController],
      providers: [
        { provide: APP_FILTER, useClass: ErrorFilter },
        { provide: APP_PIPE, useFactory: createValidationPipe },
        // A ordem importa: primeiro a origem do pedido, depois a sessão.
        { provide: APP_GUARD, useFactory: () => new OriginGuard(options.env.APP_URL) },
        { provide: APP_GUARD, useClass: SessionGuard },
      ],
    };
  }
}
