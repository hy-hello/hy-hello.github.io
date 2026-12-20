# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Hyeyeon Kim's personal profile site, served at `https://hy-hello.github.io` (repo `hy-hello/hy-hello.github.io`). The main readers are recruiters. `SPEC.md` (in Korean) is the source of truth for scope, design and milestones (M0–M9); read it before changing structure or design. The README is the unmodified Vite template.

## Commands

- `npm run dev` — Vite dev server with HMR
- `npm run build` — production build to `dist/`
- `npm run preview` — serve the built `dist/`
- `npm run lint` — Oxlint (config in `.oxlintrc.json`: react + oxc plugins, `rules-of-hooks` as error)

There is no test suite and no TypeScript; source is plain JSX.

## Current state vs. planned architecture

The repo is at **M4**: a 2D page only. All content lives in `src/data/*.json` (`profile.json`, `timeline.json`, `projects.json`, `interests.json`); `src/App.jsx` only renders it, in a fixed order: intro, experience, projects, interests, contact. Styles are in `src/index.css`, using CSS variables for the palette.

- Text that differs by language is `{ "en": "...", "ko": "..." }`; dates, links and tool names are plain values. `App.jsx` reads them through `t(value)`.
- Interface labels (section titles, "Present", the language button) are in `profile.json` under `ui`.
- `end: null` means "to the present". Every entry needs both `en` and `ko`.
- Language: English by default; the button switches and the choice is saved in `localStorage`. `?lang=ko` in the URL opens the page in Korean.
- To add a project, add one object to `projects.json` in the same shape as the existing one (newest first).

Planned by SPEC.md, not built yet:
- **M8**: a `/add-project` command that appends one entry to `projects.json`.
- **3D layer**: three + React Three Fiber 9 + drei 10. Native browser scroll drives the camera along a fixed path through five states, one per section (a character walking a pastel path). All text stays in HTML, separate from the canvas: the page must stay fully readable if 3D is off, fails to load, or in a 2D mode. With "reduce motion" on, looping animations (walking, floating) stop.
- **Deploy**: GitHub Actions → GitHub Pages, Vite `base` left at the default `/`.
- Done criteria include: no console errors. There is no page-weight limit.

## Design rules (from SPEC.md)

- Only three colors (plus lightness variants, including in 3D): background `#FFF6EE`, text `#3E3A52`, accent `#F4A6C0`.
- The accent pink is never used for text (contrast too low): links are the text color with an underline.
- One font: Pretendard (loaded from jsDelivr in `index.css`).
- Mobile first: check at 375px width before wider screens.
- Rounded, cute shapes: rounded boxes, spheres, capsules.

## Content and privacy

- Only public information goes in this repo: name, headline, photo/character image, education, work, projects, interests, email, GitHub/social links.
- Never add phone number, home address, date of birth or student ID.
- Résumés and original photos live outside this repo (`profile-page/private/`). New content is drafted and approved in `profile-page/planning/content-draft.md` (also outside this repo) before it is moved here.
- Do not use the person model or personal assets from Sen's 3D résumé (the concept reference); only its MIT-licensed code is reusable.
- The repo stays **private** until the site is finished; it is made public (and GitHub Pages turned on) only at release. Write everything as if it will be public.
- 3D character: three candidate GLB models in `profile-page/planning/references/character-glb/` (outside this repo; see its README). They are static meshes (no skeleton, no animation) compressed with meshopt + WebP, so loading needs `MeshoptDecoder`. Compare the three static models offline by opening `profile-page/planning/references/character-glb-compare.html` outside this repo. Keep the comparison out of the site. The user will pick one for rigging before waving/walking is added. The older code-built draft `character-3d-v5.html` is retired.
