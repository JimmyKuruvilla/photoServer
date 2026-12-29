#!/usr/bin/env node
import { Knex } from 'knex';
import { COLS, TABLES, VIDEO } from '../../src/constants.ts';
import { getDb } from '../../src/db/initDb.ts';
import { getVideoCodec } from '../../src/libs/ffprobe.ts';
import { createLogger } from '../../src/libs/pinologger.ts';

const log = createLogger('[UPDATE_VIDEO_CODECS]')
const db = await getDb();

export const updateVideoCodec = async (db: Knex, id: number, filePath: string): Promise<boolean> => {
  const videoCodec = await getVideoCodec(filePath)

  if (videoCodec == null) {
    log.warn(`VIDEO_CODEC_NOT_FOUND ${filePath}`)
    return false
  }

  try {
    await db(TABLES.MEDIA)
      .where(COLS.MEDIA.ID, id)
      .update({ [COLS.MEDIA.VIDEO_CODEC]: videoCodec })
    log.info(`VIDEO_CODEC_UPDATED ${videoCodec} ${filePath}`)
    return true
  } catch (error) {
    log.error(`VIDEO_CODEC_UPDATE_FAILED ${filePath}: ${error}`)
    return false
  }
}

const run = async () => {
  const records = await db(TABLES.MEDIA)
    .select(COLS.MEDIA.ID, COLS.MEDIA.PATH)
    .where(COLS.MEDIA.MEDIA_TYPE, VIDEO)
    .whereNull(COLS.MEDIA.VIDEO_CODEC)
    .stream()

  let processed = 0
  let updated = 0
  for await (const record of records) {
    processed++
    if (await updateVideoCodec(db, record.id, record.path)) updated++
  }

  log.info(`VIDEO_CODEC_BACKFILL_COMPLETE processed=${processed} updated=${updated} failed=${processed - updated}`)
  await db.destroy()
}

await run()
