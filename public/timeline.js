// Live timeline shared by the page and the service worker.
// After `start`, the playlists hold PRELOAD_SEGMENTS segments and gain one every SEGMENT_SECONDS,
// `live` times. EXT-X-ENDLIST is appended `delay` seconds after the last segment.
const SEGMENT_SECONDS = 6;
const PRELOAD_SEGMENTS = 12;
const WINDOW_SEGMENTS = 10;

const getTimeline = ({ start, live, delay }, now = Date.now()) => {
  const elapsed = (now - start) / 1000;
  return {
    elapsed,
    count: PRELOAD_SEGMENTS + Math.min(Math.floor(elapsed / SEGMENT_SECONDS), live),
    endlist: elapsed >= live * SEGMENT_SECONDS + delay,
  };
};

// Wall-clock time at which segment `index` becomes downloadable when it is delayed by `slowSec`.
const getSegmentAvailableAt = ({ start, slowSec }, index) =>
  start + ((index - PRELOAD_SEGMENTS + 1) * SEGMENT_SECONDS + slowSec) * 1000;

// Wall-clock time from which ENDLIST and every segment are available to the player.
const getStreamCompleteAt = (params) => {
  const { start, live, delay, slowSeg } = params;
  const lastIndex = PRELOAD_SEGMENTS + live - 1;
  const lastSegmentAt = slowSeg === lastIndex ? getSegmentAvailableAt(params, lastIndex) : start + live * SEGMENT_SECONDS * 1000;
  return Math.max(start + (live * SEGMENT_SECONDS + delay) * 1000, lastSegmentAt);
};
