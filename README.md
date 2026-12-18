# StreamHub

A browser-only React and Vite player. Paste an HTTPS link and press Enter or Play. If autoplay is blocked, use the controls on the video. The clipboard button needs permission on localhost or HTTPS. Manual paste works without that permission.

## Local setup

Use Node.js 22.12+ and npm. Development was tested with Node 24.14.1. From the folder containing package.json, run

```sh
npm install
npm run dev
```

Open the local address printed by Vite. To test production output, run

```sh
npm run build
npm run preview
```

Vite writes static files to `dist`. The npm override uses Rollup's WebAssembly package because Windows Application Control blocked the native module on the development machine. Keep package-lock.json in version control.

## Try a link

| Source | Example |
| --- | --- |
| MP4 | https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4 |
| WebM | https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.webm |
| HLS | https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8 |
| DASH | https://dash.akamaized.net/akamai/bbb_30fps/bbb_30fps.mpd |
| YouTube | https://www.youtube.com/watch?v=M7lc1UVf-VE |
| Vimeo | https://vimeo.com/76979871 |

Other supported patterns include `https://youtube.com/shorts/VIDEO_ID`, `https://youtube.com/live/VIDEO_ID`, `https://youtu.be/VIDEO_ID` and `https://drive.google.com/file/d/FILE_ID/view`. Replace placeholders with IDs of accessible videos. A YouTube live link can also point to a replay.

## How it works

- `src/utils/detectVideoType.js` validates HTTPS links and constructs trusted embed addresses. Auto Detect checks the pathname and tries a HEAD request for unknown links with a 2.2 second deadline. A recognized manifest MIME type selects HLS or DASH. Otherwise the browser attempts native playback even if HEAD fails. Select Direct Video to skip the probe. Signed media URLs retain their original query strings.
- `src/components/VideoPlayer.jsx` owns the playback session. `src/utils/mediaPlayer.js` handles HTML video (including OGG, MOV, M4V and cloud objects), HLS and DASH. `src/utils/embedPlayer.js` loads the official YouTube or Vimeo API on demand and uses Drive preview for shared files. Ordinary web pages cannot be extracted.
- HLS.js and DASH.js load on demand for .m3u8 and .mpd. Native HLS is the fallback when HLS.js lacks browser support. Multiple renditions expose a quality selector with Auto as the default. Changing sources unmounts the previous player and releases its engine and media.
- Native and provider controls govern captions, speed, seeking, picture-in-picture and fullscreen. Availability depends on tracks, browser, device and provider. HLS.js exposes alternate audio when available. Live status relies on media metadata. Provider live status can remain unknown.
- `src/App.jsx` manages theme, form and playback state. History is off by default. Enabling it records up to ten distinct canonical YouTube and Vimeo links when submitted, even if a provider subsequently refuses playback. Direct links, Drive links and unlisted Vimeo hashes are excluded to avoid retaining access credentials. Turning history off clears entries. Settings and history use this browser's local storage.
- No application server, account, API key or environment configuration is needed. The browser contacts media providers directly. Use only links you have permission to play.

## Troubleshooting

Check the original link in a separate tab. A missing file, expired signature, private video, unsupported codec or cross-origin restriction may produce the same browser error. Adaptive manifests and their segments need appropriate CORS permissions. Ask the media owner for an accessible compatible link. StreamHub cannot bypass DRM, login, paywalls or embedding restrictions. RTMP and RTSP are unsupported.

Expand Test Videos to compare a public sample with your link. Select a player type and press Play to override detection. Provider links always require the matching official player. Loading or buffering for 25 continuous seconds ends the attempt. Retry Playback starts a new session. Expired links require a fresh URL.

Expand Playback diagnostics for engine, status and error information. Copy Error Details includes only diagnostic fields. Browser network tools may still contain credentials, so avoid sharing raw network logs.

YouTube and Vimeo report playback through their APIs. Drive only reports that the preview frame loaded, even for a missing file. Use Open in Google Drive to check permissions. YouTube error 153 can indicate missing referrer information. Serve the app through Vite or HTTPS with the provided referrer policy. The Netlify header cannot grant permission to read external media.

## Deploy on Netlify

1. Commit the project including package-lock.json and netlify.toml to a GitHub repository. Exclude node_modules and dist.
2. In Netlify, add a project by importing an existing repository.
3. Connect GitHub and select the repository and production branch.
4. Use the project root as the base directory. Confirm the build command is `npm run build` and the publish directory is `dist`, as configured in netlify.toml.
5. Deploy and check the build log. Open the assigned HTTPS site and try the sample links. Check that your providers permit the deployed domain.
6. Push future changes to the production branch to trigger another build.

## Verification

- npm install, dev, build and preview succeeded. Vite warns about the two lazy streaming chunks exceeding 500 kB each. They are separate from the initial application bundle.
- Headless Edge on Windows advanced playback for all six public samples. HLS and DASH continued after manual quality changes. YouTube video 6RxBtZgSQDU advanced in development and production preview. Vimeo buffered before playing. Drive URL and resource key conversion and missing-file fallback were checked. No permitted public Drive sample was available.
- Tested rapid switching, replay, fullscreen and mobile emulation. Simulated HTTP failures, invalid media, autoplay blocking, a delayed response, HEAD rejection and YouTube API error codes 2, 5, 100, 101, 150 and 153. The timeout released the player and another video played.
- Checked invalid schemes, provider hostname lookalikes, signed URL preservation, theme preference, opt-in history, clear all and switching sources. Checked 16:9 sizing and horizontal overflow at 320, 390 and 1280 pixels.
- No formal memory profiling, physical mobile device tests, live broadcast tests or Netlify deployment were performed. Recheck browser-specific controls, captions and permissions with your intended sources.
