# PROJECT STATE — Ivanov Remonti Smart Offer

**Role:** single official current-state document.  
**Start here first:** `START_HERE.md`  
**Current Work Issue:** none. Issue #40 — Client exact-place offer context — **CLOSED / MERGED**.

This file answers only: **where the project is now, what is active, what can affect the next work, and what is NEXT.**  
Detailed execution history belongs to Git, merged PRs and closed Issues.

---

## 1. Repository / current checkpoint

- Repo: `Traqnivanov/ivanov-remonti-3d`
- Stable branch: `main`
- Latest merged product checkpoint: **Client exact-place offer context / PR #41**, merge `5a28960a0703014162d8b77cc410d882d9e9b649` (04.12.2026), explicitly authorized by Owner.
- P3.6c merged via #39; P3.6b via #37; P3.6a via #35; P3.5a+b and Desktop D1 via #33.
- Stable branch: `main`; no active implementation branch/PR.
- Issues #36, #38 and #40 are closed. P3.6d has not started.
- Owner’s complete-room priority replaces mechanical continuation of object sub-steps; colors/result remain the next proposal, not authorized implementation.

Every new chat must verify actual branch / HEAD / PR / Issue state before changing anything.

---

## 2. Product identity / North Star

Product: **Ivanov Remonti Smart Offer**

North Star:

**обект ↔ услуга ↔ точно място в модела ↔ количество ↔ цена ↔ Info ↔ краен резултат**

End-to-end target:

**real object → editable model → service → exact place → quantity → price → Info → final result → protected interactive client offer**

This is not:
- a generic CAD clone;
- a room-planning toy;
- a construction animation.

The product must create practical value for real Ivanov Remonti work and a clear, trustworthy client offer.

---

## 3. Stable merged foundation

### Persistence / security foundation
Already proved and merged:
- private Work Auth;
- Supabase Postgres as canonical persisted application truth;
- RLS;
- Create / List / Open / Save;
- optimistic concurrency / stale-write rejection;
- canonical Project State persistence;
- Viewer Session State kept outside persisted Project State;
- Work-only mutation capability;
- Client remains read-only.

Current verified security posture:
- RLS enabled on `projects` and `work_users`;
- anonymous users do not receive Work-project mutation access;
- browser does not ship privileged Supabase credentials;
- project access remains owner + active Work-user scoped.

### Geometry / interaction foundation
Merged and verified:
- true Three.js room;
- stable room/surface entities;
- Work vs Client capability profiles;
- Offer → Model and Model → Offer;
- room dimensions;
- door/window openings;
- opening-aware wall quantities;
- floor target / Laminate proof;
- mobile-first + desktop regression QA.

### Generic operation authoring — P3.3 CLOSED
P3.3 established:
- generic quantity dispatch by operation/rule identity rather than literal assignment ID;
- quantity-unit foundation;
- canonical Project State Undo/Redo;
- generic service add/include/target behavior;
- compact service authoring on mobile;
- Gypsum Putty as the first additional real Registry operation;
- Save/Open acceptance through the repository path.

Important accepted UX:
- services remain compact by default;
- only the actively edited service opens its settings;
- old always-expanded service-card direction is superseded.

### Dynamic pricing / totals — P3.4 CLOSED
Merged PRs:
- P3.4a PR #19 → `8aa86bdfe7aae9cd915608487c2c96b551114e67`
- P3.4b PR #20 → `126e9877c425329867cf9963497467091008e1d2`

Owner-locked pricing truth:
- **EUR ONLY**;
- there are **no fixed global product prices** as canonical pricing truth;
- Work enters the unit price for the concrete offer/service;
- the entered price is persisted with that offer/project;
- blank price is **not** `0 €`;
- explicit `0 €` remains distinguishable from blank;
- line total = canonical quantity × entered EUR unit price;
- offer total recalculates from included priced lines;
- selected service with no price shows **„Цена не е въведена“** and makes the offer incomplete;
- only services explicitly selected for execution enter the offer;
- unchecked services do not require price and do not affect totals/completeness;
- real new projects start with **no services selected**;
- zero selected services shows **„Няма избрани услуги“**, not „Непълна оферта“;
- Client/Preview sees prices and totals read-only;
- price edits participate in canonical Project State / Undo / Redo;
- Save/Open preserves the entered price;
- old visible `Quantity source / DEV fixture` proof UI is removed;
- test/DEV fixture prices may exist only as test compatibility data, never as business truth.

---

## 4. Source-of-truth contract

Always use these sources in their correct role:

### Real service truth
`Traqnivanov/Remonti-` on `main`
- current service pages define the real Ivanov Remonti service/scope;
- relevant Lom pages may add confirmed content;
- do not invent service meaning from memory.

### Service taxonomy / operations
`docs/SERVICE_OPERATION_REGISTRY.md`
- keeps distinct operations distinct;
- **„Мазилка“ ≠ „шпакловка“**;
- the public family „Шпакловка“ may contain Fine Putty, Gypsum Putty, reinforced/base putty, drywall joint treatment, sanding, primer/preparation, etc.

### Client-facing Info
Source priority:
**relevant current service page → relevant `narachnik/` guide → main-site brand/tone → explicit Owner/project note**

Do not invent unsupported diagnosis, technical fact or project-specific reason.

### Quantity / geometry / materials calculation legacy reference
Only:
`Traqnivanov/ivanov-tools/kalkulator-combined.html` — **Калкулатор M²**

Do not use:
- `calculator.html`
- `room.html`

as fallback formula sources.

### Legacy office tools
`ivanov-tools/offer.html`, clients/contract/advance tools may be audited later as workflow references only when their matching product capability is reached.  
Do not port old Firebase/localStorage architecture or legacy prices.

---

## 5. Active durable product guardrails

- mobile-first UX/QA;
- Work/Edit and Client/View remain separate capability profiles;
- true interactive 3D remains;
- quantities derive from confirmed domain geometry + approved rules;
- pricing remains separate from geometry/renderer;
- Client never edits canonical Project State;
- Viewer Session State is not persistent business truth;
- one complete room comes before broad service-family expansion;
- final Client/Result quality should become believable/realistic while Work remains fast/practical;
- colors/materials/user images/assets are part of later approved complete-room direction;
- Published Revision/Snapshot remains required before real client delivery;
- repo remains public during development by Owner choice;
- Production Protection Gate remains mandatory before production-ready claim.

Approved staged path:
**P3.3 → P3.4 → P3.5 → P3.6 → P3.7 → P3.8 Complete Room → P4 Publishing → P5 broader service families → P6 Office workflow → P7 Photo Assist → P8 advanced outputs → Production Protection Gate**

### Uniqueness Interrupt Gate
Approved decisions are protected current baselines, not immutable forever.

If a materially stronger mechanism/sequence is discovered:
**detect → stop affected scope → compare benefit → assess dependencies/impact/risk → Owner decision when material → supersede/sync old truth → continue**

Do not use this as permission to restart unrelated accepted work.

---

## 6. Known deferred / pre-release items

These remain deferred before production; they do not reopen earlier merged checkpoints:

1. Password recovery redirect still needs production-safe handling before user-facing recovery.
2. Supabase leaked-password protection warning requires later review before production.
3. Published client delivery:
   - Published Revision/Snapshot approved;
   - stable-link vs revision-specific-link UX remains a later decision.
4. Production Protection Gate:
   - repo/source protection;
   - credentials/security/RLS/client access review;
   - asset/privacy review;
   - production hardening.

---

## 7. Merged Radiator foundation — P3.6a+b

P3.6a established canonical stable SceneObject identity, host-local placement and existing JSON persistence/history.
P3.6b (PR #37, closed Issue #36) added numeric Radiator authoring, procedural 3D rendering, exact selection, stable labels, wall-host cutaway, lock/duplicate/delete and overlap/resize/persistence validation.
Client/Preview remains read-only. Adding a Radiator does not invent a Smart Offer service or price.

---

## 8. Latest closed checkpoint — P3.6c precise Radiator movement

**MERGED / CLOSED** via PR #39 on 03.12.2026, following explicit Owner merge authorization.
Merge: `a725ba81145291e90a11b58c9ab10b834225f2a2`.
Closed Issue #38 and PR #39 retain scope, Criteria Check and verification evidence.

Scope:
- explicit Work “Премести” action; drag only on the current host wall;
- live edge distances to both wall ends and the floor;
- optional 1 cm position grid; numeric authoring remains available;
- temporary render preview never changes canonical project/dirty/history state;
- valid release commits once, one Undo reverses the whole gesture;
- invalid release, Cancel, Escape, pointer cancellation and interrupted context discard the preview;
- locked objects cannot move; Client/Preview stays read-only;
- existing P3.6b validation and P3.6a persistence/history are reused.

Implemented and verified: 21 files / 208 tests, typecheck/build; full repository browser smoke; dedicated real mouse/touch valid/invalid release, no-op tap, Cancel, Escape/touch cancellation, one-step Undo/Redo, Save/Open, lock and Work→Preview checks. Six new movement/invalid/Client screenshots were inspected, mobile first then desktop. Message space is reserved outside the canvas; release clicks cannot accidentally activate a toolbar control after layout changes.

Pre-merge head `9bad0bd56db3e198e61659cc50c28537e075e56f`; exact-head CI `47199516774`: SUCCESS. Artifact `15771982090`. Real physical Owner-device validation is not claimed.
No new objects/services/pricing, P3.7, Mobile Work redesign, DB/Supabase, production or client diary work.

## 9. Latest closed checkpoint — Client exact-place offer context

Owner approved this bounded block and its priority, then explicitly authorized PR #41 merge on 04.12.2026.
**MERGED / CLOSED** as `5a28960a0703014162d8b77cc410d882d9e9b649`. Closed Issue #40 retains audit, Criteria Check and verification evidence.
This replaces the pending audit-decision NEXT and puts this client-value block before further unstarted object work. It does not authorize all proposed colors/assets/publishing phases.

Implemented scope:
- Client taps an existing place → included linked services, local quantity, entered EUR unit price and local value;
- local values reuse canonical calculation; whole-offer rows/totals remain separately labeled;
- service/Info selection retains the place; explicit return to the whole offer;
- blank price differs from zero; empty/model-only place never invents a priced service;
- no canonical Project State, quantity/price truth, Save/history or permissions change;
- Work→Preview and direct Client share the read-only component. Real published delivery remains unimplemented.

Approved head `3ae2024ecd18d90b205a85380e24f167593d0d52`; exact-head CI `47406063813`: SUCCESS. 22 files / 212 tests, typecheck/build and full browser acceptance PASS. Four dedicated mobile-first/desktop context/empty screenshots inspected; artifact `15879713374`. No physical Owner-device acceptance claimed.
Radiator P3.6c remains merged/closed. No new services, materials, object manipulation, DB/Supabase, production or client diary work.

## 10. NEXT EXACT STEP

**Present a bounded Paint color/result proposal tied to the existing service and exact surfaces, with Criteria/Uniqueness Check and clear acceptance conditions, for Owner decision.**

Continue toward one useful complete room. Do not reopen Radiator or mechanically resume P3.6d.
Color/result implementation, larger assets/catalogs and protected publishing each require their own approved checkpoint. Do not start the entire P3.7 automatically.
No Supabase/DB/production or client diary changes are authorized by PR #41 merge.
