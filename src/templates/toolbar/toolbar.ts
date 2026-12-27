// Type definitions
interface MediaItem {
  tags: Array<{ id: number, value: string }>
  faceCount?: number | null;
}

const home = `<a href="/" title="go home"><button>🏠↗</button></a>`;
const random = `<button class="get-random" onclick="getRandomResource()" title="random resource">🔄</button>`;
const slideshowAll = `<button onclick="startSlideshowAll()">📽️</button>`;
const fullscreen = `<button onclick="goFullScreen()" title="go fullscreen">⛰️</button>`;
const pause = `<button class="pause" onclick="pauseSlideShow()" title="pause slideshow">⏸️</button>`;

const hasTag = (o: MediaItem, name: string) => o.tags.find(tag => tag.value === name)

const favorite = (o: MediaItem): string =>
  `<button class="favorite" onclick="toggleFavorite()" title="toggle favorite">${hasTag(o, 'favorite') ? "❤️" : "🖤"}</button>`;

const favorites = `<a href="/media/favorites" title="go to favorites"><button>❤️↗</button></a>`;

const mark = (o: MediaItem): string =>
  `<button class="marked" onclick="toggleMarked()" title="toggle marked">${hasTag(o, 'marked') ? "💣" : "👍"}</button>`;

const marked = `<a href="/media/marked" title="go to marked"><button>💣↗</button></a>`;

const resourceMode = `<button class="slideshow-mode-toggle" onclick="toggleResourceMode()" title="toggle slideshow mode"></button>`;

const search = `<form class="toolbar-search-form" action="/metadata" method="get">
  <button class="toolbar-search" type="submit">🔎</button>
  <input class="toolbar-search-input" name="search" type="search" placeholder="search tags and descriptions">
  <span class="toolbar-search-message" role="status" aria-live="polite"></span>
</form>`;

const faceCount = (o: MediaItem): string => {
  let faceValue: string | number;

  if (o.faceCount === null) {
    faceValue = 'In Progress';
  } else if (o.faceCount === undefined) {
    faceValue = 'Unprocessable';
  } else {
    faceValue = o.faceCount;
  }

  return `<div class="toolbar-face-count">😅s: ${faceValue}</div>`;
};

export const generalToolbar = (o?: MediaItem): string => `
  ${home}
  ${favorites}
  ${marked}
  ${random}
  ${slideshowAll}
  ${resourceMode}
  ${pause}
  ${o ? favorite(o) : ''}
  ${o ? mark(o) : ''}
  ${fullscreen}
  ${search}
  ${o ? faceCount(o) : ''}
  `;
