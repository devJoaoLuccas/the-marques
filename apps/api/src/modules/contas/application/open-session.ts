import { after } from '../../../shared/clock.js';
import { deviceName } from '../../../shared/http/device-name.js';
import { SESSION_LIFETIME } from '../domain/lifetimes.js';
import type { SessionStore, Visitor } from './ports.js';

export const openSession = (sessions: SessionStore, userId: string, visitor: Visitor, now: Date) =>
  sessions.create({
    userId,
    device: deviceName(visitor.userAgent),
    ip: visitor.ip,
    now,
    expiresAt: after(now, SESSION_LIFETIME),
  });
