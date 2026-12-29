import { isVideo } from '../../guards.ts';
import { FileItem } from '../../services/listings.ts';

export function media(
  item: FileItem,
  interval: number | null,
  beforeItem: FileItem | null,
  afterItem: FileItem | null
): string {
  let html: string;
  if (isVideo(item.srcPath)) {
    html = `<video controls autoplay class="video"><source src="${item.srcPath}" type="video/mp4"></video>`;
  } else {
    html =
      `<img src="${item.srcPath}" class="pic" alt="${item.name}">`;
  }

  return `
  <div class="content-and-controls">
    ${isVideo(item.srcPath) ? `<span class="codec-badge viewer-codec-badge">${item.videoCodec ? formatCodec(item.videoCodec) : 'VIDEO'}</span>` : ''}
    <button class="rotate-right" onclick="rotateRight()" title="Rotate" aria-label="Rotate image">↻</button>
    ${beforeItem ? `<a class="left arrow" aria-label="Previous media" href="${beforeItem.viewPath}">‹</a>` : ''}
    ${html}
    ${afterItem ? `<a class="right arrow" aria-label="Next media" href="${afterItem.viewPath}">›</a>` : ''}
  </div>`;
}

const formatCodec = (codec: string): string => codec.toLowerCase() === 'hevc'
  ? 'HEVC'
  : codec.toLowerCase() === 'h264'
    ? 'H.264'
    : codec.toUpperCase();
