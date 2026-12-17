# Jak rozpoznać człowieka po latach

## Co rzeczywiście dało się zrobić

**Kiedy pamiętam szkołę.** Wczesne wejście przez miejscowość i szkołę opisują [rozmówcy Lubin.pl, wrzesień 2007](https://www.lubin.pl/powstal-portal-dla-osob-poszukujacych-przyjaciol-ze-szkolnej-lawki/). Autor [„Sekretów Naszej Klasy”, s. 9–12](https://mmj.pl/~felis/pdf/Nasza_Klasa_-_fragment.pdf#page=9) zwraca uwagę na ograniczenie tej ścieżki. Człowiek mógł mieć profil, ale nigdy nie zapisać się do swojej klasy. To relacja użytkownika opisującego działającą usługę. Brak na liście nie rozstrzygał, czy ktoś miał konto.

**Kiedy pamiętam tylko „Sowę” z Łodzi.** [Instrukcja Piotra Adamczyka, s. 10–12](https://mmj.pl/~felis/pdf/Nasza_Klasa_-_fragment.pdf#page=10) dokumentuje pole przyjmujące imię, nazwisko lub pseudonim oraz zawężenie po mieście. Przy nadmiarze wyników serwis prosił o dokładniejsze kryteria. Inna opisana praktyka to przejrzenie znajomych osoby, z którą szukany ktoś spędzał przerwy. To dowód na przeglądanie relacji, nie potwierdza automatycznego rankingu rekomendacji. W Dzienniku użytkownik zobaczy wspólnych znajomych w granicach widoczności ich profili. Nie publikujemy całej cudzej listy.

**Kiedy znalazłem kilka osób o tym samym nazwisku.** [Jadwiga Pawluk, poradnik ze zrzutami, s. 6–7](https://pbp.womczest.edu.pl/new/wp-content/uploads/2013/09/webowa_biblioteka_informatyka_facebook_nasza_klasa_i_inne.pdf#page=6) opisuje wejście z wyników na profil, sprawdzenie tożsamości i zaproszenie dostarczane w formie wiadomości. W tej wersji opisano też pola miejscowości obecnej lub dawnej, wieku i płci. Nie ma podstaw, aby zakładać, że pseudonim był osobnym polem w każdej wersji formularza. Wspólna klasa, znajomość oraz prywatny kontakt to odrębne relacje. Pseudonim może się powtarzać i zmieniać. Nie powinien służyć do wiązania logowania ani do potwierdzania, że ktoś jest osobą z fotografii.

**Kiedy chcę być tylko w swojej klasie.** [Adamczyk, s. 15](https://mmj.pl/~felis/pdf/Nasza_Klasa_-_fragment.pdf#page=15) opisuje wyłączenie profilu z wyszukiwarki z zachowaniem możliwości znalezienia go w klasie. W dalszej części poradnika blokadę konkretnego użytkownika wiąże z zatrzymaniem jego wiadomości i komentarzy. To świadectwo istnienia dwóch różnych mechanizmów.

## Kontrola na podstawie niezależnego testu

W maju 2011 ukazał się [raport dla Komisji Europejskiej pod redakcją V. Donoso, rozdział NK, s. 53–59, A. Żarodowska](https://lirias.kuleuven.be/server/api/core/bitstreams/3a7c3c22-0315-4e47-86bc-7955cc0da12f/content#page=53). Zestawia deklaracje operatora z czynnościami wykonanymi przez badaczkę. Szczególnie cenne są [wyniki próby na koncie małoletniej osoby, zasada 3](https://lirias.kuleuven.be/server/api/core/bitstreams/3a7c3c22-0315-4e47-86bc-7955cc0da12f/content#page=55).

| Próba | Wynik w badanym wariancie NK | Decyzja dla Dziennika |
|---|---|---|
| Obca osoba wpisuje imię i nazwisko, później dopisuje miasto | Dopiero druga próba zwróciła ograniczony profil. Zmiana na niewidoczny usuwała konto z wewnętrznego wyszukiwania. | Dokładniejsze zapytanie nigdy nie omija wyłączenia wyszukiwania. Sprawdzamy też katalog bez frazy i łączone zapytanie ze szkołą. |
| Osoba spoza znajomych ogląda domyślny profil prywatny | Część informacji i możliwość kontaktu pozostały. Nie dało się dodawać zwykłych komentarzy na tym profilu. | Osobno wyjaśniamy widoczność profilu, obecność na listach oraz blokadę. Samo ukrycie w wyszukiwarce nie gwarantuje anonimowości. |
| Osoba porządkuje cudze wpisy o sobie | Badaczka potwierdziła usunięcie komentarza na własnym profilu i odpięcie oznaczenia. Usuwania wpisu na forum nie udało się jej odnaleźć. | Właściciel profilu może usunąć komentarz pod nim. Nie dostaje uprawnień moderatora forum. Oznaczony zachowuje kontrolę nad pinezką. |

To test określonego konta i wersji serwisu. Nie przenosimy jego wyników na domyślne ustawienia dorosłych ani na wcześniejsze lata. Nie rekonstruujemy mechanizmów wyszukiwania małoletnich.

## Różnica względem Dziennika przed pracami

W [stanie z 3d226ba](https://github.com/wedkarz/dziennik-klasowy/blob/3d226ba/lib/state.js) wyszukiwarka już łączyła dawne nazwisko, miasto i tekst dostępnych klas oraz pomijała polskie znaki. Członkostwo bezpośrednio w szkole nie zasilało jednak wyszukiwarki osób. Profil nie miał szkolnego pseudonimu ani oddzielnego ustawienia wyszukiwania. Wprowadzamy te trzy elementy razem. Adres e-mail pozostaje poza indeksem i kartami wyników. Wpisywanie pseudonimu jest dobrowolne.
