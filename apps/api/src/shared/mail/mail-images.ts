import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** As imagens que um e-mail pode levar, em `assets/email`. */
export const MAIL_IMAGES = {
  topo: 'topo.jpg',
  pe: 'pe.jpg',
  hoje: 'hoje.png',
  vencer: 'vencer.png',
  atrasadas: 'atrasadas.png',
} as const;
export type MailImage = keyof typeof MAIL_IMAGES;

const asset = (name: string) =>
  fileURLToPath(new URL(`../../../assets/email/${name}`, import.meta.url));

/** O endereço da imagem dentro do HTML do e-mail que a leva anexada. */
export const mailImageUrl = (image: MailImage): string => `cid:${image}@the-marques`;

/** A pasta `fotos` fica fora do Git. Sem a imagem dela, vai a desenhada para o app. */
export function mailAttachment(image: MailImage) {
  const file = MAIL_IMAGES[image];
  const chosen = asset(`fotos/${file}`);
  return {
    filename: file,
    path: existsSync(chosen) ? chosen : asset(file),
    cid: `${image}@the-marques`,
    contentDisposition: 'inline' as const,
  };
}
