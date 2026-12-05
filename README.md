# THEOplayer Web: no `ended` when EXT-X-ENDLIST arrives after a live stream is fully buffered

Minimal repro for a live HLS stream that ends by appending `#EXT-X-ENDLIST` to the media playlists.
The stream is a clear (no DRM) ffmpeg test pattern. A service worker generates the live playlists from
static files, so the page runs on any static host.

## Run locally

Requirements: ffmpeg, Python 3 (or any static file server), a THEOplayer Web license.

```sh
./generate-media.sh                                  # creates public/media (about 90 MB)
python3 -m http.server 8014 --bind 127.0.0.1 --directory public
```

Open http://127.0.0.1:8014/ in Chrome or Edge, enter your license, then pick a scenario.
The license is kept only in the browser (localStorage). THEOplayer 11.17.0 is loaded from unpkg;
add `?v=<version>` to the URL to try another version.

## Timeline

When a scenario starts:

1. the playlists hold 12 segments (6s each, 10-segment window),
2. one segment is added every 6s, three times (segments 12 to 14), then no more segments are added,
3. `#EXT-X-ENDLIST` is appended 6s after the last segment (at 24s), within the 1.5 × target duration
   limit of [RFC 8216 §6.2.1](https://datatracker.ietf.org/doc/html/rfc8216#section-6.2.1).

## Scenarios

| Scenario | What happens | Result with 11.17.0 (Chrome, macOS) |
| --- | --- | --- |
| A. Live edge | Every segment is buffered before ENDLIST is appended (the production case) | No `ended`. The player stays in `waiting` on the last frame |
| B. Control | The service worker deliberately holds the last segment (14) until 39s (15s after ENDLIST), so it is appended after the player has seen ENDLIST | `ended` fires |

In B the player pauses at the start of segment 14 (about 30s to 39s) because of this deliberate hold. The log
shows when the hold starts and ends.

Observed in A, stalled 10s with the stream complete:

```
player.currentTime=77.95  readyState=2  paused=false  ended=false
player.duration=Infinity  buffered.end=78.01  seekable.end=78.00
video.duration=9007199254740991
```

Observed in B after `ended`:

```
player.currentTime=78.07  readyState=4  paused=true  ended=true
player.duration=78.066666  buffered.end=78.07  seekable.end=78.07
video.duration=78.066666
```

## Expected

`ended` fires in both scenarios once ENDLIST is received and the playhead reaches the end of the last segment.

## Files

- `public/index.html`: license form, scenarios, event log and player state
- `public/sw.js`: generates `live/*.m3u8` per request and holds the delayed segment in scenario B
- `public/timeline.js`: the live timeline shared by the page and the service worker
- `generate-media.sh`: generates the test media
