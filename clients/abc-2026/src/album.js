import {curatePhotos} from './mosaic.js';
export function albumSlug(pathname, pinned = '') {
  const slug = pinned || pathname.split('/').filter(Boolean).at(-1) || '';
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ? slug : '';
}
export function resolveAlbum(data, url, slug) {
  if (data.slug !== slug || !Array.isArray(data.photos)) throw new Error('Álbum indisponível');
  const local = path => new URL(path, url).href;
  return { ...data, zip: data.zip ? local(data.zip) : null, photos: curatePhotos(data.photos, slug).map(p => ({ ...p, thumb: local(p.thumb), preview: local(p.preview), original: local(p.original) })) };
}
export const adjacentIndex = (index, delta, length) => length ? (index + delta + length) % length : 0;
export const clampZoom = value => Math.max(1, Math.min(4, value));
