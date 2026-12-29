
// interface PhotoItem {
//   id;
//   viewPath;
//   favorite;
//   marked;
//   duration?;
//   html?;
// }

// interface ShareState {
//   rotation;
//   paused;
//   _resourceMode;
//   contentIntervalId?: NodeJS.Timeout;
//   contentInterval?;
//   photoItem?: PhotoItem;
//   set pause(pause);
//   get pause();
//   set resourceMode(mode);
//   get resourceMode();
// }

// // Global variables
// declare global {
//   interface Window {
//     $: (selector) => Element | null;
//     $$: (selector) => NodeListOf<Element>;
//     share: ShareState;
//     fatch: typeof fatch;
//     pauseSlideShow: typeof pauseSlideShow;
//     goFullScreen: typeof goFullScreen;
//     replaceOnInterval: typeof replaceOnInterval;
//     toggleFavorite: typeof toggleFavorite;
//     toggleMarked: typeof toggleMarked;
//     addTag: typeof addTag;
//     beginEditTag: typeof beginEditTag;
//     cancelTagEdit: typeof cancelTagEdit;
//     deleteTag: typeof deleteTag;
//     search: typeof search;
//     searchByTag: typeof searchByTag;
//     startSlideshowAll: typeof startSlideshowAll;
//     getRandomResource: typeof getRandomResource;
//     toggleResourceMode: typeof toggleResourceMode;
//     rotateRight: typeof rotateRight;
//   }
// }

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

window.$ = $;
window.$$ = $$;

window.onpopstate = function (event) {
  if (share.contentIntervalId) {
    clearInterval(share.contentIntervalId);
  }
  window.location.reload();
};

const share = {
  rotation: 0,
  paused: false,
  _resourceMode: 'image',
  set pause(pause) {
    this.paused = pause;
    $$('.toolbar button.pause').forEach(pauseButton => {
      const icon = pauseButton.querySelector('[aria-hidden="true"]');
      if (icon) icon.textContent = this.pause ? "▶" : "Ⅱ";
    });
    if (this.contentIntervalId) {
      clearInterval(this.contentIntervalId);
      this.contentIntervalId = null;
    }
  },
  get pause() {
    return this.paused;
  },
  set resourceMode(mode) {
    this._resourceMode = mode;
    window.sessionStorage.resourceMode = mode;
    $$('.slideshow-mode-toggle').forEach(toggleButton => {
      const icon = toggleButton.querySelector('[aria-hidden="true"]');
      if (icon) icon.textContent = mode === 'image' ? "▣" : "▷";
    });
  },
  get resourceMode() {
    return this._resourceMode;
  },
};

window.share = share;

const dispatchReadyEvent = () => {
  window.document.dispatchEvent(new Event("DOMContentLoaded", {
    bubbles: true,
    cancelable: true
  }));
};

function pauseSlideShow() {
  if (!share.contentInterval) return false;

  if (share.pause) {
    share.pause = false;
    replaceOnInterval(share.contentInterval, share.resourceMode);
  } else {
    share.pause = true;
  }
  return true;
}

function goFullScreen() {
  const body = $('body');
  if (body && (body).requestFullscreen) {
    (body).requestFullscreen();
  }
}

function isVideo(name) {
  return /.+\.mp4$|avi$/i.test(name);
}

function replaceOnInterval(contentInterval, type) {
  if (share.contentIntervalId) {
    clearInterval(share.contentIntervalId);
  }
  share.contentIntervalId = setInterval(() => {
    share.pause = false;
    replaceContent(type);
  }, contentInterval);
}

async function replaceContent(type) {
  const url = `/random?type=${type}`;

  try {
    const item = await fatch(url);
    share.mediaItem = item;
    replaceOnInterval(
      item.duration ? item.duration + 1000 : (share.contentInterval || 6000),
      type
    );

    const contentWrapper = $('.content-wrapper');

    if (contentWrapper) {
      contentWrapper.innerHTML = item.html || '';
    }

    dispatchReadyEvent();
    window.history.pushState(
      {},
      '',
      item.viewPath
    );
  } catch (error) {
    console.error('Error replacing content:', error);
  }
}

const FAVORITE = 'favorite'
const MARKED = 'marked'

function toggleTag(name) {
  if (!share.mediaItem) return;
  pauseSlideShow();

  const tag = share.mediaItem?.tags.find(tag => tag.value === name)
  const action = tag ? deleteTagById(tag.id) : createTagOnItem(name, share.mediaItem.id)
  action.then(() => {
    location.reload();
  })
}

const toggleFavorite = () => toggleTag(FAVORITE)
const toggleMarked = () => toggleTag(MARKED)

function createTagOnItem(tagValue, itemId) {
  return fatch(`/media/tags`, 'post', {
    tagValue,
    mediaId: itemId
  })
}

function deleteTagById(tagId) {
  return fatch(`/media/tags/${tagId}`, 'delete')
}

function addTag(event) {
  event?.preventDefault();
  if (!share.mediaItem) return;

  const input = $('.add-tag-input')
  if (!input) return;
  const tagValue = input.value.trim();
  if (!tagValue) return;
  const form = input.closest('form');
  const tagId = form?.dataset.editTagId;

  const action = tagId
    ? fatch(`/media/tags/${tagId}`, 'patch', { tagValue })
    : createTagOnItem(tagValue, share.mediaItem.id);

  action.then(() => {
    location.reload();
  });
}

function beginEditTag(evt) {
  const target = evt.currentTarget;
  const tagId = target.dataset.tagId;
  const input = $('.add-tag-input');
  const form = input?.closest('form');
  const submitButton = form?.querySelector('.add-tag');
  const cancelButton = form?.querySelector('.cancel-tag-edit');
  const tagValue = target.parentElement?.querySelector('.tag-text')?.textContent?.trim();

  if (!tagId || !tagValue || !input || !form || !submitButton || !cancelButton) return;

  form.dataset.editTagId = tagId;
  input.value = tagValue;
  submitButton.textContent = '✓';
  submitButton.title = 'Save tag';
  submitButton.setAttribute('aria-label', 'Save tag');
  cancelButton.classList.remove('hidden');
  input.focus();
  input.select();
}

function cancelTagEdit() {
  const input = $('.add-tag-input');
  const form = input?.closest('form');
  const submitButton = form?.querySelector('.add-tag');
  const cancelButton = form?.querySelector('.cancel-tag-edit');
  if (!input || !form || !submitButton || !cancelButton) return;

  delete form.dataset.editTagId;
  input.value = '';
  submitButton.textContent = '＋';
  submitButton.title = 'Add tag';
  submitButton.setAttribute('aria-label', 'Add tag');
  cancelButton.classList.add('hidden');
  input.focus();
}

function deleteTag(evt) {
  const target = evt.currentTarget;
  const tagId = target.dataset.tagId;

  if (!tagId) return;

  deleteTagById(tagId).then(() => {
    location.reload();
  });
}

function search(inputLocator) {
  const input = $(inputLocator);
  if (input) {
    window.location.href = `/metadata?search=${encodeURIComponent(input.value)}`;
  }
}

const fatch = async (
  url,
  method = 'get',
  body,
  headers = { 'Content-Type': 'application/json; charset=utf-8' }
) => {
  let fetchFn;

  try {
    if (method === 'get') {
      fetchFn = () => fetch(url, body);
    } else if (method === 'patch') {
      fetchFn = () => patch(url, body, headers);
    } else if (method === 'post') {
      fetchFn = () => post(url, body, headers);
    } else if (method === 'delete') {
      fetchFn = () => del(url, headers);
    } else {
      throw new Error(`Unsupported method: ${method}`);
    }

    const response = await fetchFn();
    if (!response.ok) {
      throw new Error('Network response was not ok.');
    }
    return response.json();
  } catch (error) {
    console.log(
      'There has been a problem with your fetch operation: ',
      error.message
    );
    throw error;
  }
};

window.fatch = fatch;

const patch = (url, body, headers) => {
  return fetch(url, {
    headers,
    method: 'PATCH',
    body: JSON.stringify(body)
  });
};

const post = (url, body, headers) => {
  return fetch(url, {
    headers,
    method: 'POST',
    body: JSON.stringify(body)
  });
};

const del = (url, headers) => {
  return fetch(url, {
    headers,
    method: 'DELETE'
  });
};

const startSlideshowAll = () => {
  window.location.href = `${window.location.origin}/random/slideshow?type=${share.resourceMode}`;
};

const getRandomResource = () => {
  window.location.href = `${window.location.origin}/randomView?type=${share.resourceMode}`;
};

const animateIn = () => {
  const pic = $('.pic');
  const video = $('.video');

  if (pic) {
    pic.classList.add('transition-opacity');
  }
  if (video) {
    video.classList.add('transition-opacity');
  }
};

const initToolbarSearch = () => {
  const form = $('.toolbar-search-form');
  const input = $('.toolbar-search-input');
  const message = $('.toolbar-search-message');
  if (!form || !input || !message) return;
  if (form.dataset.searchBound === 'true') return;
  form.dataset.searchBound = 'true';

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const query = input.value.trim();
    if (!query) return;

    message.textContent = '';
    const url = `/metadata?search=${encodeURIComponent(query)}`;

    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json' }
      });
      const result = await response.json();

      if (result.found) {
        window.location.href = url;
      } else {
        message.textContent = `No results for “${query}”`;
      }
    } catch (error) {
      message.textContent = 'Search failed';
      console.log(error);
    }
  });
};

const initState = () => {
  share.resourceMode = window.sessionStorage.resourceMode ?? 'image';
  animateIn();
  initToolbarSearch();
};

const toggleResourceMode = () => {
  share.resourceMode = share.resourceMode === 'image' ? 'video' : 'image';
};

const rotateRight = () => {
  share.rotation = share.rotation + 0.25;

  const pic = $('.pic');
  const video = $('.video');

  if (pic) {
    pic.style.transform = `rotate(${share.rotation}turn)`;
  }

  if (video) {
    video.style.transform = `rotate(${share.rotation}turn)`;
  }
};

const hasTag = (o, name) => !!o.tags.find(tag => tag.value === name)

function toggleHelp() {
  const dialog = $('.help-dialog');
  if (!dialog) return;
  dialog.open ? dialog.close() : dialog.showModal();
}

window.addEventListener('keydown', (e) => {
  if (e.key === '`') {
    e.preventDefault();
    const searchDialog = $('.searchbox');
    if (!searchDialog) return;
    if (searchDialog.classList.contains('shown')) {
      searchDialog.classList.remove('shown')
    } else {
      searchDialog.classList.add('shown');
    }
  }
});

window.addEventListener('keydown', (e) => {
  const target = e.target;
  const isInteractive = target?.isContentEditable || target?.closest?.('input, textarea, select, button, a');
  if (isInteractive || e.ctrlKey || e.metaKey || e.altKey) return;

  if (e.code === 'Space' && pauseSlideShow()) {
    e.preventDefault();
  } else if (e.key.toLowerCase() === 'r') {
    e.preventDefault();
    getRandomResource();
  }
});

// Make functions globally available
window.pauseSlideShow = pauseSlideShow;
window.goFullScreen = goFullScreen;
window.replaceOnInterval = replaceOnInterval;
window.toggleFavorite = toggleFavorite;
window.toggleMarked = toggleMarked;
window.hasTag = hasTag;
window.addTag = addTag;
window.beginEditTag = beginEditTag;
window.cancelTagEdit = cancelTagEdit;
window.deleteTag = deleteTag;
window.search = search;
window.startSlideshowAll = startSlideshowAll;
window.getRandomResource = getRandomResource;
window.toggleResourceMode = toggleResourceMode;
window.rotateRight = rotateRight;
window.toggleHelp = toggleHelp;

if (document.readyState !== 'loading') {
  initState();
} else {
  document.addEventListener("DOMContentLoaded", (event) => {
    initState();
  });
}
