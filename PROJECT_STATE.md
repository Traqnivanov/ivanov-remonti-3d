# PROJECT STATE — Ivanov Remonti Smart Offer

**Role:** single official current-state document.  
**Start here first:** `START_HERE.md`  
**Current Work Issue:** #36 — P3.6b Radiator proof object — **VERIFIED / NOT MERGED / OWNER MERGE GATE**.

This file answers only: **where the project is now, what is active, what can affect the next work, and what is NEXT.**  
Detailed execution history belongs to Git, merged PRs and closed Issues.

---

## 1. Repository / current checkpoint

- Repo: `Traqnivanov/ivanov-remonti-3d`
- Stable branch: `main`
- Latest merged product checkpoint: **P3.6a / PR #35**, merge `ab0c901a557c5201d85841462244de0ef4ce5888`.
- P3.5a+b and Desktop D1 are merged through **PR #33**, merge `cde9becd701076fb1f0163d7d6cf3734ea0e6c80`.
- Historical stacked PRs #22/#24–#31 and Issues #21/#23 are not the current work gate.
- Current candidate: **PR #37**, branch `feat/p3-6b-radiator-proof`, based on `main` `cdb61d313b978296568c0323a48061c58d98ee94`.
- Verified product candidate: `2190788e284c0e16feb55ae84aa27248b4e829c3`; any later continuity-only commit must preserve its source/test/config tree.
- Current Work Issue: **#36**. P3.6b is not merged; P3.6c has not started.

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

## 7. CURRENT WORK — P3.6b final merge gate

Current Work Issue:
**#36 — `[CURRENT WORK] P3.6b — Radiator proof object`**

Status:
**VERIFIED / NOT MERGED / FINAL MERGE GATE.**

Owner-approved exact P3.6b scope is implemented and accepted.

Verified product candidate (before the documentation-only restart reconciliation):
- PR #37 — DRAFT / NOT MERGED;
- branch: `feat/p3-6b-radiator-proof`;
- product candidate: `2190788e284c0e16feb55ae84aa27248b4e829c3`;
- base: `cdb61d313b978296568c0323a48061c58d98ee94`;
- recorded CI `39630448933`: SUCCESS, 20/20 files / 204/204 tests, typecheck/build/browser acceptance;
- recorded visual artifact `12358977237`: 42 screenshots, PASS;
- current exact docs head and fresh verification belong in Issue #36 / PR #37, not a self-referencing SHA in this file.

Restart verification, 03.12.2026 (local only): typecheck/build PASS; 20 files / 204 tests PASS; full repository browser smoke PASS (login, desktop Work/D1.5, Radiator desktop/mobile Work/Client, direct Client, mobile Work/Preview/Client, M0 390/412/wide). Four dedicated Radiator screenshots were inspected. No real Auth/DB/customer writes; QA uses the existing isolated test mode. Source/tests/config are unchanged from the accepted product candidate. Remote upload of restart docs is pending Owner approval; no fresh remote CI run is claimed.

Verified P3.6b product truth:
- Radiator is the single real proof object;
- Work can add/select/change wall/edit exact host-local position and dimensions;
- Work can lock/unlock, duplicate and delete;
- stable human labels follow stable object IDs;
- radiator/opening and radiator/radiator overlap are rejected;
- room resize cannot leave radiator state invalid;
- Save/Open enforces radiator invariants;
- procedural 3D radiator is derived from canonical SceneObject state;
- 3D click selects the exact canonical radiator object;
- Work selection focuses the matching object editor;
- Client/Preview object selection is read-only;
- radiator visibility follows host-wall cutaway;
- Save/Open + Undo/Redo remain on the merged P3.6a path;
- no fake Smart Offer service/price is created.

Explicitly not included:
- direct 3D drag;
- snapping/gizmos;
- radiator/plumbing/electrical service-family pricing;
- P3.7 assets/materials;
- Mobile Work redesign;
- Supabase/DB schema changes.

Visual acceptance:
- 4 new Radiator Work/Client desktop/mobile screenshots reviewed;
- no clipping/overflow blocker;
- Client has no Work object controls;
- legacy Work screenshot changes are expected from the approved new Objects section;
- direct Client baseline framing preserved;
- no UI/layout/content regression blocker.

---

## 8. NEXT EXACT STEP

**VERIFY THE CURRENT PR #37 HEAD → EXPLICIT OWNER MERGE COMMAND OR BOUNDED CORRECTION.**

The October documentation refresh and final CI already completed. Do not repeat that historical NEXT as unfinished implementation.
The 03.12 restart authorizes continuation and verification, not merge. Preserve the accepted P3.6b product behavior.
After explicit `merge PR #37`, recheck current diff/CI, merge only the approved candidate, close #36 and synchronize State/Handoff. A new P3.6c scope requires its separate product checkpoint.

Do not start P3.6c automatically.
