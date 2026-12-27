import { ImapFlow } from 'imapflow';
import { ParsedMail, simpleParser } from 'mailparser';
import EventEmitter from 'node:events';
import fs from 'node:fs/promises';
import { createLogger } from '../libs/pinologger.ts';
const log = createLogger('[INBOX]')

const InboxEmitter = new EventEmitter();
export const MAIL_STATE_FILE_PATH = process.env.MAIL_STATE_FILE_PATH ?? './mail.state.json'
export const MAIL_EVENTS = {
  NEW_MAIL: 'NEW_MAIL'
}
export type NewMail = ParsedMail & {
  uid: string
}

const client: ImapFlow = new ImapFlow({
  host: 'imap.gmail.com',
  port: 993,
  secure: true,
  auth: {
    user: process.env.EMAILBOT_USERNAME!,
    pass: process.env.EMAILBOT_PASSWORD!
  },
  logger: false
});

/*
TODO
  1. recover from disconnection
*/
export const initMailClient = async () => {
  await client.connect();
  log.info('MailClient connected successfully');

  // may need reconnection logic if this disconnects often
  client.on('close', async () => {
    log.info('Connection closed');
  });

  client.on('error', (err) => {
    console.error('Connection error:', err);
  });

  // Mailbox events only when mailbox is selected
  client.on('exists', async (data) => {
    await fetchAndEmit()
  });

  client.on('expunge', (data) => {
    log.info(`Message ${data.seq} was deleted`);
  });

  client.on('flags', (data) => {
    log.info(`Flags changed for message ${data.seq}`);
  });

  client.on('mailboxOpen', (mailbox) => {
    log.info(`Opened ${mailbox.path}`);
  });

  client.on('mailboxClose', (mailbox) => {
    log.info(`Closed ${mailbox.path}`);
  });

  // Get a mailbox selected so that exists events will fire
  let lock = await client.getMailboxLock('INBOX');
  try {
    if (client.mailbox) {
      log.info(`${client.mailbox.path}: ${client.mailbox.exists}`);
    }
  } finally {
    lock.release();
  }

  return { emitter: InboxEmitter, events: MAIL_EVENTS }
}

export const fetchAndEmit = async () => {
  const mailData = await getMailData()
  const lastSeenUid = BigInt(mailData.lastSeenUid ?? '0')
  const messages = await fetchAll(lastSeenUid)

  let maxUid = lastSeenUid;

  for (const message of messages) {
    if (!message.uid) continue;
    const uid = BigInt(message.uid);
    if (uid <= lastSeenUid) continue;
    if (uid > maxUid) maxUid = uid;

    const mail = await simpleParser(message.source!);
    InboxEmitter.emit(MAIL_EVENTS.NEW_MAIL, { uid: message.uid?.toString(), ...mail })
  }

  if (maxUid > lastSeenUid) {
    await writeMailData({
      lastSeenUid: maxUid.toString(),
      lastSeenDate: new Date().toString(),
      from: mailData.from ?? '',
      subject: mailData.subject ?? ''
    });
  }
}

/*
* Sync nonstreaming fetch of whole inbox
* 1:* means from 1 to latest
* mailstate.json contains a BigInt of the last uid processed
* modseq tracks any change, including read/unread and flag updates. 
*/
export const fetchAll = async (lastSeenUid: bigint) => {
  let lock = await client.getMailboxLock('INBOX');
  try {
    const uidRange = `${lastSeenUid}:*`;
    const uids = (await client.search({ uid: uidRange }, { uid: true })) || [];
    const filteredUids = uids.filter(uid => BigInt(uid) > lastSeenUid);
    if (!filteredUids.length) {
      return [];
    }
    const messages = [];
    for await (const message of client.fetch(filteredUids, { envelope: true, source: true, uid: true }, { uid: true })) {
      messages.push(message);
    }
    return messages;
  } finally {
    lock.release();
  }
}

export const fetchAllParsed = async (lastSeenUid: bigint) => {
  const messages = await fetchAll(lastSeenUid)
  const mails = []
  for (const message of messages) {
    const mail = await simpleParser(message.source!);
    mails.push(mail)
  }
  return mails;
}

export const getMailData = async (): Promise<Partial<WriteMailDataParams>> => {
  try {
    return JSON.parse(await fs.readFile(MAIL_STATE_FILE_PATH, 'utf8'))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    await fs.writeFile(MAIL_STATE_FILE_PATH, '{}')
    return {}
  }
}

type WriteMailDataParams = {
  lastSeenUid: string;
  lastSeenDate: string;
  from: string;
  subject: string;
}
export const writeMailData = async (data: WriteMailDataParams) => {
  await fs.writeFile(MAIL_STATE_FILE_PATH, JSON.stringify(data))
}

export const isFrom = (mail: NewMail | ParsedMail, addressesToCheck: string[]) => {
  const mailAddresses = mail?.from?.value.map(v => v.address) ?? []
  return addressesToCheck.some(address => mailAddresses.includes(address))
}
