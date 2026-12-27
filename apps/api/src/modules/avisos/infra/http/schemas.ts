import { z } from 'zod';
import { dateTime } from '../../../../shared/http/schemas.js';

export const registerDeviceBody = z
  .object({
    endpoint: z.url().max(2_000),
    keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
  })
  .meta({ id: 'RegisterDeviceBody' });
export const registeredDevice = z.object({ id: z.string() }).meta({ id: 'RegisteredDevice' });
export const devicesResponse = z
  .array(
    z
      .object({ id: z.string(), device: z.string(), createdAt: dateTime, current: z.boolean() })
      .meta({ id: 'NoticeDevice' }),
  )
  .meta({ id: 'NoticeDevices' });
export const noticesResponse = z
  .object({
    unread: z.number().int(),
    items: z.array(
      z
        .object({
          id: z.string(),
          title: z.string(),
          body: z.string(),
          createdAt: dateTime,
          readAt: dateTime.nullable(),
        })
        .meta({ id: 'Notice' }),
    ),
  })
  .meta({ id: 'Notices' });

export type RegisterDeviceBody = z.output<typeof registerDeviceBody>;
export type RegisteredDevice = z.output<typeof registeredDevice>;
export type DevicesResponse = z.output<typeof devicesResponse>;
export type NoticesResponse = z.output<typeof noticesResponse>;
