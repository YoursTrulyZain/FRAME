# FRAME desktop build

Open **Appearance** in the sidebar to preview eight accent presets or choose a custom color. Turn on **AMOLED mode** for pure black app backgrounds with any accent. Videos, artwork and external websites keep their own colors. Save applies both choices to this PC. Reset previews the standard dark theme and lime accent. Dark accent shades are lightened for readability. The Windows icon stays pink.

Run dist/Frame.exe with its neighbouring files in place. To rebuild on Windows with .NET 10 SDK, run `dotnet publish Frame -c Release -o dist`. The app uses Windows Desktop Runtime 10 and Microsoft Edge WebView2. No sign-in is needed. App history, preferences and web data live under %LOCALAPPDATA%/FrameDesktop/Profile.

Select Pakistani or search Tamasha House. These six shows use 398 distinct official uploads indexed from [ARY Digital](https://www.youtube.com/@ARYDigitalasia/playlists), including [Tamasha 4](https://www.youtube.com/playlist?list=PLb2aaNHUy_gGzVNwpEjEeTyVOrhQ7POlw) and [Tamasha 5](https://www.youtube.com/playlist?list=PLb2aaNHUy_gFnvw1smmSWWqyrGQtG0E3P). This is a snapshot. Playback uses the [YouTube iframe API](https://developers.google.com/youtube/iframe_api_reference). External browser playback does not sync back. YouTube may display ads or restrict playback.

## Updates

Download [FRAME for Windows x64](https://github.com/YoursTrulyZain/FRAME/releases/latest/download/FRAME-Windows-x64.zip), extract the whole ZIP into a writable folder and run Frame.exe. Install v1.1.1 or newer once to enable checks without signing in. If you created a GitHub token just for FRAME, you can revoke it in GitHub settings.

FRAME checks [public releases](https://github.com/YoursTrulyZain/FRAME/releases/latest) at startup and every six hours. Use **Updates → Check now** for a manual check. **Download update** verifies the asset size, SHA-256 digest and assembly version. Close other copies before choosing **Restart & install**. The installer attempts to restore the originals on a copy or immediate restart failure. Profile data stays in LocalAppData.

## Publishing updates

The Updates panel shows **What’s new** for the latest release before download, during installation preparation and after updating. The release workflow lists commit subjects since the previous stable tag. To replace a technical subject with user-facing changes, add one or more `Release-note:` trailers at the end of the commit message, separated from the subject by a blank line. For example, `Release-note: Resume playback at the last watched episode.` Each trailer becomes a bullet. Keep notes short and use plain text.

Every push to `main` triggers [Release FRAME](https://github.com/YoursTrulyZain/FRAME/actions/workflows/release.yml). Use a feature branch for work that isn't ready to release. The Windows runner builds the self-contained x64 ZIP, checks its assembly version and required files, and runs the updater tests. It publishes a stable release only after GitHub confirms the uploaded ZIP's size and SHA-256 digest.

The workflow increments the highest stable tag's patch number. To start a new minor or major version, set a higher three-part version in `Frame/Frame.csproj` before pushing. The workflow injects the release version during publishing without committing back to the repository. Failed runs can be retried from Actions. A commit already included in the latest tag is skipped.

To build and test locally, run `./packaging/Build-Portable.ps1 -Version 1.2.0 -Output "$PWD/diagnostics/test-build"` in PowerShell 7 with a fresh output directory. Run `dotnet run --project UpdateTests -- --live` to download and verify the latest public ZIP without installing it.

## Desktop controls

**Ad blocking** in the sidebar or the player shield controls [uBlock Origin Lite for Edge](https://github.com/uBlockOrigin/uBOL-home/releases/tag/2026.1214.1444). Filtering starts enabled. The switch applies across FRAME and is saved by the WebView2 profile. Reopen the video after switching. Pop-ups and automatic downloads stay blocked. Browser windows opened outside FRAME use their own settings.

The app unpacks the original Edge release from `uBOL.zip` locally on first use. Its GPLv3 license and build instructions are inside the archive. [Upstream source](https://github.com/gorhill/uBlock/tree/master/platform/mv3). Filter lists ship with this version and are refreshed by updating the bundled package. The desktop test uses local image fixtures on two mapped hostnames to verify that filtering works in both switch positions.

Open **Volume** in the player to adjust gain from −32 to +32 dB, mute, mix to mono or normalize loudness. Use Alt + Shift with ↑ or ↓ for 1 dB steps, U for mute, M for mono and 0 to reset. Start low and increase gradually. The settings follow source and episode changes and reset when FRAME quits. Protected media and some cross-origin streams allow only standard volume. The bundled [Volume Control](https://github.com/Chaython/volumecontrol) audio engine runs locally under the ISC license in `VolumeControl/LICENSE`.

Click FRAME to collapse or expand the sidebar. The details pane overlays the catalogue on narrow windows. Escape dismisses it or returns from playback. Animation follows the Windows reduced-motion setting. Pick for me chooses from all matching pages without starting playback.

The [FMHY video guide](https://fmhy.net/video) informed the addition of episode scores, next-airing dates and subtitle controls. Dates and ratings appear where the catalogue provides them. On Anime, the [sub and dub timetable](https://animeschedule.net/) and [filler directory](https://www.animefillerlist.com/shows) open in your browser. Selected series also have title-specific links.

For a local video or direct browser-compatible link, select Subtitles in the player. Open a UTF-8 .srt or .vtt file and use the quarter-second timing controls. Subtitles stay local and apply for the current session. Third-party embeds use their own controls.

## Browse and filter

In Continue or History, use the × on a row or poster to remove that title. Removing from Continue keeps your history and resume position until you play the title again. Removing from History also clears all episode progress and removes the title from Continue. Both actions preserve your Watchlist and offer Undo for ten seconds.

Use List for sortable columns or Grid for adjustable posters. More filters includes year, duration, original language where indexed, watch status, configured provider and named presets. Saving an existing preset name updates it. Anime and Bollywood combine their local indexes with language-filtered TVmaze suggestions. Discover searches Cinemeta, TVmaze and IMDb suggestions alongside the local index. The latest sort uses release year. Top rated includes IMDb-rated titles and TMDB films with 100 or more votes. Hover ratings for their origin. Critics’ picks is curated.

FRAME v1.2 includes about 99,700 browsable titles, including 6,047 anime entries and 7,456 Hindi films and series. In Discover or Movies, type at least two characters to search another 522,724 films in a compressed archive. The archive returns all exact matches and up to 1,500 partial matches per query. Search by title, original title or IMDb ID. Language tags refer to the original production language. Audio and subtitle tracks depend on the player. See [catalogue attribution](Frame/ui/CATALOGUE-CREDITS.md) for the adapted movie and [TVmaze](https://www.tvmaze.com/api) data.

Drag the empty header area to move FRAME or double-click to maximize and restore. Use **Streaming sites** in the sidebar or **More sites** on a title to browse the directory, filter by category or feature, and star favorites. Open a search field on the selected site and choose **Fill search**, or use **Copy title**. These sites use their own controls and do not synchronize playback progress with FRAME. A dedicated viewer blocks pop-ups, downloads and navigation away from the selected domain. Some sites require redirects, accounts, subscriptions or a particular region and may fail in the viewer.

The directory is a snapshot of HTTPS destinations from [FMHY video](https://fmhy.net/video) and [Indian languages](https://fmhy.net/non-english), plus M4UHDNow and Skyflix. The listed features describe the site as a whole. FRAME does not verify individual streams from the directory. To refresh the snapshot, review the [source lists](https://github.com/fmhy/edit/tree/main/docs), run `node packaging/import-sites.mjs path/to/docs`, and review the resulting sites.json changes.

## Sources and quality

WebView2 loads the app and its media. Pick a title, select an episode and use Source to pin a provider for this session. Press its thumbnail to play immediately. Use Manage direct links to attach the same edition to a movie or individual episode. Links stay in memory. IMDb titles can use VidSrc, AutoEmbed, Nxsha, Screenscape, VidSrc PK, 2Embed, VidAPI and SuperEmbed. A TMDB match adds BingeAPI, VidRock, Stellar, VidLink, VidNest, Vidora, NHD, EmbedWave, VidRift, CineSrc, YapGrid, VidFast and VidZee. VidRift can report its server and stream menus to FRAME. CineSrc server choices appear as the player reports them. ARY entries use their official YouTube uploads. Select Next source to move on if the player stays silent. A failed frame navigation or reported terminal error triggers automatic switching in Auto mode. Server availability and saved progress vary by provider.

Choose Nxsha or BingeAPI to see server preferences. Nxsha reads its movie and TV options from the [public generator](https://nxsha.space/embed), with a local snapshot when offline. [BingeAPI](https://bingeapi.com/docs/) exposes 13 server preferences. Preferences tell a player which server to try first and remain local across sessions. An option in the list does not confirm availability or independent hosting. It remembers a working source for the session and can switch on reported failures. Some external players stay silent on failures. Retry or switch in the player in that case. Source filters indicate configured options. Upstream servers inside third-party players may not be exposed to FRAME. Provider availability, ads, tracks, privacy and progress reporting vary.

FRAME requests quality metadata by title or episode ID from VidSrc as you browse. HD includes 720p, 1080p and 1440p. CAM means a reported camera or telesync release. Unknown means no supported label. Series badges use the best known series quality or the last watched episode. Episode badges are specific to the selected source. Choose a manual label in details to correct a source or choose Auto to remove it. Quality filtering uses cached results plus batches of 48. Use Check next 48 for more results. Playable only uses source listings, ARY entries and history. It cannot guarantee successful playback. Direct media supports browser-compatible files and HTTPS links with an optional alternate URL for the same cut. File progress resumes when reopened. Direct links are not saved.

Ctrl K opens search. Escape goes back. Use the logo to toggle the sidebar. The --test flag runs an online smoke test in a separate profile, plays a muted Tamasha sample and checks direct fallback. It writes result.txt and frame-test.png in the working folder.

The material below records the earlier feasibility study.

# FRAME • Windows 11 feasibility review

[Compare the three designs](review.html) with the arrow keys. The images are visual studies. Titles, rankings, episode counts and availability are illustrative. Only the review controls work.

## Design decision

Start with the cyan home view and use the same typography and accent across all three screens. Use Charts as a list option and Episodes as a resizable panel. Keep the selected title, scroll position and filters when switching views. Use one active chart at a time and sort the actual numeric values. The example artwork shows inconsistent chart ordering.

Show the full catalogue on first launch. Save Playable only locally across sessions and apply it to search and charts. Keep Continue Watching visible when its source fails, with an explicit retry action. Mark an episode playable only after confirming a compatible source for that episode. A poster, a matching ID, a web player loading, or a successful HTTP request alone is insufficient. Show unknown availability separately. Verify English audio and subtitles per episode. Never silently replace an English dub with a subtitled track.

## Playback evidence

[M4UHD sample page](https://m4uhdnow.net/watch-movie-jarhead-2005-9849.html) returned two player hosts in the initial inspection. The main frame used if6.ppzj-youtube.cfd. No stable public integration contract was verified. The backup used vidsrc.sh. [MoviesJoy](https://moviesjoy.bz/home) also describes third-party hosting. This does not establish a shared upstream library or independent redundancy.

[VidSrc documentation](https://vidsrc.sh/vidsrc/docs/) describes an account-free embedded browser player with episode selection, playback events roughly every five seconds, seeking and subtitle preferences. Its mirrors share content. Count them as one provider. No native stream interface was confirmed. A browser player may introduce external ads, cookies and separate local storage. Do not promise native controls, offline privacy, or uninterrupted resume for it. No live title playback or title rights were verified.

[TMDB](https://developer.themoviedb.org/docs/faq) provides catalogue data with attribution and developer credentials. [AniList](https://anilist.gitbook.io/anilist-apiv2-docs/) supplies anime metadata. Neither confirms a playable English track. Match by stable IDs, season, episode and edition. Keep anime absolute numbering and specials explicit. For Bollywood use a curated Hindi cinema category with separate country and language filters.

## Reproduce the Windows test

From the project root with the .NET 10 SDK and Windows Desktop runtime installed, run

    cd probe
    dotnet run

The test uses [WPF MediaPlayer](https://learn.microsoft.com/en-us/dotnet/desktop/wpf/graphics-multimedia/multimedia-overview) and the bundled [MDN CC0 flower sample](https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4). It starts a temporary loopback-only server, plays muted, writes a test timestamp, closes the player, simulates a failed primary, checks the backup and seeks in a fresh player. It makes no external media requests.

| Check | Observed twice |
|---|---|
| Local MP4 | 960 × 540, paused at 1.089 s |
| Unavailable primary | HTTP 503 skipped |
| Backup range request | HTTP 206 |
| Resume from saved position | Reached 2.162 s and 2.159 s after about 1.1 s |

This tests the media clock and video dimensions. It does not verify visible frames, audible sync, a mid-stream outage, a process crash, or independent remote services. The two paths use identical bytes. The test uses WPF because it is installed. [libmpv](https://github.com/mpv-player/mpv-examples/blob/master/libmpv/README.md) remains a candidate for broader track support and has not been benchmarked.

## Before full development

1. Verify two genuinely independent, permitted sources for the same edition. Test one film, a season boundary, an anime episode with each English option and a Hindi film. Record first frame, duration, tracks and seek accuracy.
2. Interrupt an active stream. Retry once, then try a compatible alternative. Preserve progress if all fail. Ask before changing cut or language. Test a cold restart within five seconds of the saved point.
3. Compare native playback with any supported web integration separately. Load web components only on demand. Validate event origin and episode identity before saving progress. Keep history in local SQLite, without tokens or expiring media addresses.
4. Benchmark startup, memory and idle CPU on Windows 11 before committing to the proposed performance budgets.

Proceed with the catalogue and native playback design. Broad account-free playback of commercial releases remains unproven.
