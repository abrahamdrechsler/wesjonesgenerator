# WJA Generator

An independent procedural architecture experiment inspired by [Andrew Heumann’s Brutalism Generator](https://andrewheumann.com/brutalism-generator/) and the work of [Wes Jones](https://jonespartners.com/text.html).

[Project story](https://abedrechsler.com/projects/wesjonesgenerator/) · [Open the generator](https://abedrechsler.com/wesjonesgenerator) · [Component library](https://abedrechsler.com/wesjonesgenerator?library=1)

The generator builds each model in the browser with Three.js. The drawing combines a 3D mesh, visible edges, projected shadows, registration guides, a color field and numbered leaders.

## Run locally

Use Node 24 or newer, npm and a browser with WebGL 2.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Production builds use `npm run build` followed by `npm run preview`. Keep the server on loopback. Public hosts show only the generator. Reference is an experimental mode available on localhost and loopback addresses.

## Generator

Choose a **Program** to constrain the next drawing, or leave it on **Any program** to move from single shelters to housing, industrial plant, civic buildings, towers and open factory lines. **New form**, Space and Tab (when the page has focus) each pick a new seed. The arrows revisit the session history and step to adjacent seeds at its ends. Click the seed to type one in. A seed is a recipe, so the same seed and program always produce the same structure in this version.

The style picker shows both families together. Turn on **Random style on new form** to draw a different style every time you use New form, Space or Tab. Picking a swatch turns Random off. History keeps each drawing’s actual style. **Wes Jones** has nine treatments. **Diagram** has six, with numbered callouts enabled by default. Press D to toggle between the most recently used styles. Both families are also available for Reference. Old `?diagrams` links open the generator in Powder blue.

**Explode** separates the roof, floors, wall panels and equipment along registration lines. **Deploy** moves working parts such as folding screens and overhead cranes. Press Play beside Deploy to cycle between 0% and 100%. Pause or move the slider to hold the mechanism at a chosen position. The current position is saved in the drawing link when you pause. Drag to orbit at a fixed scale. Shift-drag to pan and scroll or pinch to zoom. Double-click or press 0 to reset. L toggles callouts. The plan cuts through the primary floor. The section finds a plane through occupied wings and follows the camera as you orbit.

**Inspect** a part by clicking or tapping it. A two-digit keynote follows that point on the part through orbit, Deploy and Explode. Click another object to switch, or click empty canvas to clear. The inspector shows dimensions along the part’s own axes and the total modeled surface area, including hidden faces. Cylinders use axial length and ducts use centerline length. Dimensions display in feet and areas in square feet. Dimensions assume a metre per model unit and materials are schematic estimates. Linework, shadows and background art are decorative. The inspection is temporary and stays out of exported images.

Open **? → Component library** to search 267 generated part types (280 including local Reference studies) or the parts in the current drawing. **Inspect** highlights the first matching piece in place. **Example** opens a matching drawing and adds it to history. Reference-only parts can be inspected in studies that contain them. The drawing title, notes and dimensions sit directly on the canvas with no background.

See [the consolidated list](COMPONENTS.md) for example links and descriptions. Run `node scripts/catalog.mjs` to regenerate the list and example seeds after changing the generator. Changes to the generator can affect how older seeds look.

**Export** saves a high-resolution PNG, copies the image, or copies the study URL. On iPhone and iPad choose **Save PNG to Photos**, then **Save Image** in the share sheet. If file sharing is unavailable, touch and hold the full-resolution preview. **Download PNG** remains available for Files.

In Generator mode, **Download GIF** saves two full 8-second Deploy cycles beginning at the current deployment. On iPhone and iPad, choose **Export GIF**. When the preview appears, use **Share GIF** to save to Photos or Files, or **Download GIF** to download the file. Canceling Share keeps the preview open.

Exported drawings use separate space for the title and key, artwork, and footer. The complete camera view is scaled uniformly within the sheet. Leader lines are clipped to the drawing area. PNG and GIF preserve the visible drawing’s aspect ratio, orbit, pan, zoom, projection and Explode setting at export time. GIFs use a maximum long edge of 1,024 pixels. Generator links store seed, program, preset view, style, deployment and explosion. Free orbit, zoom, labels and session history are temporary.

### How the drawings are built

The seed drives a deterministic generator in the browser. A branching plan places wings on clear footprints, reserves a landing and routes transfer bridges. Each wing can change its bay divisions, height, section, cladding, roof and moving mechanism. An open production line can use a press and conveyor, rotary machining table, inclined belt elevator or mobile welding portals. The model builder resolves these decisions into actual mesh geometry before projection. No AI service is needed to generate a form.

These are speculative drawings. The footprint tests leave room for the main masses, but cantilevers, equipment and circulation can intersect. The generator does not solve structure, egress or accessible routes.

### Drawing references

- [Andrew Heumann’s generator](https://andrewheumann.com/brutalism-generator/) informed the seed navigation and multiple projections of a single structure.
- [Package Building](https://www.jonespartners.com/PROcon_packagebuilding.pdf) informed the use of repeated bays and fold-out parts. [MOMO/Redondo](https://www.jonespartners.com/momoredo/) and the [Rooftop Dwelling Unit](https://www.jonespartners.com/rooftopdwellingunit/) suggested treating rails and movable rooms as primary parts of the architecture.
- [Yokohama](https://www.jonespartners.com/yokohama/) suggested large open frames and deep trusses. The [High Sierra cabins](https://www.jpa-archive.info/#highsierracabin) informed the landscape screen and ochre ground. The [Alameda publication](https://oroeditions.com/product/alameda) inspired the cyan print with yellow equipment.

The app draws its own geometry and landscapes. It includes no reproduction of the reference images.

### Additional drawing studies

- [Queensland Gallery of Modern Art](https://www.jonespartners.com/qgma/) inspired the white line drawings with hatched circular trees.
- [The Golden Plate](https://www.jonespartners.com/goldenplate/) informed the orange steel and the contrast with its civic setting. The printed skyline and plaza are a procedural interpretation of San Francisco.
- [Time Square](https://www.jpa-archive.info/#time-square) inspired the red graphic accents, high-contrast street walls and figures.
- [Rene Dubois Bioshelter](https://www.jpa-archive.info/#dubois) informed the transparent study of overlapping structure and glazing.

## From reference (local only)

Use a description, a building name or up to five JPEG, PNG or WebP photos. The result is a schematic interpretation with estimated dimensions. Section uses a clipping plane, and plan is a top projection.

**Instant study** runs locally in the browser. It combines words such as “two-story”, “glazed”, “stilt”, “gable” and “side wing” with rough photo proportions, horizontal edges and roof silhouettes. It includes simplified studies of Fallingwater and Farnsworth House. It does not identify arbitrary buildings or reconstruct a measured model. Unobstructed, straight-on photographs against a simple sky work best.

**Research with Codex** requires a signed-in Codex CLI on the server's PATH and uses your account. That button submits the text and resized photos to Codex and permits live web search. The server invokes the CLI in an ephemeral, read-only session, validates the structured result and removes its temporary image files. Source links appear when returned by the model. Confirm the identity and dimensions of a real building independently.

## Portfolio build

Run `npm run build:portfolio` to build the generator at `/wesjonesgenerator`, its project story at `/projects/wesjonesgenerator/`, and associated static assets in `portfolio-dist/`. Merge its contents into the existing portfolio release at the site root. The regular `npm run build` produces the standalone version in `dist/`.

### New form counter

On abedrechsler.com the **New form** button sends a same-origin POST with no body or cookies. The counter groups activations by a keyed code derived from the connecting IP. Each row holds one code and its running click count. No raw IPs, seeds or individual event histories are saved by this counter. Shared and changing network addresses make this an approximate measure of engagement. Page views, history arrows, Random seed and global shortcuts do not increment it. The generator still works offline or when the request is blocked.

The portfolio Worker re-exports `WjaClicks` from `worker/counter.mjs`, binds it as `WJA_CLICKS` with a SQLite class migration, and routes `/wesjonesgenerator/new-form` to `countNewForm` in `worker/new-form.mjs`. Preserve the binding and object name across deployments. The [private dashboard](https://abedrechsler.com/wesjonesgenerator/stats) reports lifetime counts and ranks address codes. The Worker routes the stats path and its subpaths to `stats` in `worker/stats.mjs` before static assets. Only an approved browser can trigger the report query. The stats page sets its own secure, HTTP-only browser cookie. Clearing website data or reaching 180 days requires fresh approval.

To approve a browser, open the dashboard on a device you control. Use **Copy ID** and set the Worker secret `WJA_STATS_DEVICE` to that 24-character uppercase public fingerprint via `wrangler secret put WJA_STATS_DEVICE` in the portfolio Worker directory. Approve only IDs you have verified on your own device. Never copy the cookie. Replacing the fingerprint revokes the previous browser. Removing the secret locks the dashboard. Keep the same Durable Object binding when updating the Worker.

For direct inspection in [Cloudflare Data Studio](https://developers.cloudflare.com/durable-objects/observability/data-studio/), open the `new-form` object and run

```sql
SELECT visitor, clicks FROM new_form_clicks ORDER BY clicks DESC;
SELECT COUNT(*) AS distinct_ips, COALESCE(SUM(clicks), 0) AS total_clicks FROM new_form_clicks;
```

## Checks

```sh
npm test
npm run test:browser
npm run test:public
npm run build
```

The browser tests default to Google Chrome on macOS. Set CHROME_PATH to select another Chromium executable. The test server uses a fixture in place of the Codex CLI, exercises uploads and exports, and writes screenshots under .test-output.
