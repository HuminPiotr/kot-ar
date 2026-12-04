# Decyzja: etap 2 (pełny AR z 8th Wall) – IDZIEMY

Data: 2026-12-04, test na iPhonie użytkownika, strona `/spike/`.

- Render + dłonie razem: **45–50 kl./s** (próg: ≥ 30).
- MediaPipe dostaje klatki z kamery 8th Wall: **tak**, dłoń i gesty wykrywane.
- Kropki dłoni: nie są odwrócone (`XR_FLIP_PIXELS = false`); w pierwszych próbach leżały nad dłonią i przesunięte w bok – prawdopodobnie przez płótno 300×150 (poprawione), do sprawdzenia w demo z `?kropki`.
- Kot pojawia się po stuknięciu, ale z różną wielkością zależnie od miejsca stuknięcia → trafienia na złej głębokości (podłoga / punkty tuż przy aparacie). W demo: tylko punkty 0,2–1,5 m, stuknięcie dopiero przy śledzeniu NORMAL.
- Trzymanie się blatu przy chodzeniu i nagrzewanie: jeszcze niesprawdzone – do potwierdzenia w demo.

Decyzja użytkownika: „myślę że jest okej” → Task 11.
