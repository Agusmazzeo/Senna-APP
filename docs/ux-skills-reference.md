# UX Skills Reference

Skills used during the Senna-UI UX review and implementation (2026-12-26).

---

## `ux-design-review`

**What it does:** Orchestrated, holistic UX review of a screen, flow, or component.

Establishes product context once, then auto-runs the always-relevant lenses:
- **Heuristics** — Nielsen's 10 usability heuristics
- **Microcopy** — labels, errors, empty states, CTAs
- **Dark patterns** — destructive actions, misleading affordances
- **Accessibility-in-use** — practical AT and keyboard usage gaps
- **Information architecture** — grouping, hierarchy, navigation

Produces findings organized by severity: **Critical → Major → Minor**, with per-screen and per-component attribution. Ends with a prioritized top-3 list.

**When to use:** Before shipping a new screen or flow, or when doing a broad "what's wrong here?" pass on existing UI.

---

## `ux-laws`

**What it does:** Applies the 19 UX laws to identify violations and opportunities in the UI.

Laws covered include:
- **Hick's Law** — decision complexity and choice count
- **Fitts's Law** — target size and distance
- **Jakob's Law** — familiarity with established patterns
- **Miller's Law** — cognitive chunking (7 +/- 2)
- **Von Restorff Effect** — visual differentiation of key elements
- **Serial Position Effect** — first/last items are best remembered
- **Zeigarnik Effect** — incomplete tasks stay top of mind
- **Goal-Gradient Effect** — effort increases as completion nears
- **Gestalt (Proximity, Similarity)** — visual grouping
- **Postel's Law** — be liberal in what you accept, conservative in what you emit
- **Doherty Threshold** — feedback within 400 ms
- **Peak-End Rule** — users judge by peak moment and ending
- **Occam's Razor / KISS** — simplest solution preferred
- **Tesler's Law** — complexity must live somewhere; the app should absorb it

Returns a structured list of findings per law with concrete improvement recommendations.

**When to use:** When you want to understand *why* a specific interaction feels off, or to pressure-test the interaction model of a new feature before building it.

---

## Manual Accessibility + Responsive Audit (no skill — direct code review)

For the Senna-UI review, a third analysis pass was done by a general-purpose agent reading source files directly against:
- **WCAG 2.2 AA** criteria (label associations, contrast ratios, keyboard access, ARIA roles, focus management, target sizes)
- **Mobile responsiveness** (breakpoint gaps, fixed-width elements, overflow, missing stacking layouts)

This is not a packaged skill — it is a manual audit prompt. Findings map to WCAG criterion IDs (e.g. 1.3.1, 2.1.1, 2.5.8, 4.1.2) and are filed with file:line references and severity.
