# Kot AR – ukryty skarb (skrzynia z kluczem) i ekwipunek

Projekt do zatwierdzenia, 2026-12-05. Rozwija „chodź za mną” z `2026-12-05-kot-ar-etap3-design.md`.

## Po co
Na pokazie dla inwestorów (gry miejskie z AR): kot nie prowadzi już „donikąd”, tylko do skarbu, który ukrył prezenter. To rdzeń gry miejskiej – szukanie i zbieranie – pokazany w jednym pokoju.

## Przebieg (ustalone z użytkownikiem)
1. **Prezenter ukrywa skarb** przed pokazem, w tym samym uruchomieniu strony. Inwestor potem szuka (tym samym telefonem) albo prezenter pokazuje znalezienie sam.
2. **👍 (albo „Chodź”)** – kot prowadzi do skarbu: idzie odcinek, odwraca się i woła, czeka aż podejdziesz, idzie dalej – aż do kryjówki.
3. **Przy kryjówce** pojawia się **skrzynia**, otwiera się, wyskakuje z niej **złoty klucz**.
4. **Klucz bierzesz** i trafia do **ekwipunku**. Klucz jest tylko trofeum (nic nie robi).

## Moje propozycje (do poprawienia)
- **Ukrywanie:** w menu łapki pozycja „Ukryj skarb” (tylko w pełnym AR). Pojawia się kółko celownika jak przy stawianiu kota, podpowiedź „Wskaż kryjówkę i stuknij”; po stuknięciu krótki napis „Skarb ukryty 🤫”. Nic na ekranie nie zdradza kryjówki. Ponowne ukrycie zastępuje poprzednie.
- **Prowadzenie do skarbu:** odcinki do 2 wysokości kota (zmiana po teście na iPhonie: przy 3 kot za bardzo „malał”) w stronę kryjówki, tyle ile trzeba (nie stałe 3). Ostatni odcinek kończy się 1,2 wysokości kota przed kryjówką (skrzynia wyskakuje dokładnie we wskazanym miejscu); kot siada i miauczy. Bez ukrytego skarbu 👍 działa jak dziś.
- **Skrzynia:** wyskakuje z błyskiem, gdy kot dojdzie. **Otwiera się, gdy podejdziesz bliżej niż ~2 wysokości kota albo stukniesz w nią** (animacja `Chest_Open` z modelu, 0,75 s), błysk, klucz unosi się nad skrzynią i powoli się obraca.
- **Branie klucza:** szczypnięcie przy kluczu albo stuknięcie w niego → klucz „wlatuje” do ekwipunku; kot się cieszy (podskok + mruczenie).
- **Ekwipunek:** pasek 3 miejsc w lewym dolnym rogu, pokazuje się po pierwszym przedmiocie; ikona klucza to jego obrazek z tego samego modelu. Ekwipunek żyje do odświeżenia strony.
- **Wersja uproszczona** (plan B / bez pełnego AR): nie da się ukryć skarbu w pokoju, więc „Ukryj skarb” się nie pokazuje; zamiast tego po trzecim odcinku „chodź za mną” skrzynia pojawia się obok kota – nagroda działa też w planie B.
- **Wielkości:** skrzynia ok. 0,6 wysokości kota, klucz ok. 0,4.

## Podejścia (wybrane: B)
- **A) Bryły w kodzie** – pewne, ale prostsze wizualnie (zapas, gdyby modele zawiodły).
- **B) Gotowe modele CC0** – wybrane zgodnie z decyzją użytkownika („jeśli mają animacje – weź je”): skrzynia „Chest” i klucz „Key” autorstwa Quaternius (CC0), skrzynia ma animację `Chest_Open` i monety w środku. Uznanie autorstwa w `LICENSES.txt`.
- **C) Pół na pół** – niepotrzebne, B ma wszystko.

## Nie-cele / ograniczenia
- Skarb nie przetrwa odświeżenia strony ani zmiany telefonu (silnik AR w przeglądarce nie pamięta pokoju).
- Przy chodzeniu śledzenie dryfuje – kryjówka może „przesunąć się” o kilkadziesiąt cm.
- Jeden skarb naraz; klucz niczego nie otwiera; kot nie omija przeszkód.

## Anty-cele
- Zdradzenie kryjówki przed dojściem (np. widoczny znacznik).
- Inwestor zostaje bez dalszego kroku – każdy etap ma podpowiedź na ekranie.
