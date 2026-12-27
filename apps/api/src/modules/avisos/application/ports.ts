export interface NoticeContent {
  title: string;
  body: string;
}

export interface Notice extends NoticeContent {
  id: string;
  createdAt: Date;
  readAt: Date | null;
}

export interface PushAddress {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export interface Device {
  id: string;
  sessionId: string;
  device: string;
  createdAt: Date;
}

export interface Reminder extends NoticeContent {
  userId: string;
  dueAt: Date;
}

export interface NoticeStore {
  create(userId: string, content: NoticeContent, now: Date): Promise<string>;
  list(userId: string, limit: number): Promise<Notice[]>;
  find(userId: string, id: string): Promise<Notice | null>;
  countUnread(userId: string): Promise<number>;
  markRead(userId: string, id: string, now: Date): Promise<boolean>;
  markAllRead(userId: string, now: Date): Promise<void>;
  deleteBefore(date: Date): Promise<number>;
}

export interface DeviceStore {
  /** O mesmo navegador só tem um registro. Se outra conta entrar nele, o registro muda de dona. */
  register(input: {
    userId: string;
    sessionId: string;
    device: string;
    address: PushAddress;
    now: Date;
  }): Promise<string>;
  list(userId: string): Promise<Device[]>;
  remove(userId: string, id: string): Promise<boolean>;
  address(userId: string, id: string): Promise<PushAddress | null>;
}

export interface ReminderStore {
  /** A chave única impede que o mesmo lembrete seja criado duas vezes. */
  create(userId: string, uniqueKey: string, content: Omit<Reminder, 'userId'>): Promise<string>;
  dueIds(now: Date, limit: number): Promise<string[]>;
  /** Marca como enviado e devolve o conteúdo, ou nada se outro worker já pegou. */
  claim(id: string, now: Date): Promise<Reminder | null>;
  deleteSentBefore(date: Date): Promise<number>;
}

export interface PushOutbox {
  add(
    userId: string,
    items: { notificationId: string; subscriptionId: string }[],
    now: Date,
  ): Promise<void>;
}

export interface AvisosStores {
  notices: NoticeStore;
  devices: DeviceStore;
  reminders: ReminderStore;
  push: PushOutbox;
}

export interface AvisosUnitOfWork {
  readonly stores: Omit<AvisosStores, 'push'>;
  transaction<T>(work: (stores: AvisosStores) => Promise<T>): Promise<T>;
}

export interface PushSender {
  /** `gone`: o navegador cancelou o registro e o endereço não serve mais. */
  send(address: PushAddress, payload: string): Promise<'sent' | 'gone'>;
}

/** Acorda o worker. Se falhar, ele encontra o lembrete na próxima procura. */
export interface ReminderSignal {
  due(id: string): Promise<void>;
}
