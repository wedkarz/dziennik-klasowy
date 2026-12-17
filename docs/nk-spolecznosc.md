# Jak podtrzymać kontakt po odnalezieniu klasy

Najpierw warto ułatwić powrót do konkretnej rozmowy. Ktoś pyta o termin zjazdu na forum, koleżanka chce poznać odpowiedź bez pisania komentarza, a organizator po ustaleniu daty chce wyciszyć temat. Ten przebieg można obsłużyć w istniejącym forum i Aktualnościach.

## Co rzeczywiście oferowała NK

Daty oznaczają stan opisany w publikacji. Wypowiedzi przedstawicieli podane przez redakcje są świadectwem intencji zespołu. Opisy działającego interfejsu pozwalają odtworzyć czynności użytkownika. Nie udało się potwierdzić wszystkich ekranów w oryginalnej pomocy NK.

| Okres i pewność | Przebieg oraz granice ustaleń |
| --- | --- |
| 4 grudnia 2006, wysoka dla istnienia forów | Po odnalezieniu szkoły lub klasy użytkownicy mogli utworzyć dla niej forum i galerię. Dwa poziomy pozwalały spotkać się także poza własnym rocznikiem. [WP, relacja z wypowiedzią Macieja Popowicza](https://wiadomosci.wp.pl/znajdz-dawnego-kolege-z-lawki-przez-internet-6036191008552065a) nie precyzuje zasad przypinania tematów ani subskrypcji. |
| Wrzesień 2009, wysoka dla krótkich wpisów i komentarzy, średnia dla widoczności | Autor Śledzika kierował krótki wpis do wielu osób. [Zapowiedź z wypowiedzią przedstawiciela NK](https://www.wirtualnemedia.pl/sledzik-pl-od-portalu-nasza-klasa-pl,7172947927520897a) podaje limit 250 znaków. [Prezentacja z 9 września](https://pablik.pl/6543/sledzik-czyli-nasza-klasa-idzie-w-mikroblogi) opisuje logowanie danymi NK, wybór publicznego lub prywatnego wpisu i komentarze. [Obserwacja testów](https://antyweb.pl/pierwsze-testy-sledzik-pl-prawie-na-zywo-sprawdz-sam) potwierdza komentarze. Dokładny skład prywatnej publiczności i późniejsza trwałość limitu pozostają nieustalone. |
| Styczeń 2010, wysoka dla zapowiedzi | Zespół chciał zapewnić osobne skróty z góry strony do poczty, powiadomień i Śledzika. [CHIP, wypowiedź Joanny Gajewskiej i opis zmian](https://www.chip.pl/2010/01/nasza-klasa-pl-miejsce-spotkan). Brak tu podstaw do odtworzenia sposobu kasowania licznika. |
| 15 stycznia 2010, wysoka dla publicznej bety NKtalk | Z dolnej belki rozwijało się znajomych, wybierało osobę i pisało w oknie zachowanym podczas przechodzenia między podstronami. Dostępne były archiwum, status, opis, dźwięk oraz zwijanie belki. Zachowanie między kartami było opcjonalne. [Wirtualne Media, opis i wideo](https://www.wirtualnemedia.pl/nasza-klasa-pl-czas-na-komunikator-nktalk-wideo,7172917826574465a), [druga relacja z użycia](https://businessinsider.com.pl/media/internet/nktalk-komunikator-internetowy-nktalk-udostepniony-publicznie-nasza-klasa-udostepnia/69g99yy). |
| 30 września – listopad 2010, wysoka | Wcześniej kręgi zainteresowań tworzyły fikcyjne szkoły i profile. Rzeczniczka wyjaśniła cel odrębnych grup przy [pierwszych zaproszeniach do testów](https://www.wirtualnemedia.pl/nk-pl-testowo-udostepnia-grupy-tematyczne-wideo,7172870559901825a). [Opis z 23 listopada](https://www.wirtualnemedia.pl/80-tys-grup-na-nk-pl-beda-opcje-dla-firm,7172861992900225a) datuje betę na początek października. Do grupy otwartej można było dołączyć, w zamkniętej wniosek zatwierdzał założyciel, prywatna wymagała jego zaproszenia i znikała z przeglądania oraz profili. Członkowie dyskutowali i wymieniali zdjęcia. [W lipcu 2011 rzeczniczka potwierdziła](https://www.wirtualnemedia.pl/nk-pl-zmienia-regulamin-ze-wzgledu-na-grupy-giodo-i-uokik,7172677340214913a) włączenie zasad grup do regulaminu. |
| Maj 2011, wysoka dla testowanych profili | [Verónica Donoso, raport z bezpośrednich testów NK, s. 55–56](https://lirias.kuleuven.be/server/api/core/bitstreams/3a7c3c22-0315-4e47-86bc-7955cc0da12f/content#page=55) potwierdza, że właściciel profilu mógł usunąć komentarz gościa i odpiąć własne oznaczenie ze zdjęcia. Testujący nie odnaleźli deklarowanej opcji usuwania postów na forach. Zakres kontroli zależał od miejsca publikacji. |

### Poczta i rozmowa na żywo

[Poradnik z widokami serwisu, s. 7–8](https://pbp.womczest.edu.pl/new/wp-content/uploads/2013/09/webowa_biblioteka_informatyka_facebook_nasza_klasa_i_inne.pdf#page=7) opisuje osobną skrzynkę. Nadawca rozpoczynał nową wiadomość, wyszukiwał adresata w polu odbiorcy i mógł wysłać do 4000 znaków. Odbiorca widział liczbę przy skrzynce. To inny przebieg niż wybór dostępnego znajomego na belce NKtalk. Dobrze udokumentowany jest sam interfejs poczty. Nie ustalono, czy obie formy kontaktu współdzieliły historię.

W Dzienniku warto utrzymać jedną historię prywatnej rozmowy, ale umożliwić dwa sposoby korzystania. Pełna strona służy powrotom po latach i wyszukaniu dawnej wiadomości, a małe okno mogłoby służyć do konsultowania tego, kto jest na aktualnie oglądanym zdjęciu. To propozycja dalszych prac.

## Dziennik Klasowy i kolejność prac

Porównanie dotyczy kodu aplikacji przed zmianami w tej iteracji. Poniższe decyzje i testy są propozycją dla Dziennika. Nie zakładamy, że NK miała identyczne reguły.

### P0. Kontrola odpowiedzi i odczytu

[Forum](../lib/discussion.js) ma już tematy klasy i szkoły, przypięcia właściciela lub administratora, odpowiedzi i komentarze do innych obiektów. Odpowiedź trafia do autora tematu i wcześniejszych komentujących. [Aktualności](../lib/activity.js) pobierają 100 ostatnich wpisów przed filtrowaniem, a [interfejs](../public/app.js) wyświetla 30. Dotychczas zbiorczy odczyt obejmował także starsze i dopiero co nadesłane wpisy. Adres komentarza na profilu używał nazwy user, podczas gdy dostęp wymagał profile.

1. Pozwolić oznaczyć pojedynczy wpis lub wskazany zestaw widocznych wpisów. Udostępnić rozwijanie listy. Sprawdzać właściciela przy zapisie i uprawnienia do celu przy odczycie.
2. Dodać w temacie przyciski obserwacji i wyciszenia. Autor i komentujący obserwują domyślnie. Jawna decyzja ma pierwszeństwo, także po następnej odpowiedzi. Każdy odbiorca dostaje najwyżej jeden wpis, nadawca żadnego. Obserwacja nie nadaje dostępu do forum.
3. Test odbioru na trzech kontach obejmuje czytelnika bez komentarza, autora, osobę spoza klasy, powrót po wyciszeniu i utratę dostępu. Przy dwóch otwartych kartach nowy wpis ma pozostać nieprzeczytany po użyciu starego formularza. Cudze identyfikatory mają pozostać bez skutku. Komentarz do profilu powinien otworzyć ten profil.

W tej iteracji [testy forum](../forum.test.js) sprawdzają obsługę obserwacji, odczytu i komentarzy na profilu. Właściciel może usunąć wpis gościa ze swojego profilu lub go zgłosić. Ta możliwość usuwania nie rozciąga się na cudze wpisy w innych miejscach. Zbiorczy odczyt ma dwa osobne zakresy, pierwsze 30 wpisów i rozwijaną resztę. Pozostaje ograniczenie do 100 ostatnich powiadomień przed filtrowaniem.

### P1. Grupy łączące roczniki

[Klasy](../lib/community.js) obsługują trzy sposoby przyjmowania członków. Grupa koła teatralnego potrzebuje własnego członkostwa bez dopisywania uczestników do historii edukacji. Rozdzielić widoczność w katalogu od prawa do czytania treści. Zacząć od nazwy, opisu, opcjonalnej szkoły, właściciela, członków i osobnego zakresu forum. Następnie udostępnić albumy po rozszerzeniu reguł dostępu do plików. Przy odejściu właściciela przewidzieć przekazanie roli.

Test odbioru obejmuje dwa roczniki i gościa. Osoba oczekująca na decyzję nie odczyta wątku przez bezpośredni adres. Prywatna grupa nie ujawni nazwy w wyszukiwaniu, na profilu ani w danych zwracanych obcej osobie. Po wykluczeniu przestają działać adresy tematów i zdjęć. W szkole nie przybywa fikcyjnych klas.

### P2. Krótki wpis do znajomych

Pole profilu i automatyczne zdarzenia nie zapewniają historii wypowiedzi autora. Dodać opcjonalną sekcję krótkich wpisów do znajomych z czasem publikacji, komentarzami i usuwaniem przez autora. Zastosować limit 250 znaków jako decyzję projektową. Wyświetlać chronologicznie, oddzielnie od licznika powiadomień. Pokazać odbiorców przed publikacją. Sprawdzać aktualną znajomość, prywatność i blokady także przy bezpośrednim odczycie.

Test odbioru obejmuje wpis o długości 250 i 251 znaków, usunięcie znajomości, blokadę, usunięcie wypowiedzi wraz z komentarzami i brak powiadomienia dla całej klasy.

### P2. Powrót do rozmowy

[Wiadomości](../lib/chat.js) obsługują rozmowy prywatne między aktywnymi użytkownikami bez blokady, czat klasy, zdjęcia, historię i odczyt na pokój. Status online w interfejsie wynika z niedawnej aktywności. Zachować obecne zasady kontaktu. Przy zmianie widoku przechowywać szkic osobno dla każdego pokoju w pamięci karty. Oddzielić pobranie wiadomości od potwierdzenia wyświetlenia, bo obecnie już pobranie przesuwa wskaźnik odczytu.

Test odbioru obejmuje przejście z prywatnej rozmowy do galerii i z powrotem, zmianę rozmówcy, ukrytą kartę, równoległy czat klasy i wylogowanie. Szkic nie może trafić do innego odbiorcy ani przetrwać wylogowania. Odczyt w jednym pokoju pozostawia drugi licznik bez zmian.
