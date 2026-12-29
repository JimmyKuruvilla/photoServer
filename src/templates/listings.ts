import { isVideo } from '../guards.ts';
import { generalToolbar } from './toolbar/toolbar.ts';
import { FileItem } from '../services/listings.ts';
import { cssAndJs } from './utils/cssAndJs.ts';
import { searchBox } from './fragments/searchBox.ts';

export function ListingsPage(locals: {
  dirs: FileItem[];
  files: FileItem[];
  media: FileItem[];
}): string {
  return `
  <html lang="en">
    <head> 
      <title>Photo library</title>
      ${cssAndJs()}
    </head>
    
    <body>
      ${searchBox()}
      
      <header class="toolbar">
        ${generalToolbar()}
      </header>
      <main class="content-wrapper listings">
        ${locals.dirs.length ? `<section class="listing-section">
          <h2>Folders</h2>
          <div class="directory-grid">
            ${locals.dirs.reverse().map(i => `<a class="directory-card" href="${i.viewPath}"><span aria-hidden="true">📁</span><span>${i.name}</span></a>`).join('')}
          </div>
        </section>` : ''}

        ${locals.files.length ? `<section class="listing-section">
          <h2>Files</h2>
          <div class="file-list">
            ${locals.files.map(i => `<a href="${i.viewPath}">${i.name}</a>`).join('')}
          </div>
        </section>` : ''}

        ${locals.media.length ? `<section class="listing-section">
          <h2>Media</h2>
          <div class="media-grid">
            ${locals.media.map(i => `<a class="media-card" href="${i.viewPath}">${isVideo(i.name) ? `<span class="codec-badge">${i.videoCodec ? formatCodec(i.videoCodec) : 'VIDEO'}</span>` : ''}${i.thumbnail ? `<img src="${i.thumbnail}" class="thumbnail" alt="">` : `<span class="media-placeholder" aria-hidden="true">${isVideo(i.name) ? "🎞️" : "⚪"}</span>`}<span class="media-name">${i.name}</span></a>`).join('')}
          </div>
        </section>` : ''}
      </main>
    </body>
  </html>`;
}

const formatCodec = (codec: string): string => codec.toLowerCase() === 'hevc'
  ? 'HEVC'
  : codec.toLowerCase() === 'h264'
    ? 'H.264'
    : codec.toUpperCase();
