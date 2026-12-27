/** Entrega um arquivo para a pessoa guardar ou abrir. */
export function download(file: Blob, name: string): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // O navegador ainda lê o arquivo depois do clique.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Um nome que qualquer sistema aceita como arquivo. */
export const fileName = (title: string, extension: string) =>
  `${
    title
      .replace(/[\\/:*?"<>|\s]+/g, ' ')
      .trim()
      .slice(0, 80) || 'arquivo'
  }.${extension}`;
