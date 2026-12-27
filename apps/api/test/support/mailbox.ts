import { services } from './services.js';

interface Listed {
  ID: string;
  Subject: string;
}
export interface ReceivedMail {
  subject: string;
  text: string;
  html: string;
  /** O `cid` de cada imagem que veio no e-mail. */
  images: string[];
  token: string | undefined;
}

/** Lê os e-mails que chegaram de verdade ao Mailpit. Do mais novo para o mais antigo. */
export async function mailsTo(address: string): Promise<ReceivedMail[]> {
  const query = encodeURIComponent(`to:"${address}"`);
  const list = (await (await fetch(`${services.mailpit}/api/v1/search?query=${query}`)).json()) as {
    messages: Listed[];
  };
  return Promise.all(
    list.messages.map(async ({ ID, Subject }) => {
      const mail = (await (await fetch(`${services.mailpit}/api/v1/message/${ID}`)).json()) as {
        Text: string;
        HTML: string;
        Inline: { ContentID: string }[];
      };
      return {
        subject: Subject,
        text: mail.Text,
        html: mail.HTML,
        images: mail.Inline.map(({ ContentID }) => ContentID),
        token: /#token=([\w-]+)/.exec(mail.Text)?.[1],
      };
    }),
  );
}
