import ffprobe, { FFProbeResult } from 'ffprobe';
import ffprobeStatic from 'ffprobe-static';
import { createLogger } from './pinologger.ts';
const log = createLogger('[FFPROBE]')

export const getFFProbeData = async (filepath: string) => {
  try {
    const data = await ffprobe(filepath, { path: ffprobeStatic.path })
    return {
      ...data,
      creationTime: getCreationTimeFromFFProbeData(data),
      durationMs: getDurationMsFromFFProbeData(data),
      videoCodec: getVideoCodecFromFFProbeData(data)
    }
  } catch (error) {
    log.error(`GET_FFPROBE_ERROR: ${error}`)
    return null
  }
}

export const getVideoDurationMs = async (filepath: string): Promise<number | null> => {
  const data = await getFFProbeData(filepath)
  return data?.durationMs ?? null
}

export const getVideoCodec = async (filepath: string): Promise<string | null> => {
  const data = await getFFProbeData(filepath)
  return data?.videoCodec ?? null
}

const getCreationTimeFromFFProbeData = (result: FFProbeResult | null) => {
  const date = result?.streams?.[0]?.tags?.creation_time
  return date
    ? new Date(date)
    : null
}

const getDurationMsFromFFProbeData = (result: FFProbeResult | null): number | null => {
  const durations = result?.streams
    .map(stream => Number(stream.duration))
    .filter(duration => Number.isFinite(duration) && duration >= 0) ?? []

  return durations.length
    ? Math.round(Math.max(...durations) * 1000)
    : null
}

const getVideoCodecFromFFProbeData = (result: FFProbeResult | null): string | null => {
  const videoStream = result?.streams?.find(stream => stream.codec_type === 'video')
  const codecName = videoStream?.codec_name
  return codecName ? codecName.toLowerCase() : null
}
