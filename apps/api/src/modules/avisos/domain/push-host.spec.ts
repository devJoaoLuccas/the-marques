import { expect, it } from 'vitest';
import { isAllowedPushEndpoint } from './push-host.js';

const hosts = ['fcm.googleapis.com', '.push.apple.com'];

it.each([
  ['https://fcm.googleapis.com/fcm/send/x', true],
  ['https://web.push.apple.com/x', true],
  ['https://evilpush.apple.com/x', false],
  ['https://fcm.googleapis.com:8443/x', false],
  ['https://a@fcm.googleapis.com/x', false],
  ['http://fcm.googleapis.com/x', false],
  ['https://x.fcm.googleapis.com/x', false],
  ['não é endereço', false],
])('%s: %s', (endpoint, allowed) => {
  expect(isAllowedPushEndpoint(endpoint, hosts)).toBe(allowed);
});
