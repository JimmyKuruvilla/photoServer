import { NL } from '../constants.ts';
import { FileItem } from '../services/listings.ts';
import { createTagEl } from './fragments/createTagEl.ts';
import { cssAndJs } from './utils/cssAndJs.ts';

import { generalToolbar } from './toolbar/toolbar.ts';
import { searchBox } from './fragments/searchBox.ts';
import { media } from './fragments/media.ts';

export function ItemPage(
  item: FileItem, 
  type: string, 
  interval: number | null, 
  beforeItem: FileItem | null, 
  afterItem: FileItem | null,
  isDev: boolean = false
): string {
  return `
    <html lang="en">
      <head>
        <title>${item.name}</title>
        ${cssAndJs()}
        <link rel="prefetch" href="${beforeItem?.srcPath}" as="image">
        <link rel="prefetch" href="${afterItem?.srcPath}" as="image">
      </head>

      <body>
        ${searchBox()}

        <header class="toolbar">
          ${generalToolbar(item as any)}
        </header>

        <main class="item-page">
          <a class="parent-link" href="${item.parentViewPath}">← Parent directory</a>

          <div class="content-wrapper img-vid">
            ${media(item, interval, beforeItem, afterItem)}
          </div>

          <section class="item-details">
            <div class="tags">
              <h2>Tags</h2>
              <form class="tag-group tag-editor" onsubmit="addTag(event)">
                <button class="add-tag" type="submit" title="Add tag" aria-label="Add tag">＋</button>
                <button class="cancel-tag-edit hidden" type="button" onclick="cancelTagEdit()" title="Cancel editing" aria-label="Cancel editing">×</button>
                <button class="search" type="button" onclick="search('.add-tag-input')" title="Search tag" aria-label="Search tag">🔎</button>
                <input class="add-tag-input" name="tag" type="text" placeholder="Add, edit, or search tags">
              </form>
              ${item?.tags?.map(createTagEl).join(NL)}
            </div>

            <details class="metadata-details ${isDev ? 'shown' : ''}" ${isDev ? 'open' : ''}>
              <summary>AI metadata</summary>
              <ul class="metadata">
              ${item.metadata && Object.entries(item.metadata).map(([key, value]) => {
                return '<li><strong>' + key + '</strong><span>' + value + '</span></li>'
              }).join(NL)}
              </ul>
            </details>
          </section>
        </main>

        <script>
          if(${interval}){
            share.contentInterval = ${interval};
            replaceOnInterval(${interval}, "${type}");
          }
          share.mediaItem = ${JSON.stringify(item)};

          window.history.replaceState({}, '', '${item.viewPath}');

        </script>

      </body>
    </html>
    `;
}
