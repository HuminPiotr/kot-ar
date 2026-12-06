# Kot AR – kartki-znaczniki: kółko (dom kota) i krzyżyk (kryjówka skarbu)

Zatwierdzone przez użytkownika 2026-12-06 (karty wydrukowane, „czy aplikacja jest gotowa?” po opisie planu).

## Po co
Na iPhonie w przeglądarce śledzenie 8th Wall dryfuje: po odejściu i powrocie kot stoi gdzie indziej i ma inny rozmiar, skarb wyskakuje obok kryjówki. Wydrukowane karty to znaczniki obrazkowe 8th Wall (`imageTargetData` z obrazków w `public/targets/`): wszystko liczone względem karty wraca na miejsce, gdy kamera ją widzi.

## Zachowanie
1. Start pełnego AR: podpowiedź „Skieruj telefon na kartkę z kółkiem”. Wykrycie kółka → kot wyskakuje na kartce (bez stukania), rozmiar wg kartki (wysokość kota = 1,3 × szerokość karty).
2. Kółko = kotwica: przy każdym `imagefound/imageupdated` przesunięcie/obrót/skala między poprzednią a nową pozycją karty stosowane do kota, podłogi, celu chodu, kryjówki i skrzyni (wygładzone).
3. „Ukryj skarb” (menu): podpowiedź „Podejdź do kartki z krzyżykiem i skieruj na nią telefon” → wykrycie krzyżyka zapamiętuje kryjówkę (pozycja karty) → „Skarb ukryty 🤫”.
4. 👍: kot prowadzi do kryjówki (jak dotąd). Gdy kamera zobaczy krzyżyk (poza trybem ukrywania) → skrzynia wyskakuje dokładnie na krzyżyku; prowadzący kot kończy (siada). Gdy krzyżyk nie był pokazany przy ukrywaniu – skrzynia i tak wyskakuje po jego znalezieniu.
5. Brak kółka przez 8 s → dodatkowo celownik (stary sposób, stuknięcie). Wykrycie kółka później przejmuje.
6. „Postaw ponownie” → znowu szukanie kółka (z celownikiem po 8 s).

## Ograniczenia (z testów na sztucznym filmie)
Wykrywanie z ~1 m (telefon na wysokości 1,3 m) i z bliska; z 2 m nie. Druk czarno-biały działa.
