# Self-hosted typefaces

These unmodified WOFF2 webfonts are distributed under their accompanying SIL Open Font License texts. They are served with the blog, without an external font service.

- Inter 4.1: [upstream release](https://github.com/rsms/inter/releases/tag/v4.1), `web/InterVariable.woff2` and `web/InterVariable-Italic.woff2` from `Inter-4.1.zip`; license in `inter/LICENSE.txt`.
- JetBrains Mono 2.304: [upstream release](https://github.com/JetBrains/JetBrainsMono/releases/tag/v2.304), regular and bold in `fonts/webfonts/` from `JetBrainsMono-2.304.zip`; license in `jetbrains-mono/OFL.txt`.

Font faces are declared in `_sass/_site-fonts.scss`; the shared font stacks live in `_sass/_design-system.scss`. The browser loads font files as needed, with system fallbacks until they are ready.
