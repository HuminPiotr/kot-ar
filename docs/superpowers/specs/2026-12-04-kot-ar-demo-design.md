# Kot AR – demo dla inwestorów (projekt)

Data: 2026-12-04
Status: do zatwierdzenia
Termin: **5 dni** (pokaz dla inwestorów)
Folder projektu: Dokumenty/Vibe/GameMaster

## 1. Intencja i powód

Chcę pokazać inwestorom, z którymi mogę w przyszłości robić **gry miejskie z elementami AR**, krótkie demo, które wywoła **mocny, pozytywny efekt** („wow”). Demo to żywy, uroczy kot w rozszerzonej rzeczywistości na iPhonie: stoi na prawdziwym stole, zauważa mnie, reaguje na gesty dłoni, mogę go podnieść i przenieść.

Demo sprzedaje technologię i emocję. Wątek miejski (gry terenowe) opowiadam na prezentacji; w demo jest najwyżej jedna zapowiedź (patrz etap 3).

Demo pokazuje **inna osoba** (nie ja), na telefonie, którego model nie jest znany; inwestorzy mogą też otworzyć link na własnych telefonach.

Miara sukcesu: inwestor, który zobaczy demo albo sam je uruchomi na swoim telefonie, uśmiecha się w pierwszych sekundach, chce sam spróbować gestu i zapamiętuje moment, w którym kot na niego spojrzał lub zwisał w palcach.

## 2. Cele, nie-cele, anty-cele

**Cele**
- Działa z linku, bez instalowania aplikacji, w Safari na iPhonie **i** w Chrome na Androidzie, na nieznanych telefonach (także kilkuletnich). Na słabszym telefonie demo nadal działa, najwyżej z prostszym trybem (patrz sekcja 6).
- Szybki start: pierwszy obraz kota w ciągu kilku sekund na zwykłym internecie mobilnym.
- Osoba, która pierwszy raz widzi demo, wie, jakie gesty zrobić (krótkie wprowadzenie, sekcja 5).
- Kot stoi stabilnie na wykrytej powierzchni (stół, podłoga) i można go obejść dookoła (etap 2).
- Scenariusz „wow” (sekcja 5) działa od początku do końca, płynnie.
- Każdą reakcję da się wywołać także dotykiem, gdy gesty zawiodą.

**Nie-cele (świadomie pomijamy)**
- GPS, rozpoznawanie miejsc (VPS), mapy, wiele lokalizacji.
- Więcej niż jeden zwierzak naraz, wybór zwierzaka, zapis stanu, konta, sklep z aplikacjami.
- Chowanie się kota za prawdziwymi przedmiotami (okluzja), multiplayer.
- Rozbudowany interfejs, menu, ustawienia.

**Anty-cele (porażka, nawet jeśli „technicznie działa”)**
- Pokaz się zacina: kot drga, „pływa”, sztuczki odpalają się same z przypadkowych ruchów ręki.
- Długie ładowanie lub czarny ekran na starcie przy inwestorze.
- Ekran pełen instrukcji i przycisków zamiast kota.
- Telefon wyraźnie grzeje się lub zwalnia w ciągu kilku minut pokazu.

## 3. Etapy

**Na 5 dni dostarczamy dopracowany etap 1 + film zapasowy + ściągę dla prezentera.** Etap 2 wchodzi tylko, jeśli jego najtrudniejsza część (wspólna kamera dla SLAM i MediaPipe) zadziała w próbie na początku prac (dzień 2); w przeciwnym razie zostaje na po pokazie. Etap 3 jest poza tym terminem.

1. **Etap 1 – „lekki AR” (tryb B):** obraz z tylnej kamery, kot nad nim (bez śledzenia świata, osadzenie na wirtualnej płaszczyźnie przed kamerą, stabilizowane żyroskopem), rozpoznawanie dłoni i gestów, cały scenariusz z sekcji 5, dźwięk, awaryjny dotyk. Cel: sprawdzić, czy gesty działają pewnie i czy zabawa jest fajna, oraz zmierzyć wydajność na iPhonie.
2. **Etap 2 – pełny AR (tryb A):** śledzenie świata (SLAM) z silnika 8th Wall; kot stoi na prawdziwej powierzchni wskazanej stuknięciem, można go obejść. Gesty i scenariusz bez zmian.
3. **Etap 3 – jeden element „miejski” (dopiero gdy etap 2 działa płynnie):** test na chodniku na zewnątrz i zakończenie, w którym kot odchodzi kilka kroków i odwraca się, jakby wołał „chodź za mną”.

Między etapami: krótki test na telefonie, decyzja o przejściu dalej.

## 4. Podejścia (rozważone)

| Podejście | Za | Przeciw |
|---|---|---|
| **A. Przeglądarka z pełnym AR** (8th Wall SLAM + three.js + MediaPipe) | Działa z linku na iPhonie i Androidzie, inwestor uruchomi sam; szybkie poprawki (odświeżenie strony) | Dwa systemy rozpoznawania obrazu naraz (wydajność, grzanie); śledzenie słabsze niż natywne; silnik SLAM zamknięty, utrzymywany przez społeczność |
| **B. Przeglądarka „lekka”** (kamera + MediaPipe + żyroskop, bez SLAM) | Najszybsza do zrobienia; sprawdza najważniejsze – gesty i emocję | Kot nie trzyma się świata przy chodzeniu |
| **C. Unity natywnie** (AR Foundation/ARKit + MediaPipe) | Najlepsze śledzenie i wydajność | Instalacja Unity (~15–20 GB) i Xcode, budowanie aplikacji przy każdej zmianie, trudniej dać inwestorowi do ręki |

**Wybór:** B jako etap 1, potem A jako etap 2. C tylko jeśli przeglądarka okaże się za wolna na iPhonie. Powód: celem jest efekt na pokazie i możliwość wysłania linku; przeglądarka daje najkrótszą drogę do dopracowanego wrażenia. Wybór zatwierdzony w rozmowie.

## 5. Scenariusz demo (zatwierdzony)

Około minuty, w tej kolejności, ale każdy element działa też samodzielnie (pokaz nie musi iść po kolei):

1. **Start:** ekran z napisem w stylu „Dotknij, aby obudzić kota” (jedno dotknięcie = zgoda na kamerę + odblokowanie dźwięku w iOS). W etapie 2 dodatkowo: wskazanie powierzchni i stuknięcie.
2. **Pojawienie się:** kot wyskakuje z delikatnego błysku, ląduje z małym podskokiem, mruga. Pod nim miękki cień.
3. **Kontakt:** kot obraca głowę w stronę telefonu (patrzy na mnie). Gdy dłoń wchodzi w kadr, przenosi wzrok na dłoń i śledzi ją.
4. **Sztuczki (gesty):**
   - otwarta dłoń → **siad** (`sit`)
   - pięść („bang!”) → **padnij** (`death`)
   - machanie dłonią → **miauknięcie** (`call` + dźwięk)
5. **Dotyk:** szczypnięcie (kciuk + palec wskazujący) przy kocie → kot zostaje złapany: zwisa, macha łapkami, miauczy z oburzenia, podąża za palcami z lekkim opóźnieniem. Rozwarcie palców → kot spada, ląduje, otrząsa się, mruczy.
6. **Zakończenie:** kot zasypia zwinięty (`sleep`). (W etapie 3 alternatywnie: odchodzi kilka kroków i odwraca się „chodź za mną”.)

**Dźwięk:** mruczenie, miauknięcia (zwykłe i „oburzone”), cichy dźwięk potwierdzenia rozpoznanego gestu. Darmowe dźwięki CC0.

**Podpowiedzi (wprowadzenie):** ponieważ demo uruchamiają osoby, które widzą je pierwszy raz, po pojawieniu się kota wyświetlają się kolejno trzy krótkie, ilustrowane podpowiedzi (np. „Pokaż otwartą dłoń”, „Zaciśnij pięść”, „Złap kota w dwa palce”); każda znika po wykonaniu gestu, można je pominąć. Później ekran jest czysty – tylko kot. Mały, dyskretny wskaźnik rozpoznanego gestu (przydatny przy testach; da się go wyłączyć na pokaz).

**Awaryjny dotyk:** każdą reakcję da się wywołać bez gestów: przeciągnięcie kota palcem = podniesienie i przeniesienie; dyskretna ikona w rogu otwiera mały zestaw akcji (siad, padnij, miau, sen).

## 6. Decyzje techniczne

Ustalone w rozmowie:
- Platforma testowa: **iPhone, Safari**. Strona internetowa, nie aplikacja.
- Rozmiar kota: **miniaturka, ok. 10–15 cm** (jak figurka na stole), żeby mieścił się w kadrze obok dłoni i dało się go złapać w dwa palce.
- Model: **kot Vuena** (`zwierzaki/kot.glb`, CC0), 12 animacji: idle, idle_alt, walk, run, jump, eat, sit, sleep, attack, call, hit, death. W pliku jest wersja mobilna (LOD1, ~2,5 tys. trójkątów) – używamy jej na telefonie, jeśli LOD0 obniża płynność.
- Rozpoznawanie dłoni: **MediaPipe (wersja web)**.
- Etap 2: **silnik 8th Wall (Distributed Engine Binary z SLAM)**. Licencja pozwala na użycie komercyjne jako część większego produktu; nie wolno go modyfikować ani dekompilować; dołączona nota o prawach autorskich musi zostać (z npm/jsdelivr jest w paczce).

Moje decyzje (do korekty):
- **Brakujące ruchy** (otrząsanie się, podskok przy lądowaniu, wymachiwanie łapkami) robimy z istniejących animacji (`hit`, `jump`) i ruchu kości w kodzie – bez nowych animacji. Mruganie i zasypianie w kłębek są w modelu (`idle`, `sleep`).
- **Zakończenie:** kot zasypia sam po ok. 20 s bez interakcji (albo z menu dotykowego); machnięcie dłonią lub stuknięcie go budzi.
- **Słabszy telefon:** demo samo mierzy płynność; jeśli rozpoznawanie dłoni za bardzo spowalnia, przechodzi w tryb dotykowy i dyskretnie to sygnalizuje, zamiast się zacinać. Telefon bez dostępu do kamery dostaje kota na neutralnym tle z obsługą dotykiem.
- **Ściąga dla prezentera:** jedna strona: jak uruchomić, jakie gesty, co zrobić, gdy coś nie działa (dotyk, film zapasowy).
- **three.js** do renderowania (ten sam, co na stronie podglądu zwierzaków; tam już działa chwytanie i zwisanie kota – kod do ponownego użycia).
- **Gesty:** MediaPipe Gesture Recognizer (ma wbudowane „Open_Palm”, „Closed_Fist”) + własna detekcja szczypnięcia (odległość kciuk–wskazujący) i machania (oscylacja otwartej dłoni w poziomie). Gest musi być utrzymany ok. 0,3 s, a po sztuczce jest krótka przerwa, żeby przypadkowe ruchy nie odpalały reakcji.
- **Patrzenie na dłoń/telefon** i **zwisanie** robione w kodzie (obrót kości głowy i szyi z ograniczeniem kąta; zwisanie jak na stronie podglądu), bez nowych animacji.
- **Hosting:** darmowy statyczny hosting z HTTPS, który pozwala później wyłączyć link (np. Netlify); wymaga założenia konta przez właściciela projektu przy pierwszej publikacji. Kod nie musi być publiczny.
- **Zapas na pokaz:** nagranie ok. 30 s wideo z działania demo.
- Pliki projektu w `Dokumenty/Vibe/GameMaster/kot-ar/`. Kod chwytania i zwisania kota z podglądu zwierzaków (zwykły three.js) przenosimy do projektu.

## 7. Ograniczenia i ryzyka

- **iOS Safari nie ma WebXR AR** – dlatego w etapie 2 SLAM daje 8th Wall, nie przeglądarka.
- **Wydajność:** SLAM + rozpoznawanie dłoni + render na jednym telefonie. Rozpoznawanie dłoni może działać rzadziej niż render (np. co 2. klatkę) – kot ma być płynny nawet gdy gesty są wolniejsze. Cel: płynny obraz (~30+ kl./s) na typowym iPhonie z ostatnich ~4 lat, brak wyraźnego grzania przez 5 minut pokazu. Model telefonu prezentera nie jest znany, więc testujemy na moim iPhonie i dbamy o tryb awaryjny.
- **Wspólna kamera w etapie 2:** 8th Wall przejmuje kamerę; klatki do MediaPipe trzeba pobrać z jego potoku kamery. To największe ryzyko techniczne etapu 2 – sprawdzić na początku etapu 2, zanim przeniesie się resztę.
- **Dłoń przed tylną kamerą:** użytkownik trzyma telefon jedną ręką, gestykuluje drugą; dłoń jest blisko obiektywu. Progi rozpoznawania muszą to uwzględniać (testy na żywo).
- **Światło:** słabe światło psuje i SLAM, i rozpoznawanie dłoni – stąd awaryjny dotyk.
- **Dźwięk w iOS** wymaga dotknięcia ekranu przed odtworzeniem – załatwia to ekran startowy.
- Strona z podglądem zwierzaków (artefakt) blokuje kamerę, więc nie nadaje się do testów AR; demo musi być na osobnym hostingu.

## 8. Co zostaje dla wykonawcy

- Struktura kodu, narzędzia budowania, sposób pobierania klatek z kamery dla MediaPipe.
- Dokładne progi gestów i czasy (dobrane w testach na iPhonie).
- Wygląd błysku przy pojawieniu się, cienia, ekranu startowego i ikony podpowiedzi – w duchu „ciepło, uroczo, minimalnie”.
- Dobór konkretnych dźwięków CC0.
- Mechanizm stabilizacji kota w etapie 1 (żyroskop).
