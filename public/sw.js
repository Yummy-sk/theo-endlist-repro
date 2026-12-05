// Serves a simulated live HLS stream from static files: playlists are generated per request
// from the timeline parameters carried in the playlist URL.
importScripts("timeline.js");

const masterPlaylist = (query) => `#EXTM3U
#EXT-X-VERSION:7
#EXT-X-INDEPENDENT-SEGMENTS
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="aud",NAME="und",LANGUAGE="und",DEFAULT=YES,AUTOSELECT=YES,URI="audio.m3u8?${query}"
#EXT-X-STREAM-INF:BANDWIDTH=2700000,RESOLUTION=1280x720,CODECS="avc1.4d401f,mp4a.40.2",AUDIO="aud"
720p.m3u8?${query}
#EXT-X-STREAM-INF:BANDWIDTH=700000,RESOLUTION=640x360,CODECS="avc1.4d401e,mp4a.40.2",AUDIO="aud"
360p.m3u8?${query}
`;

const mediaPlaylist = (name, params) => {
  const { count, endlist } = getTimeline(params);
  const first = Math.max(0, count - WINDOW_SEGMENTS);
  const lines = [
    "#EXTM3U",
    "#EXT-X-VERSION:7",
    "#EXT-X-INDEPENDENT-SEGMENTS",
    `#EXT-X-TARGETDURATION:${SEGMENT_SECONDS}`,
    `#EXT-X-MEDIA-SEQUENCE:${first}`,
    `#EXT-X-MAP:URI="../media/init_${name}.mp4"`,
  ];
  for (let i = first; i < count; i++) {
    const query = i === params.slowSeg ? `?availableAt=${getSegmentAvailableAt(params, i)}` : "";
    lines.push(`#EXTINF:${SEGMENT_SECONDS.toFixed(3)},`, `../media/seg_${name}_${String(i).padStart(5, "0")}.m4s${query}`);
  }
  if (endlist) lines.push("#EXT-X-ENDLIST");
  return `${lines.join("\n")}\n`;
};

const parseParams = (searchParams) => ({
  start: Number(searchParams.get("start")),
  live: Number(searchParams.get("live")),
  delay: Number(searchParams.get("delay")),
  slowSeg: Number(searchParams.get("slowSeg") ?? -1),
  slowSec: Number(searchParams.get("slowSec") ?? 0),
});

const playlistResponse = (body) =>
  new Response(body, { headers: { "Content-Type": "application/vnd.apple.mpegurl", "Cache-Control": "no-store" } });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const notifyPages = async (message) => {
  const pages = await self.clients.matchAll({ type: "window" });
  pages.forEach((page) => page.postMessage(message));
};

const holdSegment = async (url, availableAt) => {
  const segment = url.pathname.split("/").pop();
  notifyPages({ type: "segment-held", segment, availableAt });
  await sleep(Math.max(0, availableAt - Date.now()));
  notifyPages({ type: "segment-released", segment });
  return fetch(url.origin + url.pathname);
};

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  const scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;

  const path = url.pathname.slice(scope.pathname.length);
  const playlist = path.match(/^live\/(master|720p|360p|audio)\.m3u8$/);
  if (playlist) {
    const [, name] = playlist;
    const body = name === "master" ? masterPlaylist(url.searchParams) : mediaPlaylist(name, parseParams(url.searchParams));
    event.respondWith(playlistResponse(body));
    return;
  }

  const availableAt = Number(url.searchParams.get("availableAt"));
  if (path.startsWith("media/") && availableAt > 0) {
    event.respondWith(holdSegment(url, availableAt));
  }
});
