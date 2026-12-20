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

The repo is at **M2**: a 2D page only. `src/App.jsx` holds all content as inline constants (`profile`, `timeline`, `projects`, …) and renders five sections in a fixed order: intro, experience, projects, interests, contact. Styles are in `src/index.css`, using CSS variables for the palette.

Planned by SPEC.md, not built yet:
- **M4**: content moves to `src/data/profile.json`, `timeline.json`, `projects.json`, `interests.json`. Adding a project should then mean only adding an entry to `projects.json` (and a `/add-project` command).
- **English/Korean**: every section in both languages, English by default, with a language toggle.
- **3D layer**: three + React Three Fiber 9 + drei 10. Native browser scroll drives the camera along a fixed path through five states, one per section (a character walking a pastel path). All text stays in HTML, separate from the canvas: the page must stay fully readable if 3D is off, fails to load, or in a 2D mode. With "reduce motion" on, looping animations (walking, floating) stop.
- **Deploy**: GitHub Actions → GitHub Pages, Vite `base` left at the default `/`.
- Done criteria include: no console errors, total page weight ≤ 5 MB.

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
- The 3D character draft is `profile-page/planning/references/character-3d-v5.html` (outside this repo, plain Three.js); port it into React Three Fiber in M5–M6.
