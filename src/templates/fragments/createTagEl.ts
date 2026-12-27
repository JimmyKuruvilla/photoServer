export const createTagEl = (tag: { id: number; value: string }): string => `
<div class="tag-group">
  <button class="delete-tag" title="Delete tag" aria-label="Delete ${tag.value} tag" data-tag-id=${tag.id} onclick="deleteTag(event)">−</button>
  <button class="edit-tag" title="Edit tag" aria-label="Edit ${tag.value} tag" data-tag-id=${tag.id} onclick="beginEditTag(event)">✎</button>
  <div class="tag-text">${tag.value}</div>
</div>`;
