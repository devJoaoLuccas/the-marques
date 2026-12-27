import { createTransport } from 'nodemailer';
import { mailAttachment, type MailImage } from './mail-images.js';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** As imagens que o HTML mostra. Vão anexadas: o app pode não estar na internet. */
  images?: MailImage[];
}

export interface Mailer {
  send(message: MailMessage, idempotencyKey: string): Promise<void>;
}

export class SmtpMailer implements Mailer {
  private readonly transport;

  constructor(
    url: string,
    private readonly from: string,
  ) {
    this.transport = createTransport({
      url,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
  }

  async send({ images = [], ...message }: MailMessage, idempotencyKey: string): Promise<void> {
    const domain = new URL(
      `http://${this.from.split('@').at(-1)?.replace('>', '') ?? 'localhost'}`,
    );
    await this.transport.sendMail({
      from: this.from,
      ...message,
      attachments: images.map(mailAttachment),
      // Se o envio repetir, o provedor reconhece a mesma mensagem.
      messageId: `<${idempotencyKey}@${domain.hostname}>`,
    });
  }
}
