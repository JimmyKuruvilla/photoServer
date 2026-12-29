
import fs from 'node:fs/promises';
import path from 'path';

import { DbMedia, DbMediaWithTags, DbTag, getListingDataByPaths } from '../db.ts';
import { isImage, isMedia, isVideo } from '../guards.ts';
import { getVideoDurationMs } from '../libs/ffprobe.ts';

import { getDb } from '../db/initDb.ts';
import { StructuredImageDescriptionResponseJson } from '../libs/models/prompts.ts';
const db = await getDb();

export interface FileItem {
  name: string;
  dbPath: string;
  viewPath: string;
  parentViewPath: string;
  srcPath: string;
  thumbnail?: string | null;
  isDirectory: boolean;
  duration: number | null;
  videoCodec?: string | null;
  id: number | null;
  tags?: Array<{ id: number; value: string }>;
  faceCount?: number | null;
  metadata?: StructuredImageDescriptionResponseJson | null;
}

export interface DirList {
  dirs: FileItem[];
  files: FileItem[];
  media: FileItem[];
}

const createFileViewPath = (fullAbsPath: string = '', name: string = '') => path.join('/fileView', fullAbsPath, name)
const createFilePath = (fullAbsPath: string = '', name: string = '') => path.join('/file', fullAbsPath, name)
const createDirViewPath = (fullAbsPath: string = '', name: string = '') => path.join('/dirView', fullAbsPath, name)
const createParentDirViewPath = (fullAbsPath: string) => createDirViewPath(fullAbsPath).split(path.sep).slice(0, -1).join(path.sep)

const getInfoFromDbItem = (dbItem: DbMedia) => {
  const dbPath = dbItem.path;
  const name = dbPath.replace(/.*\//, '');

  return {
    dbPath,
    srcPath: createFilePath(dbPath),
    viewPath: createFileViewPath(dbPath),
    parentViewPath: createParentDirViewPath(dbPath),
    name
  };
};

export async function getListings(fullAbsDirPath: string): Promise<DirList> {
  const dirs: FileItem[] = [];
  const files: FileItem[] = [];
  const media: FileItem[] = [];

  const nodes = await fs.readdir(fullAbsDirPath, { withFileTypes: true });
  const mediaPaths = nodes
    .filter(node => !node.isDirectory() && isMedia(node.name))
    .map(node => path.join(fullAbsDirPath, node.name));
  const listingDataByPath = await getListingDataByPaths(db as any, mediaPaths);

  for (const node of nodes) {
    const nodeName = node.name;
    const fullAbsFilePath = path.join(fullAbsDirPath, nodeName)
    const isDir = node.isDirectory()
    let container: FileItem[] = isDir
      ? dirs
      : isMedia(nodeName)
        ? media
        : files;

    let duration: number = 0;
    let thumbnail: string | undefined;
    if (!isDir) {
      thumbnail = listingDataByPath.get(fullAbsFilePath)?.thumbnail ?? undefined;
      if (isVideo(nodeName)) {
        duration = listingDataByPath.get(fullAbsFilePath)?.duration_ms
          ?? await getVideoDurationMs(fullAbsFilePath)
          ?? 0;
      }
    }
    const viewPathFn = isDir ? createDirViewPath : createFileViewPath

    container.push({
      name: nodeName,
      dbPath: fullAbsFilePath,
      srcPath: createFilePath(fullAbsDirPath, nodeName),
      viewPath: viewPathFn(fullAbsDirPath, nodeName),
      parentViewPath: createParentDirViewPath(fullAbsDirPath),
      thumbnail: thumbnail,
      isDirectory: isDir,
      duration,
      videoCodec: listingDataByPath.get(fullAbsFilePath)?.video_codec,
      id: null,
    });
  }

  return {
    dirs,
    files,
    media
  };
}

export function constructMediaListingsFromDb(dbItems: DbMedia[]): DirList {
  return {
    dirs: [],
    files: [],
    media: dbItems.map(dbItem => {
      const { dbPath, srcPath, name, viewPath, parentViewPath } = getInfoFromDbItem(dbItem);

      return {
        name: name,
        dbPath,
        srcPath,
        viewPath,
        parentViewPath,
        thumbnail: dbItem.thumbnail,
        id: dbItem.id,
        isDirectory: false,
        duration: dbItem.duration_ms,
        videoCodec: dbItem.video_codec
      };
    })
  };
}

export async function constructFileViewFromDb(dbItem: DbMediaWithTags): Promise<FileItem> {
  const { dbPath, srcPath, name, viewPath, parentViewPath } = getInfoFromDbItem(dbItem);
  let duration = dbItem.duration_ms ?? 0;
  if (isVideo(dbPath) && dbItem.duration_ms == null) {
    duration = await getVideoDurationMs(dbPath) ?? 0;
  }

  /*
  db returns {id: null, tagValue: null} when none found
  */
  const tags: DbTag[] = dbItem.tags[0].id === null ? [] : dbItem.tags;

  return {
    name: name,
    dbPath,
    srcPath,
    viewPath,
    parentViewPath,
    thumbnail: dbItem.thumbnail,
    isDirectory: false,
    duration,
    videoCodec: dbItem.video_codec,
    id: dbItem.id,
    tags,
    faceCount: dbItem.face_count,
    metadata: dbItem.metadata
  };
}

