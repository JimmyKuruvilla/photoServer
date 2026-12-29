
import { Knex } from 'knex';
import { COLS, TableName, TABLES, TAGS } from './constants.js';
import { isImage, isVideo } from './guards.js';
import { createLogger } from './libs/log.ts';
import { encacheListings, PrefetchedRandoms } from './services/media.ts';
import { isIgnorePath } from './utils.ts';
import { StructuredImageDescriptionResponseJson } from './libs/models/prompts.ts';
import { METADATA_BY_NAME } from './services/metadata.ts';
const log = createLogger('DB')
export type MediaType = 'image' | 'video' | null

export interface DbMedia {
  id: number;
  path: string;
  created_at: Date | null;
  updated_at: Date | null;
  captured_at: Date | null;
  duration_ms: number | null;
  video_codec: string | null;
  hash: string | null;
  media_type: MediaType;

  // these fields don't exist on videos
  face_count: number | null;
  metadata: StructuredImageDescriptionResponseJson | null;
  thumbnail: string | null;
  orientation: number | null;
  model: string | null;
}

export type DbMediaWrite = Partial<Omit<DbMedia, 'id' | 'created_at' | 'updated_at'>>;

export interface DbTag {
  id: number;
  value: string;
  media_id: number;
  created_at: Date,
}

export interface DbMediaWithTags extends DbMedia {
  tags: DbTag[]
}

let lastId: number;
let firstId: number;

export const setIdRange = async (db: Knex): Promise<void> => {
  const lastIdResult = await getLastId(db);
  const firstIdResult = await getFirstId(db);

  lastId = lastIdResult.id;
  firstId = firstIdResult.id;

  log(`first ${firstId}, last ${lastId}`);
};

export function getRandomInt(min: number, max: number): number {
  min = Math.ceil(min);
  max = Math.floor(max);
  return Math.floor(Math.random() * (max - min) + min); // The maximum is exclusive and the minimum is inclusive
}

// dumb but fast
export async function getRandomFromDbV1(db: Knex, type: 'image' | 'video' = 'image'): Promise<DbMediaWithTags> {
  const filterFn = type === 'image' ? isImage : isVideo;
  let isMatch = false;
  let dbItem: DbMediaWithTags | undefined;

  while (!isMatch) {
    const result = await getItemById(db, getRandomInt(firstId, lastId));
    dbItem = result;

    if (dbItem) {
      if (!isIgnorePath(dbItem.path) && filterFn(dbItem.path)) {
        isMatch = true;
      }
    }
  }

  return dbItem!;
}

export async function getRandomListFromDb(db: Knex, type: 'image' | 'video' = 'image', limit: number = 1): Promise<DbMediaWithTags[]> {
  const result = await MediaWithTagsQuery(db)
    .where('media.media_type', type)
    .groupBy('media.id')
    .orderByRaw('RANDOM()')
    .limit(limit)

  return result as DbMediaWithTags[];
}

// TODO check the cache length on each request and prefetch more in the background when it gets low
export async function getRandomFromDbWithCaching(db: Knex, type: 'image' | 'video' = 'image', limit: number = 1): Promise<DbMediaWithTags> {
  let list: DbMediaWithTags[]
  if (PrefetchedRandoms[type].length === 0) {
    log(`Prefetching randoms:${type}: ${limit}`)
    list = await getRandomListFromDb(db, type, limit)
    PrefetchedRandoms[type].push(...list)
    await encacheListings(PrefetchedRandoms[type].map(dbMedia => dbMedia.path))
  }
  log(`PrefetchedRandoms:${type} length ${PrefetchedRandoms[type].length}`)
  return PrefetchedRandoms[type].pop() as DbMediaWithTags;
}

export async function getById(db: Knex, tableName: TableName, id: number): Promise<DbMedia[]> {
  const result = await db(tableName).select('*').where({ id: parseInt(id.toString(), 10) });
  return result;
}

export async function getFirstId(db: Knex): Promise<{ id: number }> {
  const result = await db<DbMedia, DbMedia>(TABLES.MEDIA).select('id').from(TABLES.MEDIA).orderBy('id', 'asc').limit(1)
  return result[0];
}

export async function getLastId(db: Knex): Promise<{ id: number }> {
  const result = await db<DbMedia, DbMedia>(TABLES.MEDIA).select('id').from(TABLES.MEDIA).orderBy('id', 'desc').limit(1)
  return result[0];
}

export const MediaWithTagsQuery = (db: Knex) => db<DbMedia, DbMediaWithTags>(TABLES.MEDIA)
  .select([
    `${TABLES.MEDIA}.${COLS.MEDIA.ID}`,
    COLS.MEDIA.PATH,
    COLS.MEDIA.THUMBNAIL,
    COLS.MEDIA.FACE_COUNT,
    `${TABLES.MEDIA}.${COLS.MEDIA.CREATED_AT}`,
    COLS.MEDIA.UPDATED_AT,
    COLS.MEDIA.DURATION_MS,
    COLS.MEDIA.VIDEO_CODEC,
    COLS.MEDIA.MEDIA_TYPE,
    COLS.MEDIA.HASH,
    COLS.MEDIA.ORIENTATION,
    COLS.MEDIA.MODEL,
    COLS.MEDIA.METADATA,
    db.raw<DbTag>(`json_agg(json_build_object('id', media_tags.id, 'value', media_tags.value)) as tags`)
  ])
  .from(TABLES.MEDIA)
  .leftJoin(TABLES.MEDIA_TAGS, 'media.id', 'media_tags.media_id')

export async function getItemById(db: Knex, id: number): Promise<DbMediaWithTags | undefined> {
  const result = await MediaWithTagsQuery(db)
    .where('media.id', id)
    .groupBy('media.id')

  return result[0];
}

export async function getItemByPath(db: Knex, fullFilePath: string): Promise<DbMediaWithTags | undefined> {
  const path = fullFilePath.replace(/'/g, "''");

  const result = await MediaWithTagsQuery(db)
    .where('media.path', path)
    .groupBy('media.id')

  return result[0];
}

export type DbListingData = Pick<DbMedia, 'path' | 'thumbnail' | 'duration_ms' | 'video_codec'>;

export async function getListingDataByPaths(db: Knex, paths: string[]): Promise<Map<string, DbListingData>> {
  if (paths.length === 0) return new Map();

  const rows = await db<DbMedia, DbListingData[]>(TABLES.MEDIA)
    .select(COLS.MEDIA.PATH, COLS.MEDIA.THUMBNAIL, COLS.MEDIA.DURATION_MS, COLS.MEDIA.VIDEO_CODEC)
    .whereIn(COLS.MEDIA.PATH, paths);

  return new Map(rows.map(row => [row.path, row]));
}

export async function updateFieldById<T = any>(
  db: Knex,
  tableName: TableName,
  id: number,
  field: string,
  value: T
): Promise<T[]> {
  const updateItem: Record<string, T> = {};
  updateItem[field] = value;

  try {
    const dbRes = await db(tableName)
      .where({ id })
      .update(updateItem)
      .returning([field]);
    return dbRes;
  } catch (e) {
    throw e;
  }
}

export async function deleteById(db: Knex, tableName: TableName, id: number): Promise<number> {
  try {
    const dbRes = await db(tableName)
      .where({ id })
      .delete();
    return dbRes;
  } catch (e) {
    throw e;
  }
}

export async function createTag(db: Knex, mediaId: number, tagValue: string): Promise<{ id: number }[]> {
  try {
    const dbRes = await db(TABLES.MEDIA_TAGS)
      .insert({ value: tagValue, media_id: mediaId }, ['id']);
    return dbRes;
  } catch (e) {
    throw e;
  }
}

// TODO: add index for media_tags.value
async function getMediaByTag(db: Knex, tagValue: string): Promise<Array<DbMedia & DbTag>> {
  try {
    const dbRes = await db(TABLES.MEDIA_TAGS)
      .where(COLS.MEDIA_TAGS.VALUE, tagValue)
      .innerJoin(TABLES.MEDIA, 'media.id', `${TABLES.MEDIA_TAGS}.media_id`)
      .distinctOn('media.id');

    return dbRes;
  } catch (e) {
    throw e;
  }
}

// TODO add index for metadata fields
/**
 * Returns records that match metadata jsonb 
 * array fields have to be formatted like {"colors":["white", "green"]}
 * combines longDescription and emotionalDescription in text searches, but bogusDescription is kept separate.
 */
export async function searchOnMetadata(
  db: Knex,
  textFields: any = {},
  nonTextSearchFields: any = {},
  searchParam?: string
): Promise<Array<DbMedia & DbTag>> {
  try {
    let query = db(TABLES.MEDIA);
    if (Object.keys(nonTextSearchFields).length) {
      query = query.where(db.raw(`${COLS.MEDIA.METADATA} @> ?`, [JSON.stringify(nonTextSearchFields)]))
    }

    if (Object.keys(textFields).length) {
      Object.entries(textFields).forEach(([fieldName, fieldValue]) => {
        query = query
          .where(db.raw(`${COLS.MEDIA.METADATA} ->> ? ILIKE '%' || ? || '%'`, [fieldName, fieldValue]))
          .orWhereRaw(db.raw(`${COLS.MEDIA.METADATA} ->> ? ILIKE '%' || ? || '%'`, ['emotionalDescription', fieldValue]))
      })
    }

    if (searchParam) {
      query = query.where(searchQuery => {
        searchQuery
          .whereRaw(
            `to_tsvector('english', coalesce(${TABLES.MEDIA}.${COLS.MEDIA.METADATA} ->> ?, '')) @@ plainto_tsquery('english', ?)`,
            ['longDescription', searchParam]
          )
          .orWhereExists(function () {
            this.select(db.raw('1'))
              .from(TABLES.MEDIA_TAGS)
              .whereRaw(`${TABLES.MEDIA_TAGS}.media_id = ${TABLES.MEDIA}.id`)
              .where(COLS.MEDIA_TAGS.VALUE, searchParam)
          })
      })
    }

    const dbRes = await query
    return dbRes;
  } catch (e) {
    throw e;
  }
}

export async function getFavoritesFromDb(db: Knex) {
  return getMediaByTag(db, TAGS.FAVORITE)
}

export async function getMarkedFromDb(db: Knex) {
  return getMediaByTag(db, TAGS.MARKED)
}
