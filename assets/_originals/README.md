# Source originals (not shipped)

These files are intentionally kept out of `public/` so they are never bundled or
served in production, but remain available for future art direction work.

| File | Original location | Notes |
| --- | --- | --- |
| `phoenix_v2.original.glb` | `public/assets/phoenix/phoenix_v2.glb` | 4.28 MB source before WebP + Draco optimisation (504 KB shipped). |
| `phoenix_v2.webp.glb` | generated | Intermediate WebP pass. |
| `phoenix_v2.webp-normal.glb` | generated | Intermediate lossless-normal pass. |
| `phoenix-moksha-x.glb` | `public/assets/phoenix/` | Legacy phoenix referenced only in code comments; unused at runtime. |
| `phoenix.glb` | `public/assets/phoenix/` | Legacy backup phoenix referenced only in code comments; unused at runtime. |
| `aistudio/Screen_Recording_*.mp4` | `public/assets/aistudio/` | Reference recordings, never referenced by the site. |

To restore any original, copy it back into `public/assets/` and re-add the
reference in code.
