# comfyui-ahx-suite

A suite of ComfyUI custom nodes. They all live in the **ahx** menu category.

## Nodes

### Prompt Style (ahx)

`ahx/prompt` · builds a prompt from a stack of style texts: a medium (photo, CGI, drawing, cartoon…), a lighting, a view angle, a location, a time of day, a season, an era, a color tone and more. Combine as many types as you like, in any order, to get a unique image or video. It works on text only, so the result fits any model that takes a prompt.

- **prompt**: your prompt. Type it in, or plug in the `prompt` output of another node.
- **seed**: picks the `(random)` styles and the `{a|b}` choices inside the styles. It is set to `randomize`, so each run gives a new mix; set it to `fixed` to keep a result you like.
- **The style stack**: one row per style, joined top to bottom.
  - **+ Add style** adds a row. Each row has a **type** (Lighting, Era…) and a **style** from that type, and shows the style text under it as you pick it.
  - The switch next to a row's **×** turns it off without losing it: the row stays in the stack, dimmed, and its text is left out of the prompt until you switch it back on.
  - The style list also offers `(random)`, a random style of that type at each seed, and `(cycle)`, every style of that type in turn, one per run. The row shows which one the next run uses. Each row is random or cycles on its own.
  - **your prompt** is a row too: drag it by its ⠿ grip or use ▲ ▼, like the others, to put styles before or after it, or set its list to **always at top** or **always at bottom** to keep it there while you add and move styles. **×** removes a row.
  - Each block (your prompt or a style) goes on its own line and ends with a period, unless it already ends with punctuation.
- **Last run**: the box at the bottom shows the style text of the last run, one line per style.
- **Outputs**: `prompt` (the styled prompt) and `style` (every `Type / Style` used, for example in a file name).

**Choices inside a style**: `{a|b|c}` picks one option at each run, so `in a {misty pine forest|sunlit birch forest}` gives a different forest each time.

**Styles change how the image looks, not what is in it**: a Photo or Lighting style never adds water, rocks or a lamp to your scene. Only Location, Weather and the types about the person (Face, Skin, Hair color, Hair style, Makeup, Pose, Accessories) add content, since that is their job.

**Medium, Photo and Lens & focus work together**: Medium says what the image is made of, Photo how it was captured, processed or printed, and Lens & focus covers perspective, depth, blur and motion. Photo rows fit best with the Photo medium.

**For the look, pick one of these per image** (they contradict each other):

- **Photo**: a photograph.
- **Drawing & Painting**: drawing tools, paints, prints and art movements.
- **Cartoon & Anime**: cartoons, comics, anime and manga.
- **3D render**: modern 3D rendering of people and environments. For a material or craft (clay, porcelain, toy bricks...), use Medium.

**Built-in types** (about 2,600 styles): Medium (photo, CGI, hand drawing, painting, cartoon…), and its detailed looks: Photo, Cinematic, 3D render, Cartoon & Anime, Drawing & Painting. Then Lighting, View angle (camera height and tilt: eye level, low angle, bird's-eye…, plus points of view and camera moves), View direction (which side of the subject you see: front, three-quarter front, side, three-quarter back, back, with left and right versions; combine it with a View angle row, e.g. Low angle + Side view), Shot size, Lens & focus, Composition, Location, Time of day, Season, Era (from the first photographs to today), Weather, Color tone and Mood. For the person in the image: Face (male) and Face (female), with face shape, eyes, nose, mouth, skin, age, expression, and beards or makeup. Then Skin (male/female): skin colors, moles, freckles, acne, rashes, sunburn, scars; Hair color (male/female), from natural shades to dyed; Hair style (male/female): cuts, braids, buns and more; Makeup (female); Pose (female): posture and gesture in one, standing, walking, sitting, lying, hand signs, bold action poses ("Big: ..."), plus Legs, Arms and Hands entries that set only that part, to stack with each other; and Accessories (male/female): necklaces, earrings, bracelets, rings, hats, things in the hair. To reshape a face, stack Face shape, Face eyes, Face nose and Face mouth rows (size and shape; each has a Mixed entry that draws new features every run). Face expression covers smiles, winks, blinks, looks and emotions. Their texts name the person ("the woman's face is oval…", "the man has a full beard…"), so each trait lands on the right one when a man and a woman share the image. Unusual mixes are allowed: try a photo medium with a watercolor look, or an era with a futuristic city.

#### Your style library

The built-in styles are read from this pack's `prompt_style/styles/` folder. To change a type or add your own, put a `.json` file in `ComfyUI/user/default/ahx-styles/` (create the folder if needed). The pack only reads that folder: it never writes to it, and updates never touch it.

- A file with the same name as a built-in one (e.g. `Lighting.json`) replaces that whole type. Copy the built-in file first if you want to keep its styles.
- Every type without a file of yours uses the built-in one, updates included.

- Each `.json` file is one type, named after the file. A file is a list of styles:

  ```json
  [
    {"name": "Golden hour", "text": "golden hour sunlight, warm low sun, long soft shadows"},
    {"name": "Neon", "text": "neon lighting, {magenta|cyan|purple} glow"}
  ]
  ```
- A file with a new name adds a new type.
- After a change, press **R** in ComfyUI (refresh node definitions). No restart needed.
- A file with a mistake is skipped, with a warning in the ComfyUI console naming it; the built-in type is used instead, if there is one.
- To get a built-in type back, delete or rename your file.

## Example workflow

`example_workflows/Prompt Style - style stack.json` stacks a fixed medium, a random era, view angle, lighting and location, and a time of day that cycles, into a Preview Any node. It needs no model. In ComfyUI, find it in the Templates browser under this pack.

## Install

Clone this repo into ComfyUI's `custom_nodes` folder, then restart ComfyUI:

```
cd ComfyUI/custom_nodes
git clone https://github.com/aureh12-ops/comfyui-ahx-suite
```

## Tests

The Python tests need only `pytest`, not ComfyUI: small stand-ins replace the ComfyUI modules. The JavaScript tests need Node.js; the browser smoke test also needs Playwright (or `playwright-core` and an installed Chrome) and skips without it.

```
python -m pytest
node --test "tests/web/*.test.mjs"
node tests/web/prompt_style_dom_smoke.mjs
```

## License

MIT
