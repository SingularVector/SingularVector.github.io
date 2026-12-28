# Blog images

Put article-specific screenshots and diagrams in a folder named for the article.
Use `shared/` for images used across posts, `site/` for the author image and icons,
and `archive/` for retained legacy images with no current source references.
Do not add article images directly to this directory.

Use `/assets/images/<article>/<filename>` in post front matter. In Markdown or HTML,
prefer Jekyll `relative_url` where appropriate, and provide useful alternative text.
Moving an image requires updating both the image source and any full-size link.
Article permalinks must remain unchanged.

The November 2026 reorganization changes image URLs; it does not create redirects
for external sites that hotlink the previous locations. Original image bytes are retained.

## SingularVector technical illustration standard

The illustration system is an extension of the editorial design, not an article
cover template. The principle is **show the relationship, the state or the data**.
Choose the smallest visual that teaches something the prose alone does not.

### Visual language

| Role | Token / SVG value |
| --- | --- |
| Canvas | `$site-background` / `#171c23` |
| Cards and inactive tracks | `$site-surface` / `#202832` |
| Terminal / nested panels | `$site-terminal` / `#12171d` |
| Structural lines | `$site-line` / `#35434d` |
| Strong structural outlines | `$site-control-border` / `#677784` |
| Primary text | `$site-ink` / `#e9edf1` |
| Secondary text | `$site-muted` / `#b0bbc6` |
| Active references and data | `$site-accent` / `#8bdace` |
| Warning or blocked state | `$site-warning` / `#f0bf78` |

- Use the shared tokens in `_sass/_design-system.scss` as the colour authority.
  Standalone SVG images must contain their own colours and typography.
- Use an Inter, Arial, Helvetica, sans-serif stack for explanations and a
  JetBrains Mono, Menlo, Consolas, monospace stack for commands, paths, identifiers
  and numerical data. An SVG loaded through an image element cannot rely on the
  page's webfonts; use these fallbacks rather than embedding large font payloads.
- Use a compact 800-unit-wide viewBox for article figures by default. Choose the
  height to fit the concept. Start with 24–32-unit outer margins, 10–14-unit corner
  radii, 2-unit borders and 3-unit active connectors. Keep generous separation
  between nodes, not between an object and its label.
- Aim for 28–32-unit labels and 32–38-unit focal text on that canvas. Check the
  figure at 320–360 CSS px, not just at full-size desktop resolution. Reflow a
  wide diagram vertically instead of shrinking all labels to make it fit.
- Draw purposeful, recognisable icons: a shell, a file, a folder, a network node
  or a cloud boundary. Subtle dimensional planes may clarify physical or logical
  objects; avoid photorealistic backgrounds, mascots, arbitrary gradients and
  stock technology imagery.
- Use directional connectors only where the relationship has a direction.
  Where colour denotes a state, include a label or symbol as well. Show actual
  commands and label abbreviated output, synthetic data and hypothetical states
  clearly. Do not depict an in-memory filesystem as a physical disk.
- Charts use a common zero baseline and linear scale for ordinary size
  comparisons. Place precise values and units alongside the bars; never
  exaggerate a small value by imposing a minimum bar width.

### Reference figures

| Figure type | Reference | What to reuse |
| --- | --- | --- |
| System relationship | [Busy mount](linux-storage/busy-mount.svg) | Terminal evidence, individually labelled process cards, mint reference arrows, dimensional filesystem container and amber blocked state. |
| Quantitative comparison | [Bytes by extension](python-directory-size/bytes-by-extension.svg) | Terminal context, aligned labels and exact proportional bars; explicitly identified sample data. |
| Ordered flow | [Configuration, state, resource](terraform-state/configuration-state-resource.svg) | A sequence of distinct technical entities; adapt to the current palette and mobile label scale for new work. |
| Before/after or branching decision | [Revert versus reset](git-recovery/revert-vs-reset.svg) | Compare equivalent states with consistent shapes and explain only the differences that matter. |

These are examples, not mandatory layouts. Older illustrations remain valid.
Use a real screenshot instead of a diagram if the actual UI or report is what
the article teaches.

### Authoring and verification

1. Save a self-contained, editable SVG with a meaningful filename, explicit
   `width`, `height`, `viewBox`, `role="img"`, `title` and `desc`.
2. Derive values, paths and labels from the article or implementation; render
   hypothetical examples honestly. Use original geometry, no external scripts,
   images or font dependencies.
3. Insert the figure near the relevant explanation with concise alt text and
   `relative_url`. Keep essential details in the article as text as well.
4. Inspect the result in a browser at normal article width and at phone width;
   check crop, text fit, label contrast, direction of connectors and values.
   The source asset should be complete without requiring JavaScript or a new
   build dependency. Preserve existing published image URLs.

## Site identity

- `site/favicon.svg` is the editable master for the mint terminal prompt.
  Use it in the masthead and footer. Export the corresponding 16/32 px PNGs,
  16/32/48 px ICO, 180 px Apple touch icon, 192/512 px Android icons and
  150 px Windows tile from this geometry. Provide an opaque terminal
  background for home-screen and tile icons. Keep the monochrome Safari
  mask aligned with the same prompt.
- `site/social-card.svg` is the editable 1200 × 630 fallback social preview.
  Export it as `site/social-card.png` after editing so the existing Open
  Graph configuration continues to work. Use the site palette and slogan;
  article-specific social images may still override this fallback.
- `site/logo.jpg` is the author's personal avatar, not the site mark.
  Preserve that distinction.
- Update the manifest, tile colour and browser theme colour if the shared
  background token changes. Inspect the exported social card and small
  favicon at their actual sizes.
