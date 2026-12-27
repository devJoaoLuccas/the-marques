const inPortuguese = (options: Intl.DateTimeFormatOptions, timeZone?: string) =>
  new Intl.DateTimeFormat('pt-BR', { ...options, ...(timeZone ? { timeZone } : {}) });

export const dayText = (date: Date, timeZone?: string) => {
  const text = inPortuguese({ weekday: 'long', day: 'numeric', month: 'long' }, timeZone).format(
    date,
  );
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export const timeText = (date: Date, timeZone?: string) =>
  inPortuguese({ hour: '2-digit', minute: '2-digit' }, timeZone).format(date);

export const dateTimeText = (date: Date, timeZone?: string) =>
  `${inPortuguese({ day: '2-digit', month: '2-digit' }, timeZone).format(date)} às ${timeText(date, timeZone)}`;

export const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
