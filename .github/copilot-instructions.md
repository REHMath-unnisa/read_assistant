# Product

A website that helps students with dyslexia read, learn to decode words, and understand their own study material with few distractions. Main users are school-age learners, often helped by a parent or teacher. Version 1 is English only.

# Constraints

- No backend. No API routes, server actions, database server, authentication, analytics or paid API.
- Student text, recordings and progress never leave the device. Store them in IndexedDB.
- All AI inference runs in the browser. No remote inference API.
- The reader and lessons must work fully when the AI model is unavailable.
- No Docker and no local Python. Python is used only in notebooks meant for Google Colab.
- Never commit model weights to Git.
- Never claim the site diagnoses, treats or cures dyslexia. Never describe users as "visual learners".
- Never invent benchmark numbers, research claims or test results.

# Design rules

- Default font Atkinson Hyperlegible (self-hosted through `next/font`), with Verdana and Arial as choices. OpenDyslexic is an optional preference, never the default.
- Body text 20px by default, adjustable 16 to 32px.
- One "spacing" slider that raises letter spacing (0 to 0.18em, default 0.05em) and word spacing together, keeping word spacing at least 3.5 times the letter spacing.
- Line height 1.5 to 2.0. Lines at most 70 characters. Left aligned.
- No italics, no all-capitals, no underline except on links.
- Themes: cream (default), pastel blue, pastel green, dark. Meet WCAG 2.2 AA contrast.
- Never use colour alone to show meaning. Avoid red and green pairs.
- One main action per screen. No autoplay, carousels, pop-ups or decorative animation. Respect `prefers-reduced-motion`.
- Buttons at least 44 by 44px, with an icon and a short text label.
- Full keyboard and screen-reader support. Works from 360px wide.
- Short, plain sentences in all interface text.

# Working rules

- Before installing a package, check its current documentation and version. Use current APIs.
- Check `node -v`, `npm -v` and `git --version` before starting work. Stop if a tool is missing.
- Use Windows PowerShell unless the environment says otherwise.
- Complete one phase per request.
- At the end of a phase, run `npm run lint`, `npm run test` and `npm run build`, fix errors, then stop.
- End each phase with what was built, hand testing steps, unfinished work and a suggested commit message.
- Explain new technical ideas in two or three plain sentences.
- Ask before adding a dependency not listed in the build prompt.
