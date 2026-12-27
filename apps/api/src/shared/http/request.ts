import type { Request } from 'express';

export interface AuthenticatedSession {
  sessionId: string;
  userId: string;
}

export interface AppRequest extends Request {
  requestId: string;
  auth?: AuthenticatedSession;
}
