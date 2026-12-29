// Type definitions
interface MediaItem {
  tags: Array<{ id: number, value: string }>
}

const home = `<a class="toolbar-control" href="/" title="Home"><span aria-hidden="true">⌂</span><span class="control-label">Home</span></a>`;
const random = `<button class="toolbar-control get-random" onclick="getRandomResource()" title="Random media"><span aria-hidden="true">↻</span><span class="control-label">Random</span></button>`;
const slideshowAll = `<button class="toolbar-control" onclick="startSlideshowAll()" title="Start slideshow"><span aria-hidden="true">▶</span><span class="control-label">Slideshow</span></button>`;
const fullscreen = `<button class="toolbar-control" onclick="goFullScreen()" title="Full screen"><span aria-hidden="true">⛶</span><span class="control-label">Full screen</span></button>`;
const pause = `<button class="toolbar-control pause" onclick="pauseSlideShow()" title="Pause slideshow"><span aria-hidden="true">Ⅱ</span><span class="control-label">Pause</span></button>`;

const hasTag = (o: MediaItem, name: string) => o.tags.find(tag => tag.value === name)

const favorite = (o: MediaItem): string =>
  `<button class="toolbar-control favorite" onclick="toggleFavorite()" title="Toggle favorite"><span aria-hidden="true">${hasTag(o, 'favorite') ? "♥" : "♡"}</span><span class="control-label">Favorite</span></button>`;

const favorites = `<a class="toolbar-control" href="/media/favorites" title="Favorites"><span aria-hidden="true">♥</span><span class="control-label">Favorites</span></a>`;

const mark = (o: MediaItem): string =>
  `<button class="toolbar-control marked" onclick="toggleMarked()" title="Toggle marked"><span aria-hidden="true">${hasTag(o, 'marked') ? "●" : "○"}</span><span class="control-label">Marked</span></button>`;

const marked = `<a class="toolbar-control" href="/media/marked" title="Marked media"><span aria-hidden="true">●</span><span class="control-label">Marked</span></a>`;

const resourceMode = `<button class="toolbar-control slideshow-mode-toggle" onclick="toggleResourceMode()" title="Toggle slideshow media type"><span aria-hidden="true">▣</span><span class="control-label">Media type</span></button>`;
const help = `<button class="toolbar-control" onclick="toggleHelp()" title="Keyboard shortcuts"><span aria-hidden="true">?</span><span class="control-label">Help</span></button>`;

const search = `<form class="toolbar-search-form" action="/metadata" method="get">
  <label class="visually-hidden" for="toolbar-search-input">Search photos</label>
  <input class="toolbar-search-input" id="toolbar-search-input" name="search" type="search" placeholder="Search photos">
  <button class="toolbar-search" type="submit" aria-label="Search">⌕</button>
  <span class="toolbar-search-message" role="status" aria-live="polite"></span>
</form>`;

export const generalToolbar = (o?: MediaItem): string => `
  <nav class="toolbar-primary" aria-label="Primary navigation">
    ${home}
    ${o ? `<span class="mobile-primary-action">${favorite(o)}</span>` : ''}
  </nav>
  ${search}
  <div class="toolbar-actions desktop-actions">
    ${favorites}
    ${marked}
    ${random}
    ${slideshowAll}
    ${resourceMode}
    ${pause}
    ${o ? favorite(o) : ''}
    ${o ? mark(o) : ''}
    ${fullscreen}
    ${help}
  </div>
  <details class="mobile-actions">
    <summary aria-label="More actions">•••</summary>
    <div class="mobile-actions-menu">
      ${favorites}
      ${marked}
      ${random}
      ${slideshowAll}
      ${resourceMode}
      ${pause}
      ${o ? mark(o) : ''}
      ${fullscreen}
      ${help}
    </div>
  </details>
  <dialog class="help-dialog">
    <form method="dialog">
      <div class="help-dialog-heading">
        <h2>Keyboard shortcuts</h2>
        <button class="help-dialog-close" value="close" aria-label="Close help">×</button>
      </div>
      <dl>
        <div><dt><kbd>&#96;</kbd></dt><dd>Open or close advanced search</dd></div>
        <div><dt><kbd>Space</kbd></dt><dd>Pause or resume a slideshow</dd></div>
        <div><dt><kbd>R</kbd></dt><dd>Open new random media</dd></div>
        <div><dt><kbd>Enter</kbd></dt><dd>Submit the focused search or tag form</dd></div>
        <div><dt><kbd>Esc</kbd></dt><dd>Close this help dialog</dd></div>
      </dl>
    </form>
  </dialog>
  `;
