import { spawn } from 'node:child_process';
import createImageThumbnail, { createImageThumbnailFromBuffer } from './image-thumbnail.ts';
import { createLogger } from './pinologger.ts';
const log = createLogger('[THUMBNAIL]')

export const JPEG_DATA_URL_PREFIX = 'data:image/jpeg;base64,'

const thumbnailOptions = {
  percentage: 10,
  responseType: 'base64' as const,
  jpegOptions: { force: true, quality: 20 }
}

export const genB64Thumbnail = async (fullPath: string, options = thumbnailOptions) => {
  try {
    let thumbnail = JPEG_DATA_URL_PREFIX;
    thumbnail += await createImageThumbnail(fullPath, options as any);
    return thumbnail;
  } catch (error) {
    log.info(`THUMBNAIL::GENERATION_ERROR: ${error}`);
    return null;
  }
}

export const genB64VideoThumbnail = async (fullPath: string, durationMs?: number | null) => {
  try {
    const seekSeconds = durationMs && durationMs > 0
      ? Math.min(Math.max(durationMs / 10000, 0.1), 10)
      : 1
    const frame = await extractVideoFrame(fullPath, seekSeconds)
    const thumbnail = await createImageThumbnailFromBuffer(frame, thumbnailOptions)
    return `${JPEG_DATA_URL_PREFIX}${thumbnail}`
  } catch (error) {
    log.info(`VIDEO_THUMBNAIL::GENERATION_ERROR: ${error}`)
    return null
  }
}

const extractVideoFrame = (fullPath: string, seekSeconds: number): Promise<Buffer> => new Promise((resolve, reject) => {
  const ffmpeg = spawn('ffmpeg', [
    '-hide_banner',
    '-loglevel', 'error',
    '-ss', seekSeconds.toString(),
    '-i', fullPath,
    '-frames:v', '1',
    '-f', 'image2pipe',
    '-vcodec', 'png',
    'pipe:1'
  ])
  const chunks: Buffer[] = []
  let stderr = ''

  ffmpeg.stdout.on('data', chunk => chunks.push(chunk))
  ffmpeg.stderr.on('data', chunk => { stderr += chunk })
  ffmpeg.on('error', reject)
  ffmpeg.on('close', code => {
    if (code !== 0) {
      reject(new Error(`ffmpeg exited with code ${code}: ${stderr}`))
      return
    }

    const frame = Buffer.concat(chunks)
    frame.length ? resolve(frame) : reject(new Error('ffmpeg returned an empty frame'))
  })
})
