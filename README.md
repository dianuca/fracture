# Fracture

One sphere, eleven states of mind. A scroll-driven 3D piece in a single unbroken shot.

**[dianuca.github.io/fracture](https://dianuca.github.io/fracture/)**

Isolation, Anxiety, Memory, Love, Shame, Anger, Grief, Numbness, Hope, Acceptance, Rebirth. Scroll to move, hold to act. There are three endings, and the music is made live in the browser.

It is fiction. It does not measure or assess anyone.

## Run it locally

There is no build step. Serve the folder and open it in a browser with WebGL 2:

```
python3 -m http.server 8000
```

## Files

| File | What it holds |
|---|---|
| `index.html` | The page, its text and its controls |
| `js/main.js` | Scrolling, input, start-up |
| `js/stage.js` | The sphere and everything it becomes |
| `js/backdrop.js` | The sky, and the stone that rebuilds itself for every state |
| `js/core.js` | Rendering: light, reflections, depth of field |
| `js/audio.js` | The score and the sounds |
| `js/story.js` | Words, settings, endings |
| `js/geo.js`, `js/nerve.js` | Broken pieces, branches |

three.js 0.170.0 (MIT) is in `vendor/`. The typeface, Host Grotesk, comes from Google Fonts.

`Settings` has reduced motion, reduced distortion and volume. `Leave` or Esc stops everything at once.

## Neither

`dark/` is a second, darker piece: a house at night, with two doors at the end of the hall. It is a first part (the hall and the kitchen). The rooms are modelled and their light calculated in Blender by the scripts in `dark/source/`; three.js shows them.
