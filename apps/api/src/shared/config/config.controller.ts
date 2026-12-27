import { Controller, Get, Inject } from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { Public } from '../http/decorators.js';
import { ENV } from '../tokens.js';
import type { Env } from './env.js';

const configResponse = z
  .object({ googleSignIn: z.boolean(), vapidPublicKey: z.string(), version: z.string() })
  .meta({ id: 'AppConfig' });

/** O que o app precisa saber antes de alguém entrar. Só dados públicos. */
@ApiTags('Sistema')
@Controller('config')
export class ConfigController {
  constructor(@Inject(ENV) private readonly env: Env) {}

  @Public()
  @Get()
  @ApiResponse({ status: 200, standardSchema: configResponse })
  get(): z.output<typeof configResponse> {
    return {
      googleSignIn: Boolean(this.env.GOOGLE_CLIENT_ID && this.env.GOOGLE_CLIENT_SECRET),
      vapidPublicKey: this.env.VAPID_PUBLIC_KEY,
      version: this.env.APP_VERSION,
    };
  }
}
