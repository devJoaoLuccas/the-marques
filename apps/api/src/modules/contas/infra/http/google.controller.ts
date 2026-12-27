import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Logger,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { z } from 'zod';
import type { Env } from '../../../../shared/config/env.js';
import { AppError } from '../../../../shared/errors/app-error.js';
import { ApiErrors, Public } from '../../../../shared/http/decorators.js';
import { ENV } from '../../../../shared/tokens.js';
import { GoogleSignIn, type GoogleOutcome } from '../../application/google-sign-in.js';
import { LinkGoogle } from '../../application/link-google.js';
import type { GoogleFlow, Visitor } from '../../application/ports.js';
import { GoogleFlowCookie, SessionCookie } from './cookies.js';
import { tokenPasswordBody, type TokenPasswordBody } from './schemas.js';
import { CurrentVisitor } from './visitor.js';

const flowSchema = z.object({ state: z.string(), nonce: z.string(), codeVerifier: z.string() });

const encodeFlow = (flow: GoogleFlow) => Buffer.from(JSON.stringify(flow)).toString('base64url');

function decodeFlow(value: string | undefined): GoogleFlow | null {
  if (!value) return null;
  try {
    return flowSchema.parse(JSON.parse(Buffer.from(value, 'base64url').toString()));
  } catch {
    return null;
  }
}

@ApiTags('Contas')
@Controller('auth/google')
export class GoogleController {
  private readonly logger = new Logger('Google');

  constructor(
    @Inject(GoogleSignIn) private readonly google: GoogleSignIn,
    @Inject(LinkGoogle) private readonly linkGoogle: LinkGoogle,
    @Inject(GoogleFlowCookie) private readonly flowCookie: GoogleFlowCookie,
    @Inject(SessionCookie) private readonly sessionCookie: SessionCookie,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Public()
  @Get('start')
  @ApiResponse({ status: 302 })
  async start(@Res() response: Response): Promise<void> {
    try {
      const { url, flow } = await this.google.start();
      this.flowCookie.write(response, encodeFlow(flow));
      response.redirect(url);
    } catch (error) {
      this.fail(response, error);
    }
  }

  /** É uma navegação da pessoa, não uma chamada do app: todo resultado leva a uma tela. */
  @Public()
  @Get('callback')
  @ApiResponse({ status: 302 })
  async callback(
    @Query('code') code: unknown,
    @Query('state') state: unknown,
    @Req() request: Request,
    @Res() response: Response,
    @CurrentVisitor() visitor: Visitor,
  ): Promise<void> {
    const flow = decodeFlow(this.flowCookie.read(request));
    this.flowCookie.clear(response);
    try {
      // Sem o mesmo `state`, a volta não pertence a uma ida deste navegador.
      if (!flow || state !== flow.state || typeof code !== 'string') {
        throw new AppError('google_rejected', 400, 'A entrada com Google foi cancelada ou venceu.');
      }
      this.redirect(response, await this.google.finish(code, flow, visitor));
    } catch (error) {
      this.fail(response, error);
    }
  }

  @Public()
  @Post('link')
  @HttpCode(204)
  @ApiResponse({ status: 204 })
  @ApiErrors(400, 401, 429)
  async link(
    @Body({ schema: tokenPasswordBody }) body: TokenPasswordBody,
    @CurrentVisitor() visitor: Visitor,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    this.sessionCookie.write(response, await this.linkGoogle.execute(body, visitor));
  }

  private redirect(response: Response, outcome: GoogleOutcome): void {
    const { APP_URL } = this.env;
    switch (outcome.kind) {
      case 'signed-in':
        this.sessionCookie.write(response, outcome.sessionToken);
        response.redirect(`${APP_URL}/`);
        return;
      case 'confirm-email':
        response.redirect(`${APP_URL}/confirmar-email#email=${encodeURIComponent(outcome.email)}`);
        return;
      case 'ask-password':
        response.redirect(`${APP_URL}/ligar-google#token=${outcome.linkToken}`);
        return;
    }
  }

  private fail(response: Response, error: unknown): void {
    if (!(error instanceof AppError)) {
      this.logger.error('Falha na entrada com Google', (error as Error).stack);
    }
    const limited = error instanceof AppError && error.code === 'too_many_attempts';
    response.redirect(`${this.env.APP_URL}/entrar?erro=${limited ? 'limite' : 'google'}`);
  }
}
