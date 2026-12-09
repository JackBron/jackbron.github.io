# jackbron.github.io

Static site served by GitHub Pages at <https://jackbron.github.io>.

## Layout

| Path | What it is |
|---|---|
| `index.html` | Landing page / project index. Plain HTML, no build step, no dependencies. |
| `line-studio/index.html` | Line Studio — single-file cooking-mode app. Deployed copy. |
| `protoboard-studio/` | Protoboard Studio — stripboard layout designer. Deployed copy. |
| `christmas/` | Christmas party RSVP, potluck and Secret Santa. Static page plus a Cloudflare Worker in `christmas/worker/`. |
| `glowline-studio/` | Glowline Studio — faux neon sign / routing-channel designer. Web port of the PySide6 desktop app; `hershey-fonts.js` is its font data. |
| `recipes/` | The Recipe Box — scanned recipe cards with a rotating viewer, front/back flipping, search, and a local catalog editor. See `recipes/README.md`. |

Nothing here is built. Every page is hand-written HTML/CSS/JS served as-is, so
editing a file and pushing is the whole deploy. The one exception is the
Christmas party's API, a Cloudflare Worker deployed separately with `wrangler`.

## Adding a project

Copy the marked `<li class="project">` block in `index.html`. Each entry takes an
index number, a name, a status chip, a description and a tag list. Index numbers
are cosmetic but are kept contiguous, so renumber the entries below one you
remove.

**Status chips are hand-edited — nothing sets them automatically.** The chip is
one class in `index.html` and only changes colour:

```html
<span class="status wip">wip</span>     <!-- amber -->
<span class="status live">live</span>   <!-- green, the same dim green as the body text -->
```

The convention used here: **wip** means the page is published and reachable but
still changing under you, or has a known rough edge worth warning a visitor
about. **live** means it does what its description claims, on a phone as well as
a desktop, and you would not apologise before handing someone the link. Moving a
project from `wip` to `live` is a deliberate edit to `index.html`, usually in the
same commit that fixes the last thing you were embarrassed about.

## Home button

Every app links back to the index from its own header, so a visitor is never
stranded one level deep. The markup is a small inline house glyph plus an
`Index` label, styled to match whatever bar it sits in:

| Page | Lives in | Href |
|---|---|---|
| `line-studio/` | the `.rail`, after the theme toggle | `../` |
| `protoboard-studio/` | `.menubar-right`, after Save | `../` |
| `choicer-party/` | `.bar-right`, after Leave | `../` |
| `choicer-party/test/` | `.bar-right`, beside "Back to the booth" | `../../` |
| `christmas/` | `.hero-top`, top right of the green header | `../` |
| `christmas/admin/` | `.hero-top`, after Sign out | `../../` |
| `glowline-studio/` | header, last item after Export | `../` |

The icon is inline SVG rather than a glyph or a font so it renders identically
everywhere. Two of these apps are deployed copies — see the sections below — so
the same edit has to land in the source of truth or the next deploy reverts it.

## Updating Line Studio

The app's source of truth lives outside the published tree in `Cooking_Mode/`
(gitignored, along with the recipe JSON and PDFs — that folder holds third-party
recipe content and is deliberately not published). To ship a new revision:

```
python tools/deploy-line-studio.py                  # newest revision found
python tools/deploy-line-studio.py <path-to-html>   # a specific file
```

**Do not just `cp` the file.** The published copy is not byte-identical to the
app: it carries a "back to the project index" link in the rail that has no place
in the standalone file you open from disk. A plain copy deletes that link, and
nothing visibly breaks — you just quietly lose the way back to the index. The
script re-applies the patch on every deploy and is idempotent; it aborts loudly
if the app's markup moves out from under it rather than producing a half-patched
page.

The revision string stays visible in the app's status bar, bottom right.

### Save to Google Drive

`line-studio/drive.js` adds a **Save to Drive** button to the rail. It uploads
the cookbook and week plan — the same payload `File ▸ Export cookbook` writes —
straight to Drive, updating the same file in place rather than accumulating
copies.

There is no *import* counterpart on purpose: on iOS the existing **Choose
files** button already opens the Files app with Drive in it, so importing was
redundant. Saving is the direction with no built-in shortcut.

It is a separate file, not part of the app: it reaches the app only through the
globals its top-level script already exposes (`save`, `say`), so a new revision
never has to be merged with it. The deploy script injects the `<script>` tag.

Needs one Google Cloud OAuth client ID — see
[`line-studio/DRIVE-SETUP.md`](line-studio/DRIVE-SETUP.md). No API key: that was
only needed by the file Picker, which saving does not use. Until the ID is
filled in, the button says so and does nothing else.

Scope is `drive.file`, so the app can only ever touch files it created itself —
non-sensitive, and out of Google's restricted-scope verification review. OAuth
origins cannot be `file://`, so the button hides itself when the page is not
served over http(s); the from-disk copy is unaffected either way, being the
unpatched `line_studio_rNN.html` with no script tag at all.

## Updating Protoboard Studio

Source of truth is the working copy at `Python Scripts/Protoboard_Studio`. The
deployed copy is a straight file copy — every path in it is relative and the
scripts are classic (non-module), so it runs unchanged from a subpath:

```
cp -r <source>/index.html <source>/css <source>/js <source>/parts protoboard-studio/
```

Its `localStorage` keys are all namespaced `pbstudio.*`, so they do not collide
with the other apps now sharing the `jackbron.github.io` origin.

## Glowline Studio (`glowline-studio/`)

A browser port of `glowline_studio_V2p1.py` (PySide6 + numpy + ezdxf), kept
outside this repo. This is not a deployed copy: the web version is its own
source of truth and is edited in place. Two files:

- `index.html` holds the whole app.
- `hershey-fonts.js` is the public-domain Hershey stroke data for the text
  tool. It is loaded lazily the first time someone adds text. It was generated
  from the `Hershey-Fonts` pip package. Each glyph is the package's own encoding
  (`chr(v+82)` pairs, `" R"` lifts the pen) behind a left/right side pair.

The geometry (centripetal Catmull-Rom, 0.5 mm arc-length resampling,
3-point curvature, masked Laplacian fairing to the minimum bend radius, channel
offsets) is a line-for-line port. On the same control points it reproduces the
desktop app's lengths to 0.01 mm and its sample counts exactly. Projects use the
desktop app's `.glowline.json` schema (scene in mm, y down), so files open in
either app. The web version adds `data_url` to embed the reference image and a
few extra settings keys, and the desktop app ignores both.

Changes from the desktop app:

- **Clearance check.** Flags channels that cross, or that run side by side with
  less than the minimum wall between them. Joints don't count: a stroke ending
  into another (T), strokes meeting at an angle (V), a letter whose ends meet
  (o).
- **Trace.** Area-averaged downscale, Otsu "Auto" threshold, transparent pixels
  read as background, corner spurs pruned, and strokes joined straight through
  junctions, so a T traces as two paths, not three.
- **Fixes.** A bend crossing a closed loop's seam is counted once, not twice.
  Double-click insertion picks the segment from the drawn curve. Keyboard
  shortcuts no longer fire while you type in a field. Text strokes whose ends
  meet become closed loops.
- **Additions.** Click the first point to close a loop while drawing.
  Width/colour edits apply to every selected path. Arrow-key nudging. Autosave
  (`glowline.autosave.v1` in localStorage). Real-size SVG cut file next to DXF
  and PNG. The length report adds feed allowance, cut-increment rounding, a
  power estimate and CSV.
- **Straighten** (S) has three modes: nearly-straight runs within a tolerance
  (cleans up traced wobble but keeps curves), every segment, and end to end.
  Each run is fitted by least squares. Points at a run's end that already bend
  toward the next curve are handed back to that curve. The run becomes two
  points joined by a *straight segment*: the path's `straight` array lists
  segment indices (point `i` to `i+1`; on a loop the last index is the closing
  segment). The spline draws those as lines and starts the curve beside each
  one along the line's direction. That pinned-tangent segment is the same
  centripetal segment, written in Hermite form. The result is a clean line
  into a curve, which plain Catmull-Rom can't do: its tangent at the line's
  last point always tilts toward the curve, so the line dipped the other way
  just before the junction. Corners between two lines are left sharp for the
  fairing to round. Inserting a point on a straight segment keeps it on the
  line, and running Straighten again changes nothing. The desktop app ignores
  `straight`, so it draws those segments as ordinary curves.
- **Scaling**: the selection box has corner and edge handles (Shift frees the
  proportions, Alt scales from the center), and the panel takes typed W x H.
  Only control points scale, so tube width and bend radius stay physical. The
  typed size is the outline size, solved on the centerlines so the tube's own
  width is accounted for.
- **Font labels** now say which Hershey fonts are single-stroke. `scriptc`,
  `futuram` and `timesr` draw thick parts as two parallel lines, so each
  becomes two tubes.

DXF is written by hand as R12 (`AC1009`, `POLYLINE`/`VERTEX`) with
`$INSUNITS = 4`. The layers match the desktop app: `CHANNEL_<w>MM`,
`CENTERLINE_<w>MM` and `BLANK`. Y is flipped to DXF's y-up.

## Choicer Party (`choicer-party/`)

A browser dubbing booth for Choicer Voicer packages, solo or as a party game:
the host loads a package, opens a room, friends join on their phones with a
four-letter code, each gets a character, records their lines, and the room
plays the finished dub back in sync. Vanilla ES modules, no build. Needs
`http(s)://` (the AudioWorklet will not load from `file://`).

```
choicer-party/
  index.html                  markup: loader (+resume card), lobby, booth
  css/party.css               the booth
  js/ini.js                   Godot ConfigFile card parser (lenient numbers/arrays)
  js/zip.js                   zip reader on DecompressionStream, no library
  js/wav.js                   WAV header walk + 16-bit encoder
  js/package.js               folder / zip / drop / URL -> package model (both layouts); wire summary
  js/pcm-capture.worklet.js   AudioWorklet: sample-accurate mic capture, streams chunks
  js/recorder.js              shared AudioContext: mic, takes, playback; autoplay unlock
  js/waveform.js              layered peaks + playhead on a canvas, live-growing layer
  js/mixer.js                 OfflineAudioContext mixdown, backing track, autoGain, normalize
  js/video.js                 clip playback: native <video>, else ogv.js (Theora); seek/frameSource
  js/room.js                  Trystero room, wire format, image shrinking, dealing (lazy-loaded)
  js/store.js                 IndexedDB: session record, takes, package files; per-tab clientId
  js/qr.js                    QR code for the join link (qrcode-generator from cdnjs, lazy)
  js/export.js                canvas + MediaRecorder video export with burned-in captions
  js/app.js                   UI wiring for solo / host / player
  test/index.html, tests.js   unit tests + package validator (same modules as the booth)
```

**Package format.** Two layouts exist, both flat folders, both accepted:

*Native* (what the game itself writes; the "Woody and Buzz Argue" pack):
`_pack_info.ini` (title, icon, authors, `readme`, `preselected_dub_characters`),
one `NN_character.txt` card per line (Godot ConfigFile: `caption`, `image`,
`dub_timestamps`, `dub_characters`) with a matching `NN_character.mp3`, one
`character.png` shared by all of that character's cards, `_backing_track.mp3`
(music and effects with the voices removed) and `dub_video.ogv`. Line numbers
are *per character*, so `05_woody` at 33 s comes before `05_buzz` at 35 s: lines
are ordered by timestamp, never by filename.

*Export* (from converter tools; the "Kanye Gaga Rant" pack): `_pack_info.ini`,
one `NNN_line_NN.ini` / `.png` / `.wav` triple per line, a `dub_markers.json`
index with start/end times, `dub_video.ogv`, no backing track.

`package.js` treats cards as the source of truth in both: any `.ini`/`.txt`
card, any audio next to it (`.wav` reads its header for the duration, anything
else is decoded once with an `OfflineAudioContext` and the buffer kept), any
image (`image=` in the card, else `stem.png`). Godot writes numbers with a
leading zero (`[05.865]`), which JSON rejects, so `ini.js` has a lenient pass
for arrays and scalars. When a backing track exists it goes under the takes in
the mix (at 0.8) and is sent to every player so their local mix matches.

**The video is Theora, and no browser decodes Theora any more.** Chrome and
Edge removed it in 2024, Firefox 130 followed, Safari never had it. Worse,
`canPlayType('video/ogg')` still answers "maybe" because the Vorbis audio track
is fine, so a naive `<video>` plays sound over a black picture. `video.js`
probes the codec, checks `videoWidth` after metadata, and otherwise loads
[ogv.js](https://github.com/bvibber/ogv.js) 1.9.0 from jsDelivr, a JS/wasm
Theora decoder that renders to a canvas and mimics the media-element API. It
plays the 1080p example fine and seeks from a `blob:` URL. Players' phones
never get the video; they see a slideshow of the line frames.

**Packages are never committed.** They contain the clip itself. The host reads
them from disk (folder pick, drag-drop, or `.zip`) or from any URL serving the
folder with CORS; `?pkg=<base-url>` loads one on open, which is how it is
tested locally. A static host has no directory listing, so a URL pack needs
either an `index.json` (a JSON array of its file names) or, for export packs,
the `dub_markers.json`. Players receive only the images, the backing track and
the audio of their own lines, over WebRTC.

**Identity and persistence.** People are identified by a `clientId` kept in
`sessionStorage` (per tab, survives reload) and mirrored into the saved
session record, never by the transport's per-load peer id. Assignments are
keyed by client id, so a refreshed player says hello again and gets the same
lines. Takes go into IndexedDB the moment they are saved, on every device; the
host also stores the package files. The loader shows a **Resume** card when a
session exists: a host resumes the same room code, players reconnect on their
own (a `roster` from a new peer with the known `hostClientId` is accepted, and
the player resends its own takes to the new host); a player resumes and gets
their takes back when the roster arrives. Session records are keyed per client
id, so a host testing with a second tab in the same browser does not clobber
its own record; stale records older than a week are pruned.

**Phases and rules.** `lobby` -> `record` -> `final`. The host's **Finalize**
(a confirmation, warning about unrecorded lines) locks every booth: no
recording, nudging or deleting, `take`/`progress` messages are ignored by all
peers, and the host's transport (play/pause/seek) drives everyone's playback.
**Unlock** returns to `record`. Room rules set in the lobby and fixed at Start:
*one take per line* (Record disables after a take, delete is off, and peers
ignore a second take from the same performer) and *performers may nudge*.
Mid-session the host can **Manage parts**: the assignment table stays live in
`record`, a change sends the new performer the line audio, and people who left
still show as holders until their lines are handed on.

**Transport.** Images are re-encoded to JPEG (<=640 px) once per shared
character image before sending. Players count what they are missing and send a
`need` (frames / line ids / backing) after 12 s, repeating until complete;
there is a manual "Resend my files" too. `room.js` wraps every send and handler
in try/catch and reports through `onError`; the header shows how many
signalling relays are open.

**Playback and export.** The dub has play/pause, a scrubber and a time
readout. Positions are mix seconds; `play {at, from}` / `stop {pos}` carry them
to the room when the host's "Everyone hears this" is on (forced on in
`final`). **Export video** composites the decoded clip (or the frame slideshow)
plus burned-in captions on a canvas at up to 1280 px, feeds it and the mix
into `MediaRecorder`, and saves MP4 (H.264/AAC) where supported, else WebM. It
runs in real time, shows progress, and can be cancelled. A 24 s clip came out
as 1.8 MB of MP4 in Chromium.

**Navigation.** Performers open on their first unrecorded line and, after a
take lands on the line they are viewing, move to their next unrecorded line;
non-performers follow the script. "Only mine" filters the list. The booth
shows a green banner when every assigned line is in (host: Finalize & play),
or when your own lines are done and others are still recording.

**Package tester** (`choicer-party/test/`): unit tests for the card parser,
zip reader, both package layouts, summary round trip, dealing, take codec,
image shrinking, autoGain/normalize, mixdown placement and the store, plus a
validator that loads a real pack and lists per-line warnings (missing image,
same-character overlaps, ends after the backing track, multi-speaker cards)
and unreferenced files.

**Rooms** run on [Trystero](https://github.com/dmotz/trystero) 0.25 (pinned,
from jsDelivr): peers meet through public Nostr relays, then talk directly over
WebRTC data channels. Nothing is hosted by us. The host is authoritative:

| action | from | to | payload |
|---|---|---|---|
| `hello` | player | host | `{name}` on peer join |
| `roster` | host | all | host id/name, players, `assignments` (lineId -> peerId), phase |
| `pack` | host | all | package summary without blobs |
| `frame` | host | all | image bytes, metadata `{lineId}`; a shared character image is sent once and fanned out by the receiver |
| `audio` | host | the line's performer | original line audio, metadata `{lineId}` |
| `backing` | host | all | backing track bytes |
| `take` | anyone | all | Int16 mono PCM, metadata `{lineId, sampleRate, offset, by, ...}` |
| `progress` | performer | all | `{lineId, status:'deleted'}` |
| `clock` | player <-> host | | NTP-style offset estimate, best of six round trips |
| `play` / `stop` | host | all | `{at}` in the host's `performance.now()` clock |

Every peer holds every take, so every peer renders the same mix locally; the
host's `play {at}` is converted through the measured clock offset into a local
`AudioContext` start time. Two tabs on one machine started within 1 ms of each
other. Character dealing: with at least as many characters as performers, whole
characters go round-robin; with more performers than characters (a one-voice
pack at a party), lines go round-robin. The host can override per line.

Trystero 0.25 API notes, since they bit: `makeAction` returns
`{send, onMessage, onReceiveProgress}` where the two handlers are *assigned*,
not called; `onPeerJoin`/`onPeerLeave` are assigned the same way; callbacks
receive `(data, {peerId, metadata})`. `room.js` normalises all of that.

**Timing.** Capture and the playhead run on one `AudioContext` clock: the
worklet is told the exact start frame of the take, so a recording lines up
with the line to the sample rather than with `MediaRecorder`'s variable start
latency. The worklet also streams ~1024-frame chunks back while recording so
the take draws itself under the original as it is performed. Each take carries
an `offset` the performer can nudge; samples are never resampled or trimmed,
the offset is applied at mix time and travels with the take.

**Mixdown** is an `OfflineAudioContext` render with every take placed at its
line's start. It is deterministic, which is what lets every peer render the
same mix from the same takes. Each take also carries a `gain` set when it is
saved (`autoGain`: peak to -1.4 dBFS, between x0.5 and x8) because phones
record quietly; it travels with the take and is applied at mix and preview
time, never to the samples. The rendered mix is then peak-normalised both
ways, so overlapping levelled takes cannot clip on the way out.

**Autoplay policy.** Three rules, learned the hard way on a Firefox host and
a phone. (1) Decoding never touches the live `AudioContext`: Firefox holds
back `decodeAudioData` on a context that is not yet allowed to start, so the
waveform would wait for the first Record. Line audio is decoded through an
`OfflineAudioContext`, which the policy does not cover. (2) The live context
is only ever created inside a user gesture (`Recorder.unlock()`, called from
every button handler and from a page-wide first-interaction listener on
`pointerdown`/`mousedown`/`touchend`/`click`/`keydown`), because a context
created during activation starts everywhere, while `resume()` on one created
earlier is refused by some browsers. Nothing awaits `resume()`. (3) On iOS a
silent `<audio>` element is played once on the first gesture so WebKit leaves
the silent-switch-muted session; Web Audio is otherwise inaudible with the
ringer switched off. If a browser still refuses, the status bar says so.

**Microphone.** Browser voice processing (echo cancellation, noise suppression,
automatic gain) is left at the browser defaults; turning it off made Android
phones record almost silently. A picker in the booth lists input devices (labels
appear once permission has been granted) so a paired headset mic can be
spotted and switched.

**Follow along.** A room reads the script in order: everyone opens on the first
line nobody has recorded, and when a take lands on the line you are looking at,
you move to the next line a beat and a half later (a checkbox in the booth turns
this off). Navigating by hand or starting a take cancels the pending move.

Not yet: an onboarding explainer and demo pack, a host hand-off (the host's
package lives only on the host), and the two autoplay-policy edge cases that
are still being chased on Firefox and phones (waveform before the first Record,
sound before the mic permission).

## Christmas party (`christmas/`)

An RSVP page for one party in two rounds. First guests rank the dates they can
make, claim a potluck dish from a list that updates live, and say whether
they're in the Secret Santa, ideally before the **RSVP by** deadline counting
down in the header. Once the host has a headcount they press **Draw names** on
`christmas/admin/` and share the Secret Santa link. Nothing is sent
automatically. The admin page shows everything except who drew whom.

```
christmas/
  index.html            guest RSVP page
  santa/index.html      Secret Santa page: pick your name, open your box
  admin/index.html      host dashboard
  css/christmas.css     all three pages; light and dark, phone first
  js/api.js             Worker URL (API_DEFAULT), fetch helper, formatting, icons,
                        the RSVP countdown, the header lights and tree
  js/guest.js           code → pick your name → rank dates → potluck → Secret Santa → home
  js/santa.js           the name list and the reveal
  js/admin.js           tabs: overview, dates, potluck, guests, Secret Santa, settings
  worker/               Cloudflare Worker + Durable Object — the only place data lives
    src/index.js        CORS, forwards /api/* to the single Party object
    src/party.js        state, routes, the ranked-choice count, the draw
    src/util.js         hashing, signing, shuffling
    wrangler.toml       vars and the Durable Object binding
```

**How guests get in.** The host sets one party code and adds every guest by
name. A guest types the code and taps their name, on as many phones or browsers
as they like. The Worker hands back the guest's id signed with
`ADMIN_PASSWORD`, which the page keeps in `localStorage`. **Sign out** at the
bottom of the RSVP page lets someone else use the same device.

**Ranking the dates.** Guests tap dates in order of preference and can leave
out any they can't make, or say none work. The admin **Dates** tab counts the
ballots by instant runoff: each ballot counts for its highest-ranked date still
in the running, and the date with the fewest drops out until one has more than
half. Ties go to the date ranked higher overall, then the earlier date. The
rounds are shown so the result can be checked. Setting a date is still the
host's call.

**RSVP by.** An optional deadline in **Settings**. The RSVP page shows it as a
tag with a live countdown in the header corner. It's a reminder only: RSVPs
stay open after it passes.

**Opening your box.** It's an honor system. The RSVP page never shows a match;
guests who opt in are told the host will share the Secret Santa link once names
are drawn. After the draw, the admin **Secret Santa** tab has the message to
**Copy** or **Text**. `/christmas/santa/` lists everyone in the draw; a guest
taps their name and gets a box with their name across the top in big letters,
then taps it to see who they're buying for. The page remembers the pick, and a
phone already signed in on the RSVP page starts on that guest's box.

**Gift numbers.** The draw also gives every participant a random number from 1
up. Each Santa sees their person's number and writes it on the gift instead of
a name, and sees their own number so they know which gift is theirs. The host
sees the numbers in the **Secret Santa** tab.

**Why one Durable Object.** All state is one JSON document in one SQLite-backed
Durable Object, and the object handles one request at a time. That is what
makes the potluck safe — two guests tapping the last pie at the same moment get
one yes and one "no longer available". KV would have let both win.

**Keeping the host blind.** The admin view is built field by field with no path
to the pairs. But anyone with the Secret Santa link, the host included, can tap
any name, so the guarantee is "nothing shows you", not "you can't look".

**The draw.** Everyone who has responded and opted in goes into one shuffled
gift chain (A→B→C→…→A, so no two people just swap), with nobody drawing someone
in their own **household**. If households make a chain impossible it falls back
to any valid assignment, and failing that reports the problem. It needs at
least 3 people. Guests who haven't responded are left out, and so is anyone who
answered the date poll without ranking the date the host set; the admin page
names them and says why, and adding the date to their ranking puts them back.
Guests can opt out from their RSVP page until names are drawn. **Cancel draw**
discards every match and gift number so the host can draw again.

### Setting it up

Needs a free Cloudflare account. From `christmas/worker/`:

> In Windows PowerShell, `npm` and `npx` fail with "running scripts is disabled
> on this system". Type `npm.cmd` and `npx.cmd` instead, or run the commands from
> Command Prompt or Git Bash.

```bash
npm install
npx wrangler login
npx wrangler secret put ADMIN_PASSWORD
npx wrangler deploy
```

Run `deploy` from `christmas/worker/`, not `christmas/`. From the wrong folder
wrangler offers to publish the page's files as a Worker instead. `deploy`
prints the Worker URL (`https://christmas.<you>.workers.dev`). Paste it into
`API_DEFAULT` at the top of `christmas/js/api.js`, bump the `?v=` on the script
tags, and push. Then open `/christmas/admin/`, set a party code in
**Settings**, and add guests, dates and dishes.

Changing `ADMIN_PASSWORD` signs every guest out; they just pick their name
again. If the site moves off `jackbron.github.io`, update `ALLOWED_ORIGINS` in
`wrangler.toml` and redeploy.

### Running it locally

```bash
cd christmas/worker
cp .dev.vars.example .dev.vars      # ADMIN_PASSWORD
npx wrangler dev --port 8787
```

Serve the repo on port 4173 (the `landing` launch config) and open
`http://localhost:4173/christmas/?api=http://127.0.0.1:8787` once — the
override sticks in `localStorage` until `?api=default`.

**Next year:** Settings ▸ Start over ▸ Reset wipes the party.
