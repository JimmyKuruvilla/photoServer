#!/usr/bin/env node
import { Knex } from 'knex';
import { COLS, TABLES, VIDEO } from '../../src/constants.ts';
import { getDb } from '../../src/db/initDb.ts';
import { createLogger } from '../../src/libs/pinologger.ts';
import { genB64VideoThumbnail } from '../../src/libs/thumbnail.ts';

const log = createLogger('[UPDATE_VIDEO_THUMBNAILS]')
const db = await getDb();

export const updateVideoThumbnail = async (
  db: Knex,
  id: number,
  filePath: string,
  durationMs: number | null
): Promise<boolean> => {
  const thumbnail = await genB64VideoThumbnail(filePath, durationMs)

  if (thumbnail == null) {
    log.warn(`VIDEO_THUMBNAIL_NOT_CREATED ${filePath}`)
    return false
  }

  try {
    await db(TABLES.MEDIA)
      .where(COLS.MEDIA.ID, id)
      .update({ [COLS.MEDIA.THUMBNAIL]: thumbnail })
    log.info(`VIDEO_THUMBNAIL_UPDATED bytes=${Buffer.byteLength(thumbnail)} ${filePath}`)
    return true
  } catch (error) {
    log.error(`VIDEO_THUMBNAIL_UPDATE_FAILED ${filePath}: ${error}`)
    return false
  }
}

const run = async () => {
  const records = await db(TABLES.MEDIA)
    .select(COLS.MEDIA.ID, COLS.MEDIA.PATH, COLS.MEDIA.DURATION_MS)
    .where(COLS.MEDIA.MEDIA_TYPE, VIDEO)
    .whereNull(COLS.MEDIA.THUMBNAIL)
    .stream()

  let processed = 0
  let updated = 0
  for await (const record of records) {
    processed++
    if (await updateVideoThumbnail(db, record.id, record.path, record.duration_ms)) updated++
  }

  log.info(`VIDEO_THUMBNAIL_BACKFILL_COMPLETE processed=${processed} updated=${updated} failed=${processed - updated}`)
  await db.destroy()
}

await run()
