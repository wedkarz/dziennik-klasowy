# Dziennik Klasowy · School and class concepts

Open [index.html](index.html) locally or install preview dependencies with `npm ci --prefix concepts`, run `node concepts/serve.mjs` from the repository root and visit [the gallery](http://127.0.0.1:3190/). Keep the sibling file `public/class.jpg` when copying this folder.

Star two designs, then choose Compare. Switch either design with its menu. Mobile limits each page to 390 px. The arrow opens a standalone responsive page. The shortlist stays in the current browser when local storage is available.

The designs explore different first actions for the same fictional class. Try finding a classmate, opening an old photo or planning a reunion. All people, dates, places and conversations are illustrative. The original concepts store interactions in memory. See below for the 11B demo. These prototypes are isolated from the application and its database.

## 11B · Dziennik klasowy

[Otwórz dziennik](school.html?d=21) lub [porównaj z 11](index.html#compare/11/21). Na telefonie zakładki przełączają strony zeszytu. Odwróć pierwsze zdjęcie, a następnie zmień rok szkolny i sprawdź, jak zmienia się klasa. Numery na liście wynikają z alfabetycznego porządku nazwisk. Dane są przykładowe.

![Dziennik klasowy](shots/21.jpg)

[Podgląd na telefonie](shots/21-mobile.jpg)

Najważniejszą inspiracją były [archiwalne dzienniki lekcyjne, s. 75](https://ssah.szczecin.pl/files/SSAH_2018.pdf#page=75). Wzięliśmy z nich podział na rubryki i numerację. W poszukiwaniach pomogły też [School Yearbook Design](https://dribbble.com/shots/26298015-School-Yearbook-Design), [Scrapbook Studio](https://dribbble.com/shots/27204907-Scrapbook-Studio-Craft-Memories-into-Stories) oraz [identyfikacja studia Cocolia](https://www.itsnicethat.com/articles/cocolia). Znak książki i rysunki grup powstały w SVG na potrzeby prototypu.

### Albumy i przypisywanie profili

[Badanie mechanizmów NK](../docs/nk-galeria-i-tozsamosc.md) oddziela źródła historyczne od propozycji „To ja”. Do uruchomienia wersji serwerowej zainstaluj zależności w katalogu głównym (`npm ci`) i w podglądzie (`npm ci --prefix concepts`), a następnie uruchom `node concepts/serve.mjs`.

[Galeria](http://127.0.0.1:3190/school.html?d=21#photos) i [zdjęcie](http://127.0.0.1:3190/school.html?d=21#photos/0) mają własne adresy. Widok klasy zaczyna się od zdjęć ze wszystkich lat. Zalogowani mogą dopisywać osoby bez kont, dodawać fotografie, komentować i uzupełniać opisy z historią zmian. Albumy są widoczne dla wszystkich użytkowników lokalnego podglądu.

1. Wybierz „Zaloguj się” i „Utwórz konto”. Kliknij nazwę szkoły, aby dodać nową szkołę z pierwszą klasą. Twórca szkoły i twórca oddziału otrzymują uprawnienia osobno. Operacje sprawdza serwer.
2. Na liście klasy dopisz fikcyjną osobę. W drugiej sesji utwórz inne konto i otwórz tę samą szkołę, klasę i osobę. Wybierz „To ja”. Użytkownik może mieć jeden potwierdzony profil z wieloma okresami nauki.
3. Na koncie twórcy klasy wejdź w „Moje konto” i rozpatrz wniosek. Po zatwierdzeniu właściciel edytuje imię, nazwisko, opis i historię nauki. Nie można zatwierdzać własnego zgłoszenia. Przy wielu zgłoszeniach do tego samego wpisu reszta zostaje odrzucona po pierwszej akceptacji.
4. Przykładową szkołą i trzema początkowymi klasami zarządza konto `kronikarz`. Losowe hasło dla lokalnego operatora zapisuje się przy pierwszej inicjalizacji w `~/.dk-preview/kronikarz.txt`. Nie udostępniaj pliku. Zmienna `BOOK_DIR` zmienia katalog danych. Baza SQLite zawiera dane galerii, członkostw i kont. Sesje przechowywane są w pamięci serwera do restartu lub wygaśnięcia po 24 h. Konto czatu demo pozostaje odrębne.

To nadal lokalny prototyp. W trybie plikowym można przeglądać przykładowy album. Czat, plan i kadra nadal korzystają z demonstracyjnego otoczenia. Test integracyjny wymaga pustego środowiska lub osobnego katalogu danych. W drugim terminalu uruchom `node concepts/check-book.mjs` przy serwerze testowym na porcie 3191.

### Grupy i czat na żywo

Uruchom serwer podglądu z katalogu repozytorium po `npm ci --prefix concepts` poleceniem `node concepts/serve.mjs`. Otwórz [grupy](http://127.0.0.1:3190/school.html?d=21#groups) lub [rozmowy Anny](http://127.0.0.1:3190/school.html?d=21#chat) i [rozmowy Pawła](http://127.0.0.1:3190/school.html?d=21&as=1#chat) w osobnych oknach. Zmień filtr na „Prywatne”. Przy nazwie rozmowy pierwsza ikona przypina okienko w dzienniku, druga otwiera okno przeglądarki. Liczniki dotyczą bieżącego widoku. Powiadomienia systemowe wymagają zgody przeglądarki i otwartej karty w tle.

Czat demonstracyjny używa [pokojów Socket.IO](https://socket.io/docs/v4/rooms/). Serwer nasłuchuje na 127.0.0.1. Każdy może wybrać dowolne z 12 fikcyjnych kont przez parametr as. Skład historyczny grupy opisuje jej uczestników w szkole. Kanały wspólne są otwarte dla wszystkich kont demo. Wiadomości prywatne trafiają do sesji danej pary kont. Brak uwierzytelnienia wyklucza używanie prawdziwych danych. Serwer przechowuje w pamięci maksymalnie 2000 ostatnich wiadomości łącznie, klient wyświetla do 200 na rozmowę. Restart usuwa wiadomości. Wyłącznie lokalnie dopisani uczniowie nie mają kont czatu.

Test rozmów używa trzech sesji i osobnego okna. Uruchom oddzielny serwer przez `PREVIEW_PORT=3191 node concepts/serve.mjs` i wykonaj w drugim terminalu `PREVIEW_PORT=3191 node concepts/check-live.mjs`. Test tworzy grupę i wysyła testowe wiadomości. Wymaga Playwright z głównego projektu.

### Historia klasy w wariancie 11B

- [Klasy](school.html?d=21#classes) pokazują skład oddziału na konkretny dzień. Klasa B z lat 1994–1998 ma jedną tożsamość i wspólny czat. Jej oznaczenie zmienia się od I B do IV B. Przy zakładaniu oddziału można wybrać cykl od roku do ośmiu lat.
- Wybierz 1995/96 i porównaj 31 stycznia z 1 lutego 1996. Julia przechodzi z II A do II B. Tomek po roku w I B powtarza pierwszą klasę w I C. Wybierz inną klasę, kliknij „Zapisz mnie” i podaj daty. Przy przeniesieniu można skrócić poprzedni wpis do dnia poprzedzającego zmianę.
- [Kadra](school.html?d=21#staff) łączy nauczycieli z oddziałami na podstawie planu. Wychowawcę wybiera się dla konkretnego roku.
- [Plan lekcji](school.html?d=21#plan) zawiera osobny tydzień dla każdego semestru. Kliknięcie pola pozwala dodać, zmienić albo usunąć lekcję.

Prototyp przyjmuje rok od 1 września do 31 sierpnia i początek drugiego semestru 1 lutego. Obie daty przynależności są wliczane. Wariant plikowy i pozostałe formularze demonstracyjne używają pamięci karty. W trybie serwerowym dane klas, uczniów i galerii pochodzą z bazy podglądu. Do testów używaj fikcyjnych danych. Wariant nie zapisuje danych na serwerze.

## Druga runda · Życie szkoły

Galeria otwiera projekty 11–20. Zakładka [01, 04 i 05](index.html#picks) zachowuje wcześniejsze propozycje, pozostałe są w archiwum. Można [porównać 01 z 11](index.html#compare/1/11).

W 11 wybierz rok 1994/95, a potem 1996/97. W 14 otwórz skład radiowęzła i napisz do jednej osoby. W 16 przejdź do klas i zmień wychowawcę. W 19 zestaw dwa lata. Przykładowe dane nie dokumentują prawdziwej historii szkoły. Każdy podgląd 11–20 ma osobny stan w pamięci, który znika po przeładowaniu. Zdjęcia wybrane z dysku pozostają w przeglądarce.

Test przeglądarkowy uruchom z katalogu repozytorium poleceniem `node concepts/check.mjs` po instalacji Playwright i Chromium. Zmienna `CHROME_PATH` pozwala wskazać lokalną przeglądarkę Chrome.

![Projekty 11–20](round2.jpg)

## First round

![Overview of all ten directions](overview.jpg)

## Design references for round one

- [Strava](https://www.strava.com/) and [Letterboxd](https://letterboxd.com/) inspired the focus on everyday social activity in 01 and the dark viewing environment in 03.
- [It’s Nice That](https://www.itsnicethat.com/) inspired the experiments in editorial hierarchy, headline size and bold colour in 02, 04 and 07.
- [Schoolhouse](https://schoolhouse.com/) inspired the attention to physical materials in 05 and 09.
- [Airbnb](https://www.airbnb.com/) inspired the place-led reunion invitation in 06.
- [Are.na](https://www.are.na/) and [Magnum Photos](https://www.magnumphotos.com/) inspired the restrained indexing and image sequencing in 08 and 10.

## Assets

The class photograph comes from the project. Other photographs are local copies from [Unsplash](https://unsplash.com/license). The fictional names and stories do not describe the people pictured.

[lake](https://images.unsplash.com/photo-1470770841072-f978cf4d019e) · [mountain](https://images.unsplash.com/photo-1464822759023-fed622ff2c3b) · [classroom](https://images.unsplash.com/photo-1509062522246-3755977927d7) · [friends](https://images.unsplash.com/photo-1529156069898-49953e39b3ac) · [crowd](https://images.unsplash.com/photo-1528605248644-14dd04022da1) · [cafe](https://images.unsplash.com/photo-1554118811-1e0d58224f24) · [walk](https://images.unsplash.com/photo-1551632811-561732d1e306) · [forest](https://images.unsplash.com/photo-1441974231531-c6227db76b6e) · [book](https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8) · [gym](https://images.unsplash.com/photo-1546519638-68e109498ffc) · [bus](https://images.unsplash.com/photo-1544620347-c4fd4a3d5957) · [concert](https://images.unsplash.com/photo-1501386761578-eac5c94b800a) · [a](https://images.unsplash.com/photo-1580489944761-15a19d654956) · [b](https://images.unsplash.com/photo-1500648767791-00dcc994a43e) · [d](https://images.unsplash.com/photo-1506794778202-cad84cf45f1d) · [f](https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d) · [g](https://images.unsplash.com/photo-1531123897727-8f129e1688ce) · [h](https://images.unsplash.com/photo-1519085360753-af0119f7cbe7) · [i](https://images.unsplash.com/photo-1544005313-94ddf0286df2) · [j](https://images.unsplash.com/photo-1519345182560-3f2917c472ef) · [k](https://images.unsplash.com/photo-1524504388940-b1c1722653e1) · [m](https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e) · [n](https://images.unsplash.com/photo-1438761681033-6461ffad8d80) · [p](https://images.unsplash.com/photo-1531427186611-ecfd6d936c79)

Fonts from [Fontsource](https://fontsource.org/) and [Phosphor icons](https://phosphoricons.com/) are bundled with their licenses under assets.
Additional Unsplash photographs in round two include [studio](https://images.unsplash.com/photo-1478737270239-2f02b77fc618), [instruments](https://images.unsplash.com/photo-1511379938547-c1f69419868d), [mathematics](https://images.unsplash.com/photo-1509228468518-180dd4864904), [library](https://images.unsplash.com/photo-1521587760476-6c12a4b040da) and [school](https://images.unsplash.com/photo-1562774053-701939374585).
