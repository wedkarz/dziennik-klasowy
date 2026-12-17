# Od szkolnego zdjęcia do odnowienia kontaktu

Punktem wyjścia jest [wersja 3d226ba](https://github.com/wedkarz/dziennik-klasowy/tree/3d226ba). [Pierwszy audyt](nasza-klasa.md) opisuje znacznie wcześniejszy kod. Nie używamy jego procentowego szacunku do oceny obecnego produktu. Badanie obejmuje różne lata działania NK. To rekonstrukcja na podstawie instrukcji z epoki, relacji użytkowników, testów, wypowiedzi twórców i publikacji prasowych. W każdym rozdziale zaznaczamy niepewne elementy.

| Pytanie absolwenta | Materiał i decyzja |
| --- | --- |
| „Pamiętam rok matury, nie pamiętam oznaczenia klasy” | [Szkoły, klasy i kadra](nk-szkoly.md). Indeks roczników i spis osób z podziałem na role. Jedna klasa obejmuje cały okres nauki. |
| „Kto stoi w ostatnim rzędzie?” | [Zdjęcia, opisy i pinezki](nk-zdjecia.md). Od numeru na zdjęciu do osoby i z powrotem. [Tożsamość i roszczenia](nk-galeria-i-tozsamosc.md) pozostają osobnym problemem. |
| „Znam jej pseudonim i miasto” | [Wyszukiwanie i prywatność](nk-odnajdywanie.md). Wyszukiwanie niezależne od listy klasy, dawne nazwisko, pseudonim i szkoła także bez klasy. |
| „Jak wrócić do ludzi z chóru?” | [Forum, grupy, Śledzik i NKtalk](nk-spolecznosc.md). Grupa szkolna z okresem działalności i obserwacją konkretnych rozmów. |

## Kolejność wdrożenia w aplikacji głównej

### Etap 1. Odnalezienie klasy i rozpoznawanie osób

Trzy równoległe ścieżki dotyczą odkrywania osób, galerii i powiadomień. Połączymy je wspólną kontrolą dostępu. Przyjmujemy zmianę, gdy absolwent znajdzie oddział po roku, dotrze do człowieka po pseudonimie, przejrzy album i odnajdzie twarz na zdjęciu także na telefonie. Autor poprawi podpis bez usuwania komentarzy. Osoba ukryta w wyszukiwarce nadal może korzystać z klasy. Użytkownik może wyciszyć wątek, usunąć komentarz z własnego profilu i przeczytać jedną wiadomość w Aktualnościach bez kasowania pozostałych liczników.

### Etap 2. Grupy działające w konkretnej szkole

Przykładem jest radiowęzeł działający w latach 1994–1999. Dwa roczniki widzą tę samą grupę w szkole. Odrębny widok grup prowadzi do strony konkretnego zespołu. Wybieramy model zamknięty. Członkowie społeczności szkoły widzą opis, a członkowie grupy widzą jej skład i forum. Założyciel rozpatruje wnioski i może przekazać rolę. Dostęp sprawdzamy także z zapisanym adresem tematu po wykluczeniu. Dołączenie do chóru nie tworzy wpisu w historii edukacji.

### Etap 3. Odbiór i sprawdzenie uprawnień

Zbadać zmianę uprawnień po blokadzie, usunięciu konta lub odejściu, bezpośrednie odnośniki, aktualizację starszej bazy i działanie na małym ekranie. Połączyć testy z CI. Dokumentować odrębnie lokalny wynik i stan wdrożenia. Podgląd 11B pozostaje prototypem na innej bazie.

## Do rozważenia w dalszej kolejności

- Wspólne proponowanie poprawek podpisu z historią zmian. Najpierw należy ustalić prawo rozstrzygania sporów.
- Historyczny skład klasy ze zmianami w ciągu roku, rozkłady lekcji i odpowiedzialność wychowawców. Sam indeks roczników nie modeluje przeniesień.
- Odrębne albumy i rozmowy na żywo dla grup, grupy na zaproszenie oraz wariant otwarty. Każdy kanał wymaga własnego sprawdzenia dostępu.
- Krótkie wpisy do znajomych i rozmowy dostępne podczas przeglądania zdjęć. Wprowadzanie kolejnego strumienia przed sprawdzeniem użyteczności powiadomień utrudniłoby ocenę, czy absolwenci wracają do właściwych rozmów.

Pomijamy sprzedaż widoczności, waluty, płatne dodatki, rankingi osób i śledzenie odwiedzin profilu. Priorytet dostają czynności prowadzące do rozpoznania osób i wznowienia kontaktu.
