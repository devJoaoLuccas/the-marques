import { Body, Controller, HttpCode, Inject, Post, Res } from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ApiErrors, CurrentSession, Public } from '../../../../shared/http/decorators.js';
import { withMinimumDuration } from '../../../../shared/http/minimum-duration.js';
import type { AuthenticatedSession } from '../../../../shared/http/request.js';
import { ConfirmEmail } from '../../application/confirm-email.js';
import type { Visitor } from '../../application/ports.js';
import { RequestPasswordReset } from '../../application/request-password-reset.js';
import { ResendConfirmation } from '../../application/resend-confirmation.js';
import { ResetPassword } from '../../application/reset-password.js';
import { ManageSessions } from '../../application/sessions.js';
import { SignIn } from '../../application/sign-in.js';
import { SignUp } from '../../application/sign-up.js';
import { SessionCookie } from './cookies.js';
import {
  confirmEmailBody,
  emailBody,
  messageResponse,
  signInBody,
  signUpBody,
  tokenPasswordBody,
  type ConfirmEmailBody,
  type EmailBody,
  type MessageResponse,
  type SignInBody,
  type SignUpBody,
  type TokenPasswordBody,
} from './schemas.js';
import { CurrentVisitor } from './visitor.js';

const SAME_DURATION = 400;

@ApiTags('Contas')
@Controller('auth')
export class AuthController {
  constructor(
    @Inject(SignUp) private readonly signUpCase: SignUp,
    @Inject(ResendConfirmation) private readonly resendCase: ResendConfirmation,
    @Inject(ConfirmEmail) private readonly confirmCase: ConfirmEmail,
    @Inject(SignIn) private readonly signInCase: SignIn,
    @Inject(RequestPasswordReset) private readonly forgotCase: RequestPasswordReset,
    @Inject(ResetPassword) private readonly resetCase: ResetPassword,
    @Inject(ManageSessions) private readonly sessions: ManageSessions,
    @Inject(SessionCookie) private readonly cookie: SessionCookie,
  ) {}

  @Public()
  @Post('sign-up')
  @HttpCode(202)
  @ApiResponse({ status: 202, standardSchema: messageResponse })
  @ApiErrors(400, 422, 429)
  async signUp(
    @Body({ schema: signUpBody }) body: SignUpBody,
    @CurrentVisitor() visitor: Visitor,
  ): Promise<MessageResponse> {
    await withMinimumDuration(SAME_DURATION, this.signUpCase.execute(body, visitor));
    return { message: 'Enviamos um e-mail com o próximo passo. O link vale por 24 horas.' };
  }

  @Public()
  @Post('resend-confirmation')
  @HttpCode(202)
  @ApiResponse({ status: 202, standardSchema: messageResponse })
  @ApiErrors(400, 429)
  async resend(
    @Body({ schema: emailBody }) body: EmailBody,
    @CurrentVisitor() visitor: Visitor,
  ): Promise<MessageResponse> {
    await withMinimumDuration(SAME_DURATION, this.resendCase.execute(body, visitor));
    return { message: 'Se houver um cadastro esperando confirmação, enviamos um novo link.' };
  }

  @Public()
  @Post('confirm-email')
  @HttpCode(204)
  @ApiResponse({ status: 204 })
  @ApiErrors(400, 429)
  async confirm(
    @Body({ schema: confirmEmailBody }) body: ConfirmEmailBody,
    @CurrentVisitor() visitor: Visitor,
  ): Promise<void> {
    await this.confirmCase.execute(body, visitor);
  }

  @Public()
  @Post('sign-in')
  @HttpCode(204)
  @ApiResponse({ status: 204 })
  @ApiErrors(400, 401, 429)
  async signIn(
    @Body({ schema: signInBody }) body: SignInBody,
    @CurrentVisitor() visitor: Visitor,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    this.cookie.write(response, await this.signInCase.execute(body, visitor));
  }

  @Post('sign-out')
  @HttpCode(204)
  @ApiResponse({ status: 204 })
  @ApiErrors(401)
  async signOut(
    @CurrentSession() { userId, sessionId }: AuthenticatedSession,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.sessions.revoke(userId, sessionId);
    this.cookie.clear(response);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(202)
  @ApiResponse({ status: 202, standardSchema: messageResponse })
  @ApiErrors(400, 429)
  async forgot(
    @Body({ schema: emailBody }) body: EmailBody,
    @CurrentVisitor() visitor: Visitor,
  ): Promise<MessageResponse> {
    await withMinimumDuration(SAME_DURATION, this.forgotCase.execute(body, visitor));
    return {
      message: 'Se houver uma conta com este e-mail, enviamos um link que vale por 1 hora.',
    };
  }

  @Public()
  @Post('reset-password')
  @HttpCode(204)
  @ApiResponse({ status: 204 })
  @ApiErrors(400, 422, 429)
  async reset(
    @Body({ schema: tokenPasswordBody }) body: TokenPasswordBody,
    @CurrentVisitor() visitor: Visitor,
  ): Promise<void> {
    await this.resetCase.execute(body, visitor);
  }
}
