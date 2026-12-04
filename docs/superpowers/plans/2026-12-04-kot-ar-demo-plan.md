# Kot AR – demo dla inwestorów: plan wykonania

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Cel:** strona internetowa uruchamiana z linku na iPhonie (i Androidzie), na której miniaturowy kot w AR patrzy na użytkownika, reaguje na gesty dłoni, daje się złapać i przenieść – dopracowana na pokaz za 5 dni.

**Architektura:** statyczna strona (Vite, czysty JavaScript, moduły ES). Etap 1: tylna kamera jako tło (`<video>`), przezroczysta scena three.js nad nią, orientacja telefonu obraca kamerę 3D (3DoF). MediaPipe Gesture Recognizer daje punkty dłoni; czysta logika (klasyfikator gestów → „mózg” kota → akcje) jest oddzielona od renderowania i testowana jednostkowo. Etap 2 (warunkowo) podmienia źródło kamery i pozę na silnik 8th Wall (SLAM).

**Technologie:** three@0.187.0, @mediapipe/tasks-vision@1.3.0, vite@8, vitest@5, @playwright/test (smoke), @8thwall/engine-binary@1.0.0 (tylko etap 2), hosting Netlify budowany z prywatnego repozytorium GitHub.

**Spec:** `docs/superpowers/specs/2026-12-04-kot-ar-demo-design.md` (kopia projektu zatwierdzonego 2026-12-04).

## Global Constraints

- Termin: **5 dni**. Na pokaz: dopracowany etap 1 + film zapasowy + ściąga dla prezentera. Etap 2 tylko po pozytywnej próbie w dniu 2 (Task 10). Etap 3 poza terminem.
- Działa z linku w **Safari na iPhonie i Chrome na Androidzie**, na nieznanych, także kilkuletnich telefonach. HTTPS (wymóg kamery).
- Pierwszy obraz kota w ciągu kilku sekund na internecie mobilnym; płynność ~30+ kl./s; bez wyraźnego grzania przez 5 minut.
- Kot: Vuena `kot.glb` (CC0), **miniaturka 0,12 m wysokości** (w zakresie 10–15 cm), 12 klipów: idle, idle_alt, walk, run, jump, eat, sit, sleep, attack, call, hit, death. Na telefonie domyślnie siatka `cat_LOD1`, LOD0 tylko jeśli płynność pozwala.
- Bez nowych animacji: brakujące ruchy z istniejących klipów + ruch kości w kodzie.
- Gest musi trwać **0,3 s**; po sztuczce przerwa, żeby przypadkowe ruchy nie odpalały reakcji.
- Kot zasypia po **ok. 20 s** bez interakcji; machnięcie lub stuknięcie budzi.
- **Każda reakcja dostępna dotykiem**: przeciągnięcie kota = podniesienie; ikona w rogu = menu (siad, padnij, miau, sen).
- Ekran czysty: tylko trzy podpowiedzi wprowadzające (otwarta dłoń, pięść, złap w dwa palce), znikające po wykonaniu, z możliwością pominięcia. Teksty po polsku.
- Silnik 8th Wall: nie modyfikować, zachować dołączoną notę licencyjną. Wszystkie zasoby CC0 wymienione w `public/LICENSES.txt`.

## Review Focus

1. **Odmowa dostępu do kamery / brak kamery** (inwestor kliknie „Nie”, laptop) → kot na neutralnym tle, pełna obsługa dotykiem, bez błędu. Test: Task 5.
2. **Dłoń znika z kadru w trakcie trzymania kota** → po 0,3 s bez dłoni kot jest puszczany i spada; nigdy nie wisi w powietrzu. Test: Task 2 (`pinch_end` po utracie dłoni) i Task 3.
3. **Obrót telefonu / zmiana rozmiaru okna** → płótno, wideo i mapowanie punktów dłoni na ekran pozostają zgodne (przycięcie `object-fit: cover`). Test: Task 4 (`videoToScreen` dla poziomej i pionowej orientacji).
4. **Wyciszony telefon / zablokowany dźwięk iOS** → demo działa bez dźwięku, bez wyjątków. Test: Task 5 (`createSounds` gdy `AudioContext` odrzuca `resume()`).
5. **Przejście do innej aplikacji i powrót** (`visibilitychange`) → kamera wznowiona, scena się renderuje, brak czarnego ekranu. Test: Task 5 (smoke: ukrycie i pokazanie strony).

---

## Struktura plików (`Dokumenty/Vibe/GameMaster/kot-ar/`)

```
index.html                 # ekran startowy, <video>, <canvas>, warstwa UI
vite.config.js  netlify.toml  package.json  playwright.config.js
public/models/kot.glb      public/sounds/*.mp3   public/LICENSES.txt
src/config.js              # wszystkie stałe (rozmiary, progi, czasy)
src/main.js                # składa całość, pętla klatki
src/hands/gestures.js      # czysty klasyfikator gestów            (Task 2)
src/hands/handTracker.js   # opakowanie MediaPipe                   (Task 6)
src/hands/handToWorld.js   # wideo → ekran, trafienie w kota        (Task 4)
src/cat/catBrain.js        # czysta maszyna stanów kota             (Task 3)
src/cat/catModel.js  src/cat/catAnimator.js  src/cat/procedural.js   (Task 5)
src/scene/stage.js  src/scene/orientation.js  src/camera/cameraSource.js (Task 5)
src/audio/sounds.js        # (Task 5)
src/perf/perfGuard.js      # (Task 4)
src/ui/startScreen.js  src/ui/onboarding.js  src/ui/touchFallback.js  src/ui/gestureIndicator.js (Task 5, 8)
src/ar/xr8Source.js        # etap 2 (Task 10–11)
tests/*.test.js            # Vitest   tests/smoke.spec.js  # Playwright
docs/prezenter.md          # ściąga (Task 12)
```

Kod pisany w chmurze Claude, wypychany do prywatnego repo GitHub; Netlify buduje każdą zmianę; kopia lustrzana w folderze `kot-ar` na Macu.

---

### Task 1: Szkielet projektu i publikacja

**Files:** Create: `package.json`, `vite.config.js`, `netlify.toml`, `index.html`, `src/config.js`, `src/main.js` (tymczasowo: statyczny kot), `public/models/kot.glb`, `public/LICENSES.txt`, `tests/smoke.spec.js`, `playwright.config.js`

**Interfaces:**
- Produces: `src/config.js` eksportuje:
  `CAT = { url:'/models/kot.glb', heightM:0.12, distanceM:0.35, belowCameraM:0.18, lod:'cat_LOD1' }`,
  `GESTURE = { holdMs:300, cooldownMs:1200, pinchOnRatio:0.25, pinchOffRatio:0.40, lostHandMs:300, waveMinSwings:2, waveWindowMs:1200, waveMinAmp:0.06 }`,
  `SLEEP_AFTER_MS = 20000`, `PERF = { minFps:24, windowMs:3000 }`, `CAMERA_FOV_DEG = 63`,
  `MP = { wasmBase:'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm', modelUrl:'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/latest/gesture_recognizer.task' }`.
- Produces: skrypty npm `dev`, `build`, `test` (vitest run), `smoke` (playwright z Chrome, flagi `--use-fake-ui-for-media-stream --use-fake-device-for-media-stream`).

- [ ] **Step 1 (akcja właściciela):** poproś użytkownika o utworzenie pustego **prywatnego** repo GitHub `kot-ar` i dodanie go do sesji (narzędzie add_repo, dostęp push); potem o połączenie repo z Netlify (build `npm run build`, katalog `dist`). Zapisz otrzymany adres strony w `docs/prezenter.md`.
- [ ] **Step 2:** Napisz smoke test `tests/smoke.spec.js` › `'strona się ładuje i rysuje kota'`: otwiera `vite preview`, czeka na `window.__kot?.ready === true`, sprawdza, że na płótnie jest > 2% nieprzezroczystych pikseli.
- [ ] **Step 3:** `npm run smoke` → FAIL (brak strony).
- [ ] **Step 4:** Zaimplementuj szkielet: `index.html` z `<video id="cam" playsinline muted>`, `<canvas id="scene">`, `<div id="ui">`; `main.js` ładuje kota (GLTFLoader) i rysuje go nieruchomo; ustawia `window.__kot = { ready:true }`. Skopiuj `kot.glb` z `../zwierzaki/`, licencje do `public/LICENSES.txt`.
- [ ] **Step 5:** `npm run smoke` → PASS; `npm run build` bez błędów.
- [ ] **Step 6:** Commit `chore: szkielet projektu kot-ar`, push; potwierdź, że Netlify opublikował stronę, i wyślij link użytkownikowi do otwarcia na iPhonie.

### Task 2: Klasyfikator gestów (czysta logika)

**Files:** Create `src/hands/gestures.js`, Test `tests/gestures.test.js`

**Interfaces:**
- Consumes: `GESTURE` z `config.js`.
- Produces:
  `HandFrame = { landmarks: Array<{x,y,z}> /*21, znormalizowane 0–1 w układzie wideo*/, gesture: 'Open_Palm'|'Closed_Fist'|'Pointing_Up'|'None'|string, score: number }`
  `GestureEvent = { type: 'hand_enter'|'hand_leave'|'open_palm'|'fist'|'wave'|'pinch_start'|'pinch_move'|'pinch_end', point?: {x,y} }`
  `createGestureClassifier(opts = GESTURE) → { update(frame: HandFrame|null, nowMs: number): GestureEvent[] }`
  Punkt szczypnięcia = środek między landmarkami 4 i 8. Szczypnięcie: odległość 4–8 podzielona przez długość dłoni (0→9) < `pinchOnRatio` → start; > `pinchOffRatio` → koniec (histereza).

- [ ] **Step 1:** Napisz testy (fikstury: funkcja `hand({gesture, pinchRatio, wristX})` budująca 21 punktów):
  - `'open_palm dopiero po 300 ms'`: klatki Open_Palm w t=0,100,200 → brak zdarzeń; w t=300 → `[{type:'open_palm'}]`; dalej w t=400 → brak (jedno zdarzenie na przytrzymanie).
  - `'cooldown 1200 ms po geście'`: po `fist` w t=300, kolejny Closed_Fist od t=400 do t=1400 → brak; po t≥1500+300 → `fist`.
  - `'krótkie mignięcie pięści nie odpala'`: Closed_Fist t=0..200, potem None → brak `fist`.
  - `'machanie'`: Open_Palm z nadgarstkiem x: 0.40,0.50,0.40,0.50,0.40 co 200 ms (amplituda 0.10) → `wave` najpóźniej przy 5. klatce; ta sama sekwencja z amplitudą 0.03 → brak `wave`.
  - `'szczypnięcie z histerezą'`: ratio 0.5→0.2 → `pinch_start` z `point`; 0.3 → `pinch_move`; 0.45 → `pinch_end`.
  - `'utrata dłoni kończy szczypnięcie'` (Review Focus 2): po `pinch_start`, `update(null, t)` przez 300 ms → `pinch_end`, potem `hand_leave`.
  - `'podczas szczypnięcia nie ma open_palm ani fist'`.
- [ ] **Step 2:** `npx vitest run tests/gestures.test.js` → FAIL (brak modułu).
- [ ] **Step 3:** Zaimplementuj `createGestureClassifier` w `src/hands/gestures.js`. Machanie: licz zmiany kierunku ruchu nadgarstka (landmark 0) w oknie `waveWindowMs`, każdy odcinek ≥ `waveMinAmp`; ≥ `waveMinSwings` zmian → `wave`.
- [ ] **Step 4:** test → PASS.
- [ ] **Step 5:** Commit `feat: klasyfikator gestów`.

### Task 3: Mózg kota (maszyna stanów)

**Files:** Create `src/cat/catBrain.js`, Test `tests/catBrain.test.js`

**Interfaces:**
- Consumes: `GestureEvent` (Task 2), `SLEEP_AFTER_MS`.
- Produces:
  `BrainInput = GestureEvent | {type:'appear'} | {type:'grab'} | {type:'release'} | {type:'landed'} | {type:'tap_cat'} | {type:'menu', action:'sit'|'play_dead'|'meow'|'sleep'}`
  `Action = {type:'play', clip, loop:boolean, then?:string} | {type:'sound', name:'purr'|'meow'|'meow_angry'|'blip'|'pop'} | {type:'look', target:'camera'|'hand'|'none'} | {type:'carry', on:boolean}`
  `createCatBrain(nowMs) → { state: 'hidden'|'appearing'|'idle'|'trick'|'carried'|'falling'|'sleeping', handle(input, nowMs): Action[], tick(nowMs): Action[] }`
  Uwaga: decyzję „szczypnięcie jest przy kocie” podejmuje `main.js` (Task 7) i wysyła `{type:'grab'}`; mózg nie zna ekranu.

- [ ] **Step 1:** Testy (tablica oczekiwań, akcje porównywane `toContainEqual`):
  - `appear` z `hidden` → `play jump (loop:false, then:'idle')`, `sound pop`, `look camera`; stan `appearing`, po `tick` z upływem długości skoku → `idle`.
  - z `idle`: `open_palm` → `play sit (then:'idle')` + `sound blip`; `fist` → `play death` (bez `then`, trzyma pozę do następnego zdarzenia); `wave` → `play call` + `sound meow`.
  - `hand_enter` → `look hand`; `hand_leave` → `look camera`.
  - `grab` (z dowolnego stanu poza `hidden`) → `carry on:true`, `play hit (then:'idle')`, `sound meow_angry`; stan `carried`; w `carried` gesty `open_palm/fist/wave` są ignorowane.
  - `release` → `carry on:false`, stan `falling`; `landed` → `play jump` z `then:'idle'` + `sound purr`, stan `idle`.
  - `tick` po `SLEEP_AFTER_MS` bez wejścia → `play sleep (loop:true)`, stan `sleeping`; w `sleeping` `wave` lub `tap_cat` → `play idle`, `look camera`.
  - `menu` z akcjami `sit/play_dead/meow/sleep` dają te same akcje co odpowiednie gesty.
  - (Review Focus 2) `pinch_end` w stanie `carried` traktowany jak `release`.
- [ ] **Step 2:** FAIL. **Step 3:** zaimplementuj (prosta tablica przejść, bez bibliotek). **Step 4:** PASS. **Step 5:** Commit `feat: mózg kota`.

### Task 4: Mapowanie dłoni i strażnik wydajności (czyste funkcje)

**Files:** Create `src/hands/handToWorld.js`, `src/perf/perfGuard.js`, Test `tests/handToWorld.test.js`, `tests/perfGuard.test.js`

**Interfaces:**
- Produces:
  `videoToScreen(pt:{x,y}, video:{w,h}, screen:{w,h}) → {x,y}` (piksele ekranu dla wideo wyświetlanego z `object-fit: cover`, bez lustra – tylna kamera).
  `isNearCat(screenPt:{x,y}, catRect:{x,y,w,h}, marginRatio = 0.5) → boolean` (prostokąt kota powiększony o `marginRatio` jego wielkości).
  `createPerfGuard({minFps, windowMs}) → { frame(nowMs): void, fps(): number, shouldDegrade(): boolean }` – `true`, gdy średni FPS z ostatniego okna < `minFps` przez całe okno.

- [ ] **Step 1:** Testy:
  - `videoToScreen({x:0.5,y:0.5}, {w:1280,h:720}, {w:390,h:844})` → `{x:195, y:422}`; punkt `{x:0,y:0.5}` ląduje poza lewą krawędzią (x<0) dla pionowego ekranu (przycięcie); te same dane z ekranem poziomym `{w:844,h:390}` → środek `{422,195}` (Review Focus 3).
  - `isNearCat({x:100,y:100}, {x:90,y:90,w:20,h:20})` → true; `{x:200,y:200}` → false; `{x:121,y:100}` → true (margines 50%).
  - perfGuard: klatki co 50 ms przez 3 s → `fps()≈20`, `shouldDegrade()` true; klatki co 16 ms → false; krótki spadek 0,5 s → false.
- [ ] **Step 2:** FAIL. **Step 3:** zaimplementuj. **Step 4:** PASS. **Step 5:** Commit `feat: mapowanie dłoni i strażnik wydajności`.

### Task 5: Scena AR etapu 1: kamera, kot, dźwięk, start

**Files:** Create `src/camera/cameraSource.js`, `src/scene/stage.js`, `src/scene/orientation.js`, `src/cat/catModel.js`, `src/cat/catAnimator.js`, `src/cat/procedural.js`, `src/audio/sounds.js`, `src/ui/startScreen.js`, `public/sounds/{purr,meow,meow_angry,blip,pop}.mp3`, Modify `src/main.js`, `public/LICENSES.txt`, Test `tests/sounds.test.js`, `tests/smoke.spec.js`

**Interfaces:**
- Consumes: `CAT`, `CAMERA_FOV_DEG`.
- Produces:
  `startRearCamera(videoEl) → Promise<{ stop(): void, restart(): Promise<void> }>` (`facingMode:'environment'`; odrzuca, gdy brak zgody/kamery).
  `createStage(canvas, {fovDeg}) → { scene, camera, renderer, onFrame(cb:(dt,nowMs)=>void), projectRect(obj3D) → {x,y,w,h}, screenToPlanePoint(px:{x,y}, distanceM) → THREE.Vector3 }` (przezroczyste tło, cień na niewidocznej płaszczyźnie pod kotem).
  `startOrientation(camera) → Promise<boolean>` (iOS: `DeviceOrientationEvent.requestPermission()` wywołane w obsłudze dotknięcia; false = kot przyklejony do ekranu).
  `loadCat({url, heightM, lod}) → Promise<{ root, clips, bones:{head, neck, legs:Bone[], tail:Bone[]} }>` (ukrywa drugą siatkę LOD; skaluje do `heightM`).
  `createCatAnimator(root, clips) → { play(name, {loop=false, fade=0.25, then}={}), update(dt), duration(name): number }`.
  `applyLook(bones, targetWorld: THREE.Vector3, weight, maxYaw=0.9, maxPitch=0.5)` i `applyDangle(bones, {vel: THREE.Vector3, t, weight})` – przeniesione z kodu podglądu zwierzaków (`zoo/index.html`: `stepCarry` i pętla po kościach); wywoływane po `animator.update`.
  `createSounds(baseUrl) → { unlock(): Promise<void>, play(name): void }` – `play` nigdy nie rzuca wyjątku.
  `showStartScreen(uiEl) → Promise<void>` – „Dotknij, aby obudzić kota”; rozwiązuje się po dotknięciu (w tym samym zdarzeniu: `sounds.unlock()`, `startOrientation`, `startRearCamera`).
  W `window.__kot`: `{ ready, state, catScreenRect, mode: 'camera'|'nocamera' }` dla testów.

- [ ] **Step 1:** Test `tests/sounds.test.js` › `'brak dźwięku nie psuje demo'` (Review Focus 4): podstawiony `AudioContext`, którego `resume()` odrzuca → `unlock()` się rozwiązuje, `play('meow')` nie rzuca.
- [ ] **Step 2:** Smoke testy w `tests/smoke.spec.js`:
  - `'po dotknięciu startu kot pojawia się nad kamerą'` (fałszywa kamera Chrome) → `__kot.mode==='camera'`, kot narysowany.
  - `'odmowa kamery → tryb bez kamery'` (Review Focus 1): kontekst bez uprawnienia `camera` → `__kot.mode==='nocamera'`, kot narysowany, brak błędów w konsoli.
  - `'powrót do karty wznawia obraz'` (Review Focus 5): emulacja `visibilitychange` hidden→visible → wideo gra (`!video.paused`), licznik klatek rośnie.
- [ ] **Step 3:** FAIL. **Step 4:** zaimplementuj moduły; kot stoi `CAT.distanceM` przed kamerą i `CAT.belowCameraM` poniżej, pojawia się przez `appear` z mózgu (Task 3). Dźwięki CC0 (np. Freesound z filtrem CC0) – wpisz źródła do `LICENSES.txt`.
- [ ] **Step 5:** `npm test && npm run smoke` → PASS.
- [ ] **Step 6:** Commit, push; poproś użytkownika o sprawdzenie na iPhonie: start, kot na stole, obracanie telefonu, dźwięk.

### Task 6: Rozpoznawanie dłoni na żywo

**Files:** Create `src/hands/handTracker.js`, `src/ui/gestureIndicator.js`, Modify `src/main.js`

**Interfaces:**
- Consumes: `MP`, `HandFrame` (Task 2).
- Produces: `createHandTracker({wasmBase, modelUrl, maxFps = 15}) → Promise<{ detect(video, nowMs): HandFrame|null }>` – GestureRecognizer, `runningMode:'VIDEO'`, `numHands:1`, delegat GPU z powrotem na CPU przy błędzie; `detect` wywołuje model najwyżej `maxFps` razy na sekundę, w pozostałych klatkach zwraca ostatni wynik. `showGesture(uiEl, type)` – mały wskaźnik, wyłączany parametrem `?pokaz` w adresie.

- [ ] **Step 1:** Wpięcie: w `onFrame` → `tracker.detect` → `classifier.update` → wskaźnik. W `__kot` dodaj `lastGesture`.
- [ ] **Step 2:** Smoke `'tracker startuje bez błędów'`: po starcie `__kot.handTracker === 'ready'` (model może się ładować z sieci – limit 20 s).
- [ ] **Step 3:** `npm run smoke` → PASS. Commit, push.
- [ ] **Step 4 (weryfikacja na iPhonie, z użytkownikiem):** otwarta dłoń / pięść / machanie / szczypnięcie pokazują się we wskaźniku; zanotuj płynność (FPS w `__kot`) i ewentualne poprawki progów w `config.js`.

### Task 7: Kot reaguje: gesty, wzrok, chwytanie

**Files:** Modify `src/main.js`

**Interfaces:**
- Consumes: wszystko z Task 2–6. Reguła łącząca: `pinch_start` z `isNearCat(videoToScreen(point), stage.projectRect(cat))` → `brain.handle({type:'grab'})`; podczas `carried` cel kota = `stage.screenToPlanePoint(pinch, CAT.distanceM)` + uniesienie 0,05 m, ruch ze sprężynką (jak `stepCarry` w podglądzie); `release`/`pinch_end` → spadanie z grawitacją do płaszczyzny, potem `landed`. Akcja `look hand` → cel `applyLook` = punkt dłoni na płaszczyźnie kota.

- [ ] **Step 1:** Smoke `'mózg steruje kotem'`: przez `window.__kot.inject(event)` (haczyk testowy) wyślij `open_palm` → `__kot.state==='trick'`, klip `sit`; `grab` + ruch + `release` → stan wraca do `idle` po wylądowaniu.
- [ ] **Step 2:** FAIL. **Step 3:** zaimplementuj w `main.js` (dodaj `inject` tylko gdy `import.meta.env.DEV` lub `?test`). **Step 4:** PASS. Commit, push.
- [ ] **Step 5 (iPhone):** pełny scenariusz z sekcji 5 projektu; lista poprawek do Task 9.

### Task 8: Obsługa dotykiem (zapas)

**Files:** Create `src/ui/touchFallback.js`, Modify `src/main.js`, Test `tests/smoke.spec.js`

**Interfaces:**
- Produces: `createTouchFallback(uiEl, {onMenu(action), onDragStart(px), onDragMove(px), onDragEnd(), onTapCat()})`; ikona w prawym dolnym rogu otwiera menu: „Siad”, „Padnij”, „Miau”, „Śpij”. Przeciągnięcie palcem zaczęte na kocie (`isNearCat`) = `grab`/`release` jak przy szczypnięciu.

- [ ] **Step 1:** Smoke: `'menu dotykowe wywołuje sztuczki'` (klik ikony → „Padnij” → klip `death`); `'przeciągnięcie kota palcem'` (mysz na `catScreenRect`, ruch o 100 px → stan `carried`, puszczenie → `idle`).
- [ ] **Step 2:** FAIL. **Step 3:** zaimplementuj. **Step 4:** PASS. Commit, push.

### Task 9: Dopracowanie efektu „wow” i wprowadzenie

**Files:** Create `src/ui/onboarding.js`, Test `tests/onboarding.test.js`, Modify `src/main.js`, `src/scene/stage.js`, `src/cat/procedural.js`

**Interfaces:**
- Produces: `createOnboarding(steps = ['open_palm','fist','pinch_start']) → { current(): string|null, onEvent(type): boolean, skip(): void }` + render podpowiedzi (ikona dłoni + krótki tekst: „Pokaż otwartą dłoń”, „Zaciśnij pięść”, „Złap kota w dwa palce”, przycisk „Pomiń”).
  Strażnik wydajności (Task 4) w pętli: `shouldDegrade()` → zatrzymaj tracker, włącz tryb dotykowy, pokaż dyskretną informację „Tryb dotykowy”.

- [ ] **Step 1:** Testy onboardingu: kolejność kroków; zdarzenie spoza bieżącego kroku nie przesuwa; `skip()` → `current()===null`; zdarzenie dotykowe z menu zalicza odpowiadający krok.
- [ ] **Step 2:** FAIL → zaimplementuj → PASS.
- [ ] **Step 3:** Wygląd (decyzja wykonawcy w duchu „ciepło, uroczo, minimalnie”): błysk przy pojawieniu, miękki cień, otrząśnięcie po wylądowaniu (klip `hit` po `jump`), wymachiwanie łapkami w `applyDangle` z większą amplitudą przy szybkim ruchu.
- [ ] **Step 4:** Smoke: `'wolny telefon przechodzi w tryb dotykowy'` (podstawiony zegar: FPS 15 przez 3 s → `__kot.mode==='touch'`).
- [ ] **Step 5:** `npm test && npm run smoke` → PASS. Commit, push. **iPhone:** przegląd z użytkownikiem; ostatnie poprawki.

### Task 10: Etap 2 – próba (dzień 2), decyzja „idziemy / nie idziemy”

**Files:** Create `spike/xr8-hands.html`, `spike/xr8-hands.js` (wyrzucane po próbie)

**Interfaces:**
- Produces: decyzję zapisaną w `docs/decyzja-etap2.md`: FPS renderu i FPS dłoni na iPhonie użytkownika, czy kot trzyma się blatu, czy MediaPipe dostaje klatki z kamery 8th Wall.

- [ ] **Step 1:** Strona próbna: `@8thwall/engine-binary@1.0.0` (z paczki, z notą licencyjną), three.js, kostka 12 cm postawiona stuknięciem; klatka kamery z potoku 8th Wall przekazana do `createHandTracker` (Task 6) co 2. klatkę.
- [ ] **Step 2:** Publikacja pod `/spike/`, test na iPhonie z użytkownikiem.
- [ ] **Step 3:** Kryterium „idziemy”: render ≥ 30 kl./s, dłoń wykrywana ≥ 10 razy/s, kostka stabilna przy obchodzeniu, bez grzania po 3 min. Inaczej etap 2 przesuwamy na po pokazie, a Task 11 pomijamy.

### Task 11: Etap 2 – kot na prawdziwym stole (tylko jeśli Task 10 = „idziemy”)

**Files:** Create `src/ar/xr8Source.js`, Modify `src/main.js`, `src/scene/stage.js`

**Interfaces:**
- Produces: `startXr8({canvas, onFrame(videoFrame, cameraPose)}) → Promise<{ placeAt(screenPx): THREE.Vector3|null, stop() }>`; tryb `__kot.mode==='slam'`. Po starcie: podpowiedź „Wskaż stół i stuknij”, kot pojawia się w trafionym punkcie. Na urządzeniu, gdzie 8th Wall nie wystartuje → automatycznie etap 1.

- [ ] **Step 1:** Smoke: `'bez wsparcia SLAM wraca do etapu 1'` (desktop Chrome → `mode` ≠ `slam`, kot widoczny).
- [ ] **Step 2:** FAIL → zaimplementuj → PASS. Commit, push. **iPhone:** obejście kota dookoła, cały scenariusz.

### Task 12: Gotowość na pokaz

**Files:** Create `docs/prezenter.md`, `docs/prezenter.pdf` (lub strona `public/prezenter.html`), film `docs/demo-zapas.mp4`

- [ ] **Step 1:** Ściąga (1 strona, po polsku): link + kod QR, jak zacząć, trzy gesty, chwytanie, co zrobić gdy: brak dłoni/ciemno (menu dotykowe), brak internetu lub awaria (film zapasowy), wyciszony telefon (dźwięk opcjonalny).
- [ ] **Step 2:** Film zapasowy ~30 s: nagrywa użytkownik nagrywaniem ekranu iPhone'a według scenariusza; wgranie do `docs/`.
- [ ] **Step 3:** Lista kontrolna przed pokazem (w ściądze): test na telefonie prezentera dzień wcześniej, `?pokaz` w linku (bez wskaźnika gestów), jasne światło, jednolity blat.
- [ ] **Step 3b:** Pomiar startu: pierwszy obraz kota po dotknięciu startu < 5 s na internecie mobilnym (iPhone, Safari, wyłączone Wi-Fi); jeśli dłużej – wczytuj kota przed modelem dłoni i pokazuj go od razu, model dłoni dociąga się w tle.
- [ ] **Step 3c:** Test na co najmniej jednym telefonie z Androidem (Chrome) i jednym starszym iPhonie, jeśli są dostępne.
- [ ] **Step 4:** Ostatni build na Netlify, commit `docs: ściąga i film zapasowy`.

## Harmonogram (5 dni)

| Dzień | Zadania |
|---|---|
| 1 | Task 1–4 (szkielet, publikacja, cała czysta logika) |
| 2 | Task 5–6 + **Task 10 (próba etapu 2)** |
| 3 | Task 7–8 (pełny scenariusz, dotyk) |
| 4 | Task 9 (dopracowanie) + Task 11, jeśli próba wyszła |
| 5 | Testy na różnych telefonach, Task 12 |
