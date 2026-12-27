/** Um só formato por endereço, para a mesma pessoa não abrir duas contas (CTA-05). */
export const normalizeEmail = (email: string) => email.trim().normalize('NFC').toLowerCase();
