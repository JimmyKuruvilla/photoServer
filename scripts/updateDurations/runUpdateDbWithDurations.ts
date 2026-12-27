#!/usr/bin/env node
import { Knex } from 'knex';
import { COLS, TABLES, VIDEO } from '../../src/constants.ts';
import { getDb } from '../../src/db/initDb.ts';
import { getVideoDurationMs } from '../../src/libs/ffprobe.ts';
import { createLogger } from '../../src/libs/pinologger.ts';

const log = createLogger('[UPDATE_DURATIONS]')
const db = await getDb();

export const updateDuration = async (db: Knex, id: number, filePath: string): Promise<boolean> => {
  const durationMs = await getVideoDurationMs(filePath)

  if (durationMs == null) {
    log.warn(`DURATION_NOT_FOUND ${filePath}`)
    return false
  }

  try {
    await db(TABLES.MEDIA)
      .where(COLS.MEDIA.ID, id)
      .update({ [COLS.MEDIA.DURATION_MS]: durationMs })
    log.info(`DURATION_UPDATED ${durationMs}ms ${filePath}`)
    return true
  } catch (error) {
    log.error(`DURATION_UPDATE_FAILED ${filePath}: ${error}`)
    return false
  }
}

const run = async () => {
  const records = await db(TABLES.MEDIA)
    .select(COLS.MEDIA.ID, COLS.MEDIA.PATH)
    .where(COLS.MEDIA.MEDIA_TYPE, VIDEO)
    .whereNull(COLS.MEDIA.DURATION_MS)
    .stream()

  let processed = 0
  let updated = 0
  for await (const record of records) {
    processed++
    if (await updateDuration(db, record.id, record.path)) updated++
  }

  log.info(`DURATION_BACKFILL_COMPLETE processed=${processed} updated=${updated} failed=${processed - updated}`)
  await db.destroy()
}

await run()
