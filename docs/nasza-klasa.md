# Nasza Klasa i Dziennik Klasowy — badanie funkcji i audyt

[Aktualizacja badania, decyzje i wdrożone zmiany](nk-plan.md) uzupełniają ten historyczny audyt.

**16 grudnia 2026** · [Audytowana wersja Dziennika Klasowego, 13e5d56](https://github.com/wedkarz/dziennik-klasowy/tree/13e5d562f214ffac3ed2dfbad26b7a493c54d2e0)

Dziennik Klasowy pozwala utworzyć klasę, wymieniać wiadomości, publikować zdjęcia i zaplanować spotkanie. Największa luka pojawia się wtedy, gdy absolwent pamięta twarz koleżanki, jej dawne nazwisko albo szkołę, która zmieniła nazwę. Brakuje powiązań między zdjęciami, osobami i historią szkoły. Po odnalezieniu kogoś brakuje też zaproszeń do znajomych i powiadomień, które ułatwiałyby utrzymanie kontaktu.

Wstępny szacunek pokrycia docelowego zakresu wynosi **20–25%**. To orientacyjna ocena produktowa obejmująca również proponowane rozszerzenia. Nie przeprowadzono ważonego pomiaru zgodności z historyczną wersją NK.

## 1. Co oferowała Nasza Klasa

Punktem odniesienia jest szkolna społeczność z lat 2006–2009, uzupełniona o późniejsze funkcje komunikacyjne. Rekonstrukcja opiera się na wypowiedziach twórców, relacjach użytkowników i prasie z epoki oraz późniejszym opracowaniu historycznym. Źródła opisują różne wersje serwisu.

| Okres | Udokumentowane funkcje i kierunek rozwoju | Źródło |
|---|---|---|
| 2006 | Przeglądanie szkół i klas, tworzenie brakujących klas, pomoc w ustaleniu roku ukończenia szkoły z uwzględnieniem reform. Szkoły i klasy mogły prowadzić własne fora i galerie. Pojawiały się zdjęcia z lat 60. i 70. | [WP, wypowiedź Macieja Popowicza](https://wiadomosci.wp.pl/znajdz-dawnego-kolege-z-lawki-przez-internet-6036191008552065a) |
| 6 stycznia 2008 | Profile, fotografie z opisami, komentarze, role ucznia, nauczyciela i gościa, zaproszenia do znajomych, lista znajomych, blokowanie, fora szkolne i prywatna korespondencja. | [Lesser, relacja użytkowniczki](https://www.lo.tarnobrzeg.pl/lesser/artykuly/wieczna-klasa-czyli-nasza-klasa) |
| 2008 | Dyskusja o dostępie do fotografii, publikowaniu zdjęć innych osób oraz widoczności danych kontaktowych. | [Tygodnik Powszechny](https://www.tygodnikpowszechny.pl/co-sie-stalo-z-nasza-klasapl-133026) |
| 2008 | Widok ostatnich odwiedzin profilu opisywany przez użytkownika. | [Relacja z czerwca 2008](https://tuluttut.wordpress.com/2008/06/27/no-to-mamy-co-trzeba-na-n-k/) |
| 2009 | Tworzenie, edycja i sortowanie albumów tematycznych, osobne ustawienia prywatności albumów oraz opcjonalne oceny fotografii. | [CHIP, nowe galerie](https://www.chip.pl/2009/04/nowe-galerie-zdjec-na-portalu-nasza-klasa-pl) |
| Przełom 2009 i 2010 | Rozwój komunikacji po odnalezieniu znajomych. Przedstawiciele NK opisywali Śledzika i zapowiadali NKtalk. | [CHIP, rozmowa z przedstawicielami NK](https://www.chip.pl/2010/01/nasza-klasa-pl-miejsce-spotkan) |
| Retrospektywa z 2021 | Powiadomienia, komentarze, pinezki pozwalające oznaczać znajomych na zdjęciach, wpisy w Śledziku i komunikator. | [Gazeta.pl, historia Naszej Klasy](https://next.gazeta.pl/next/7,151243,27136685,sledzik-eurogabki-i-ten-wstretny-facebook-wzloty-i-upadek.html) |

Źródła różnią się co do momentu uruchomienia NKtalk. Retrospektywa wskazuje 2009 rok, a artykuł ze stycznia 2010 przytacza zapowiedź premiery. Późniejsza [weryfikacja publikacji z epoki](nk-spolecznosc.md) potwierdza publiczną betę 15 stycznia 2010. Data wcześniejszych testów pozostaje odrębną kwestią.

## 2. Audyt funkcjonalny Dziennika Klasowego

Poniższe zestawienie obejmuje funkcje historycznej NK, wymagania projektu oraz propozycje dla Dziennika Klasowego. Status dotyczy kodu z dnia audytu. Historyczne potwierdzenie konkretnych funkcji znajduje się w sekcji 1.

### Profil użytkownika

| Stan | Funkcje |
|---|---|
| Dostępne | Rejestracja i logowanie, imię i nazwisko, strona profilu, zdjęcia osobiste. |
| Częściowo | Historia edukacji wynika z listy klas. Karta osoby pokazuje jedno powiązanie z klasą i automatycznie dobrane zdjęcie osobiste. |
| Brakuje | Edycja profilu, wybór zdjęcia profilowego, dawne nazwiska, zdjęcia z czasów szkolnych i współczesne, miejscowość pochodzenia i zamieszkania, opis „O mnie” i „Co teraz robię”, komentarze profilowe. |
| Brakuje | Ustawienia prywatności, odzyskiwanie hasła, usunięcie konta. |

### Szkoły, klasy i nauczyciele

| Stan | Funkcje |
|---|---|
| Dostępne | Wyszukiwanie i dodawanie szkół, adres, telefon, e-mail, WWW, zdjęcia szkoły, tworzenie klas z latami nauki i przynależność do wielu klas. |
| Częściowo | Katalog startowy zawiera trzy licea. Nauczyciel jest wpisem z nazwą i przedmiotem lub funkcją, przypisanym do jednej klasy. |
| Brakuje | Ogólnopolska baza, szkoły historyczne i zlikwidowane, poprzednie nazwy, typ placówki, samodzielna przynależność do szkoły i lista jej absolwentów. |
| Brakuje | Role ucznia, nauczyciela i gościa, osobna relacja wychowawcy, profile nauczycieli, administratorzy szkół i klas. |
| Brakuje | Fora szkół i klas, zaproszenia absolwentów, opuszczanie klas, łączenie duplikatów. |

Ten sam nauczyciel powinien móc występować w wielu szkołach, klasach i rocznikach. Warto umożliwić powiązanie takiej osoby z jej kontem i określić okres nauczania oraz funkcję w danej klasie.

### Odnajdywanie ludzi i znajomości

| Stan | Funkcje |
|---|---|
| Dostępne | Wyszukiwanie osób po imieniu i nazwisku, również z pominięciem polskich znaków. |
| Brakuje | Dawne nazwiska i filtrowanie osób po szkole, roczniku lub miejscowości. |
| Brakuje | Wysyłanie, akceptowanie i odrzucanie zaproszeń do znajomych, lista znajomych, wspólni i sugerowani znajomi, status dostępności, blokowanie. |
| Brakuje | Zapraszanie osób spoza serwisu, powiadomienia o nowych członkach klasy. |

Wyszukiwarka sprawdza dane szkół, klas i osób osobno. Zapytanie „Anna Kraków 1997” nie połączy imienia z miastem szkoły i rokiem ukończenia klasy. [Kod wyszukiwarki](../public/app.js#L135)

### Zdjęcia i wspomnienia

| Stan | Funkcje |
|---|---|
| Dostępne | Zdjęcia osobiste, szkolne i klasowe, podpis, rok wykonania, powiększanie, usuwanie własnych zdjęć. |
| Częściowo | Galerie grupują zdjęcia według miejsca publikacji. Widoczność zależy od tego, gdzie opublikowano fotografię. |
| Brakuje | Własne albumy tematyczne, edycja i prywatność albumów, chronologia wspomnień, wgrywanie wielu zdjęć naraz. |
| Brakuje | Komentarze, pinezki na zdjęciach, przejście z oznaczenia do profilu, potwierdzanie i usuwanie oznaczeń, powiadomienia. |

### Komunikacja i spotkania

| Stan | Funkcje |
|---|---|
| Dostępne | Wiadomości prywatne, czat klasy, historia rozmów, tworzenie spotkań, potwierdzenie udziału i rezygnacja. |
| Brakuje | Liczniki nieprzeczytanych wiadomości, powiadomienia, załączniki, wątki na forum i ogłoszenia klasowe. |
| Brakuje | Ankiety terminów, zaproszenia, przypomnienia, dyskusja pod wydarzeniem, album ze spotkania. |

### Strona główna po zalogowaniu

Obecna strona pokazuje użytkownikowi jego klasy. Proponowana chronologiczna tablica powinna pokazywać wydarzenia w klasach, nowe zdjęcia i komentarze, nowych absolwentów, aktywne dyskusje, zaproszenia, nieprzeczytane wiadomości i nadchodzące spotkania. Dodatkowe sekcje mogą przypominać o rocznicach i podpowiadać osoby ze wspólną historią edukacji.

## 3. Scenariusz odbioru produktu

Przykładowy absolwent ukończył szkołę podstawową w 1997 roku. Pełną ścieżkę warto sprawdzić na kilku kontach, od rejestracji po publikację zdjęć ze zjazdu.

1. Rejestruje się, podając obecne i dawne nazwisko.
2. Wyszukuje swoją miejscowość.
3. Znajduje szkołę pod dawną nazwą.
4. Wybiera lata nauki 1989–1997.
5. Odnajduje klasę VIII B.
6. Rozpoznaje wychowawczynię i kilku kolegów w zakresie dozwolonym przez ustawienia widoczności.
7. Dołącza do klasy zgodnie z jej zasadami.
8. Ogląda zdjęcie z zakończenia szkoły.
9. Rozpoznaje koleżankę, której nazwiska już nie pamiętał.
10. Przechodzi z pinezki na zdjęciu do jej profilu.
11. Wysyła zaproszenie do znajomych.
12. Dodaje własne zdjęcia z wycieczki szkolnej.
13. Pozostali absolwenci otrzymują powiadomienia.
14. W komentarzach wspólnie odtwarzają historię wycieczki.
15. Na forum pojawia się pomysł zorganizowania zjazdu.
16. Klasa głosuje nad terminem i potwierdza udział.
17. Po spotkaniu powstaje wspólny album.

## 4. Ogólnopolski katalog szkół

Podstawą katalogu może być [Rejestr Szkół i Placówek Oświatowych](https://rspo.gov.pl/). MEN opisuje wyszukiwanie również wśród placówek zlikwidowanych. Centrum Informatyczne Edukacji informuje o codziennych aktualizacjach, widoku mapy i eksporcie wyników do CSV lub PDF. [Opis MEN](https://www.gov.pl/web/edukacja/rejestr-szkol-i-placowek) · [Opis CIE](https://cie.gov.pl/rspo/)

| Dane | Proponowane źródło |
|---|---|
| Nazwa, numer RSPO, typ placówki, adres, podział administracyjny i status | RSPO |
| Telefon, e-mail, strona WWW | Dane dostępne w rejestrze i oficjalne strony szkół |
| Zdjęcia budynków | Materiały na odpowiednich licencjach i zdjęcia użytkowników |
| Dawne nazwy i lokalizacje | Archiwa oraz zgłoszenia społeczności |
| Nauczyciele, wychowawcy, roczniki, klasy i wspomnienia | Społeczność |

Przed importem trzeba sprawdzić zakres pól eksportu, warunki ponownego wykorzystania danych i kompletność historyczną. Filtr placówek zlikwidowanych sam w sobie nie gwarantuje obecności każdej dawnej szkoły. Import powinien rozpoznawać placówki po numerze RSPO i zachowywać uzupełnienia społeczności podczas aktualizacji.

Wyszukiwanie powinno uwzględniać ośmioletnie i sześcioletnie podstawówki, gimnazja, trzyletnie i czteroletnie licea, technika, szkoły zawodowe, branżowe i policealne. Dla uczelni, wydziałów i kierunków studiów potrzebne jest osobne rozpoznanie źródeł.

## 5. Prywatność i dostęp do klas

W teście na dwóch kontach i bazie w pamięci założono klasę, dodano nauczyciela, wiadomość oraz spotkanie. Sprawdzono odpowiedzi serwera na drugim koncie.

| Etap | Zaobserwowany wynik |
|---|---|
| Przed dołączeniem | Serwer zwrócił dane członkostwa i nauczyciela. Ukrył wydarzenie i odmówił dostępu do czatu. |
| Dołączenie | Drugie konto dołączyło bez zaproszenia i zatwierdzenia. |
| Po dołączeniu | Konto zobaczyło spotkanie i wcześniejszą wiadomość klasową. |

Każdy zalogowany użytkownik otrzymuje z serwera listę osób, członkostw i nauczycieli. Widok klasy ukrywa część tych danych przed osobą spoza klasy. Zdjęcia szkoły są publiczne, osobiste widoczne dla wszystkich zalogowanych, a klasowe dla członków. [Odpowiedź serwera](../server.js#L70) · [Dołączanie do klasy](../server.js#L210) · [Widok klasy](../public/app.js#L251) · [Testy integracyjne](../server.test.js)

### Proponowane zasady członkostwa

| Typ klasy | Zasady przyjęcia |
|---|---|
| Otwarta | Każdy zalogowany może dołączyć. |
| Moderowana | Administrator zatwierdza prośbę. |
| Prywatna | Dołączenie wymaga zaproszenia. |

Trzeba ustalić widoczność składu klasy przed dołączeniem, dostęp nowych członków do archiwum oraz zasady opuszczania klasy. Serwer powinien respektować ustawienia widoczności profili, kontaktów, albumów i oznaczeń. Przed otwarciem serwisu dla szerokiej publiczności potrzebne są również zgłaszanie treści, blokowanie użytkowników i narzędzia moderatorów.

## 6. Propozycje dla Dziennika Klasowego

- **Wtedy i dziś** — dwa wybrane przez użytkownika portrety, szkolny i współczesny.
- **Wirtualny dziennik** — lista uczniów, wychowawca, nauczyciele i wspólna fotografia.
- **Kogo jeszcze brakuje?** — wspólne rozpoznawanie osób na zdjęciu. Dla osób bez konta trzeba określić zasady widoczności, potwierdzenia i usunięcia oznaczenia.
- **Kapsuła czasu** — chronologia wycieczek, studniówek, zakończenia szkoły i zjazdów.
- **Organizator zjazdu** — propozycje miejsc, ankieta terminów, lista uczestników, zaproszenia zewnętrzne, przypomnienia i album.
- **Historia szkoły** — zdjęcia z kolejnych dekad, dawne nazwy, nauczyciele i wspomnienia.
- **Rocznice** — przypomnienie o okrągłej rocznicy ukończenia szkoły z możliwością rozpoczęcia organizacji spotkania.

### Granice projektu

Zgodnie z założeniami użytkownika platforma ma pozostać bezpłatna. Wykluczone są Eurogąbki, płatne prezenty, oceny i podgląd odwiedzających, konta premium oraz kupowanie widoczności. Dodatkowo proponuje się pominąć gry i rankingi popularności, a aktualności ograniczyć do znajomych, klas i szkół użytkownika.

## 7. Kolejność prac

| Etap | Zakres | Priorytet |
|---|---|---|
| 1 | Model danych, profile i reguły prywatności | Krytyczny |
| 2 | Import katalogu szkół i aktualizacja danych | Krytyczny |
| 3 | Historia edukacji, roczniki, klasy i nauczyciele | Krytyczny |
| 4 | Znajomi, zaproszenia i wyszukiwanie osób | Krytyczny |
| 5 | Albumy, komentarze i pinezki | Krytyczny |
| 6 | Fora szkolne i klasowe | Wysoki |
| 7 | Tablica aktualności i powiadomienia | Wysoki |
| 8 | Rozbudowa komunikatora | Wysoki |
| 9 | Organizacja zjazdów | Wysoki |
| 10 | Historia szkół i kapsuły czasu | Średni |
| 11 | Moderacja, panel administracyjny i zgłoszenia | Krytyczny przed publicznym uruchomieniem |

**Zależność techniczna przed importem.** Obecnie serwer zwraca przy odświeżaniu widoku całą listę szkół i klas, a dla zalogowanych również użytkowników i członkostwa. Wyszukiwanie odbywa się w przeglądarce. Przed zasileniem katalogu danymi krajowymi trzeba przenieść filtrowanie na serwer, wprowadzić stronicowanie i ograniczyć zwracane dane do potrzeb danego widoku. [Serwer](../server.js#L70) · [Wyszukiwarka](../public/app.js#L135)
