# Kot AR – etap 3: „Chodź za mną”, kot idzie za tobą, lądowanie na meblach, szlif

Zatwierdzone przez użytkownika 2026-12-05 („ok”). Uzupełnia `2026-12-04-kot-ar-demo-design.md` (etap 3).

## Po co
Pomost do opowieści o grach miejskich (kot jako przewodnik) i mocniejsze wrażenie „żywego” zwierzaka. Etap 2 (pełny AR na podłodze) działa na iPhonie.

## Zachowania
1. **Chodź za mną (prowadzenie):** gest 👍 (MediaPipe `Thumb_Up`, te same zasady trzymania co inne pozy) albo przycisk „Chodź” w menu łapki. Kot odwraca się, idzie chodem ok. 1 m od kamery, staje, odwraca się, `call` + miau. Gdy podejdziesz bliżej niż ~1 m – kolejny odcinek. Po 3 odcinkach siada i mruczy. Inny gest / chwyt przerywa. W etapie 1 (bez śledzenia pozycji) kolejny odcinek startuje sam po ~2,5 s.
2. **Idzie za tobą (wyłączone 2026-12-05 na prośbę użytkownika – `SLAM.follow = false`):** tylko w pełnym AR. Gdy kamera jest dalej niż ~2 m (w poziomie) przez ≥ 1 s, kot idzie (daleko: biegnie) do punktu ~1 m przed kamerą, siada przodem do ciebie. Śpiący kot budzi się i idzie. Wyłączone w trakcie prowadzenia, niesienia, spadania.
3. **Lądowanie na meblach:** po upuszczeniu w pełnym AR kot ląduje na najwyższych punktach 8th Wall pod sobą (łóżko, stół, kanapa), inaczej na podłodze.
4. **Szlif:** napis „Ładuję rozpoznawanie dłoni…”; `navigator.audioSession.type = 'playback'` gdzie jest; płynniejsze przejścia (0,35 s); pogłaskanie w trakcie sztuczki wraca do `idle`.

## Nie-cele / ograniczenia
Kot nie omija przeszkód (przeglądarka nie zna kształtu otoczenia). Chód po meblu odbywa się na jego wysokości (bez zeskakiwania). Pełne rozpoznawanie otoczenia (LiDAR, płaszczyzny mebli) – dopiero natywnie, po pokazie.

## Decyzje budującego (moje)
- Odległości w wysokościach kota `h` (skala świata w trybie `responsive` jest umowna): odcinek 3h, „blisko” < 3h, „daleko” > 5h, bieg > 8h, cel 2h przed kamerą; chód 1,2h/s, bieg 3h/s.
- Mózg kota emituje `{type:'walk', mode:'guide'|'follow', pace}` i `{type:'face', target:'camera'}`; ruch liczy `main.js`, a dojście zgłasza wejściem `arrived`; bliskość/oddalenie – wejściami `near` / `far`.
- Współrzędne obrazu z kamery dla hitTest liczone z wycinka (`screenToFeed`), bo ekran pokazuje wycinek obrazu.
