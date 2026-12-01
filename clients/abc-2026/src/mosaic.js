const ratio = photo => photo.width / photo.height;
const landscape = photo => ratio(photo) > 1.1;
const category = photo => photo.group ? 'family' : photo.faceCount === 0 ? 'detail' : 'solo';
const frame = photo => Number(photo.filename?.match(/\d+/)?.[0] || 0);
function hash(text) { let value = 2166136261; for (const char of text) value = Math.imul(value ^ char.charCodeAt(0), 16777619); return value >>> 0; }
function distance(a, b) {
  if (!a || !b) return 24;
  let bits = BigInt(`0x${a}`) ^ BigInt(`0x${b}`), count = 0;
  while (bits) { bits &= bits - 1n; count++; }
  return count;
}

// Stable curation: distribute real horizontal frames and separate similar poses.
// Every source photo is retained exactly once. Reloading never reshuffles the album.
export function curatePhotos(photos, seed) {
  const remaining = [...photos], ordered = [];
  const horizontalCount = photos.filter(landscape).length;
  const horizontalSlots = new Set(Array.from({ length: horizontalCount }, (_, i) => Math.floor(i * photos.length / horizontalCount)));
  while (remaining.length) {
    const index = ordered.length, last = ordered.at(-1), previous = ordered.at(-2);
    const wantHorizontal = horizontalSlots.has(index);
    const hasDesired = remaining.some(photo => landscape(photo) === wantHorizontal);
    let bestIndex = 0, bestScore = -Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const candidate = remaining[i];
      if (hasDesired && landscape(candidate) !== wantHorizontal) continue;
      let score = landscape(candidate) === wantHorizontal ? 80 : -30;
      if (last) {
        const gap = Math.abs(frame(candidate) - frame(last));
        score += Math.min(gap / 5, 12) - (gap < 5 ? 26 : 0);
        score += category(candidate) !== category(last) ? 15 : -7;
        score += distance(candidate.visualHash, last.visualHash) / 3;
        if (distance(candidate.visualHash, last.visualHash) < 12) score -= 18;
      }
      if (previous && category(candidate) === category(last) && category(candidate) === category(previous)) score -= 15;
      if (previous) score += distance(candidate.visualHash, previous.visualHash) / 8;
      score += (hash(`${seed}:${candidate.id}`) % 1000) / 1000;
      if (score > bestScore) { bestScore = score; bestIndex = i; }
    }
    ordered.push(remaining.splice(bestIndex, 1)[0]);
  }
  return ordered;
}

// A measured masonry layout preserves each photo's exact aspect ratio and DOM order.
export function masonryLayout(photos, width) {
  if (!width || !photos.length) return { items: [], height: 0, columns: 2 };
  const columns = width >= 1160 ? 4 : width >= 820 ? 3 : 2;
  const gap = width < 600 ? 14 : 22;
  const columnWidth = (width - gap * (columns - 1)) / columns;
  const heights = Array(columns).fill(0);
  const items = photos.map(photo => {
    const top = Math.min(...heights);
    let column = heights.indexOf(top), span = 1;
    // A wide photo may span two columns only when both are equally low.
    // Otherwise it keeps its natural ratio in one column, leaving no cavity.
    if (landscape(photo)) {
      for (let start = 0; start < columns - 1; start++) {
        if (Math.abs(heights[start] - top) < .01 && Math.abs(heights[start + 1] - top) < .01) {
          column = start; span = 2; break;
        }
      }
    }
    const itemWidth = columnWidth * span + gap * (span - 1);
    const height = itemWidth / ratio(photo);
    for (let i = column; i < column + span; i++) heights[i] = top + height + gap;
    return { left: column * (columnWidth + gap), top, width: itemWidth, height, span };
  });
  return { items, height: Math.max(...heights) - gap, columns };
}
