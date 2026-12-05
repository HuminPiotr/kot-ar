# Ukryty skarb i ekwipunek – plan wdrożenia

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prezenter ukrywa skarb w pokoju; 👍 sprawia, że kot prowadzi do niego; skrzynia wyskakuje, otwiera się, wylatuje klucz, klucz trafia do ekwipunku.

**Architecture:** Czysta logika (cele odcinków, stan skarbu) w `src/treasure/*.js` z testami jednostkowymi; mózg kota dostaje tryb „do skarbu” i akcję `reveal`; `main.js` łączy modele, celownik (ten sam co przy stawianiu kota), skrzynię i pasek ekwipunku. Pełny AR testowany w Playwright z emulacją iPhone'a (8th Wall działa tam na sztucznej kamerze).

**Tech Stack:** Vite 8, three.js 0.187 (GLTFLoader, AnimationMixer), Vitest, Playwright (google-chrome, iPhone 13 emulation).

**Spec:** `docs/superpowers/specs/2026-12-05-kot-ar-skarb-design.md`

## Global Constraints
- Modele: „Chest” i „Key” autorstwa Quaternius, CC0 – uznanie w `public/LICENSES.txt`; skrzynia ma klip `Chest_Open` (0,75 s).
- Wielkości: skrzynia ≈ 0,6 h, klucz ≈ 0,4 h (h = wysokość kota).
- Odcinek prowadzenia ≤ 3 h; skrzynia otwiera się, gdy kamera < 2 h (w poziomie) albo po stuknięciu.
- „Ukryj skarb” tylko w pełnym AR; w wersji uproszczonej skrzynia pojawia się obok kota po 3. odcinku.
- Ekwipunek: 3 miejsca, lewy dolny róg, widoczny od pierwszego przedmiotu; żyje do odświeżenia.
- Nic na ekranie nie zdradza kryjówki przed dojściem.

## Review Focus
1. Ukrycie skarbu w trakcie niesienia/chodu kota albo ponowne ukrycie po znalezieniu – stan ma się zresetować (nowa skrzynia, klucz do wzięcia).
2. 👍 po zebraniu klucza – kot prowadzi jak dawniej (bez nagrody drugi raz w planie B).
3. Kryjówka bliżej niż 1 h od kota – od razu ostatni odcinek, bez kręcenia się w miejscu.
4. Stuknięcie w skrzynię/klucz nie może jednocześnie przeciągać kota ani stawiać go ponownie.
5. „Postaw ponownie” przy widocznej skrzyni – skrzynia zostaje w świecie, kot znika i wraca.

---

### Task 1: Logika prowadzenia do celu
**Files:** Modify `src/cat/locomotion.js`; Test `tests/locomotion.test.js`
**Interfaces:** Produces `legToward({ cat:{x,z}, target:{x,z}, h, maxLegH=3, stopH=0.9 }) → { x, z, final:boolean }` – punkt na drodze do celu, najwyżej `maxLegH·h` dalej; gdy do celu ≤ `maxLegH·h + stopH·h`, punkt kończy `stopH·h` przed celem i `final:true`.
- [ ] Testy: daleko (cel 10h) → odcinek 3h, `final:false`; blisko (cel 2h) → punkt 0,9h przed celem, `final:true`; cel 0,5h (Review Focus 3) → zostaje w miejscu, `final:true`.
- [ ] Uruchom (`npx vitest run tests/locomotion.test.js`) → FAIL; zaimplementuj; → PASS; commit.

### Task 2: Mózg kota – tryb skarbu i nagroda
**Files:** Modify `src/cat/catBrain.js`; Test `tests/catBrain.test.js`
**Interfaces:** Consumes inputs `{type:'arrived', final?:boolean}`. Produces: `brain.reward` (boolean, ustawia main: czy koniec prowadzenia daje skrzynię), `brain.toTreasure` (boolean: prowadzenie do skarbu – bez limitu 3 odcinków); action `{type:'reveal'}`.
- [ ] Testy: z `toTreasure` po 3 odcinkach `near` daje kolejny `walk` (bez limitu); `arrived` z `final:true` → `face` + `play sit→idle` + `sound meow` + `{type:'reveal'}`, stan `trick`; bez `toTreasure`, z `reward:true` – koniec 3. odcinka zawiera `reveal`; z `reward:false` – nie.
- [ ] FAIL → implementacja → PASS (cały vitest) → commit.

### Task 3: Skarb – stan, modele, licencje
**Files:** Create `src/treasure/treasureState.js`, `src/treasure/treasure.js`, `public/models/chest.glb`, `public/models/key.glb`; Modify `public/LICENSES.txt`; Test `tests/treasureState.test.js`
**Interfaces:** Produces `createTreasureState()` → `{ phase:'none'|'hidden'|'shown'|'open'|'taken', spot, hide(spot), reveal(), approach(distH) → boolean (true = otwórz), tapChest() → boolean, take() → boolean }`. `createTreasure(scene, { h }) → Promise<{ hide(point), revealAt(point), open(), keyScreenRect(), chestScreenRect(), take() → {img}, update(dt, now), state }>` (ładuje GLB, mikser `Chest_Open` raz, klucz unosi się i obraca nad otwartą skrzynią; `img` = obrazek klucza z renderu do ikony).
- [ ] Testy stanu: `approach` otwiera tylko w `shown` i < 2; `take` tylko w `open` (i jednorazowo); `hide` po `taken` zaczyna od nowa (Review Focus 1); `reveal` w `none` działa (plan B).
- [ ] FAIL → implementacja → PASS → skopiuj modele (CC0, źródła: DrawnUi/DrawnUi.Net `gift.glb`, 0auBSQ/OpenTaiko `gold_key.glb`) + wpis licencyjny → commit.

### Task 4: Ekwipunek
**Files:** Create `src/ui/inventory.js`; Modify `index.html` (style)
**Interfaces:** Produces `createInventory(uiEl) → { add({ id, img, label }), items:Array }` – pasek 3 miejsc `.inventory`, ukryty do pierwszego `add`, element `[data-item="<id>"]`, animacja wlotu z punktu ekranu: `add(item, fromPx)`.
- [ ] Test (w Task 6 smoke): po wzięciu klucza `[data-item="key"]` widoczny.

### Task 5: Ukrywanie w pełnym AR
**Files:** Modify `src/main.js` (menu „Ukryj skarb” tylko w SLAM; celownik z `aimAndPlace` z innym napisem i callbackiem), `src/ui/touchFallback.js` (bez zmian API – `extraActions`)
**Interfaces:** `aimAndPlace({ hint, onPlace(point) })` – uogólnienie obecnego; `kot.treasure` = faza stanu.
- [ ] Smoke (iPhone 13): start → postaw kota → menu → „Ukryj skarb” → stuknij → `kot.treasure === 'hidden'`, kot nadal widoczny, napis „Skarb ukryty”. FAIL → implementacja → PASS → commit.

### Task 6: Prowadzenie, odsłonięcie, otwarcie, branie
**Files:** Modify `src/main.js`; Test `tests/smoke.spec.js`
**Interfaces:** Consumes Task 1–5. `kot.speed` (tylko `?test`): mnożnik prędkości chodu dla wolnego headless.
- [ ] Smoke etap 1 (`?test`): „Chodź” → 3 odcinki → skrzynia (`kot.treasure==='shown'`) → stuknięcie w skrzynię → `open` → stuknięcie w klucz → `[data-item="key"]` widoczny, `kot.treasure==='taken'`; ponowne „Chodź” – bez skrzyni (Review Focus 2).
- [ ] Smoke iPhone: ukryj → `inject({type:'thumb_up'})` → kot idzie w stronę kryjówki (odległość do kryjówki maleje) → `inject near` aż do `shown`.
- [ ] Stuknięcie w skrzynię/klucz nie przeciąga kota (Review Focus 4): `kot.state` nie przechodzi w `carried`.
- [ ] FAIL → implementacja → PASS (vitest + playwright) → ściąga prezentera (ukrywanie, szukanie) → commit, push.
