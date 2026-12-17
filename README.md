# Dziennik Klasowy

Polski serwis absolwentów z historią edukacji, katalogiem szkół, fotografiami, forami, czatem i organizatorem zjazdów. [Badanie Naszej Klasy](docs/nasza-klasa.md) opisuje stan początkowy. [Plan i kryteria odbioru](docs/plan.md) dotyczą bieżącego wydania.

[Logowanie przez Google, Facebook i hasło](docs/logowanie.md) opisuje łączenie kont, konfigurację dostawców i testy.

[Rekonstrukcja funkcji NK i plan wdrożenia](docs/nk-plan.md) prowadzi do czterech badań szczegółowych oraz testów odbioru. Nowe funkcje są w głównej aplikacji. Prototyp 11B działa na odrębnej bazie.

## Start lokalny

W katalogu repozytorium z Node.js 24 i npm wykonaj

```sh
npm ci
npm test
npm start
```

Otwórz [localhost na porcie 3000](http://localhost:3000). Aplikacja tworzy bazę `dziennik.sqlite` z trzema szkołami. Opcjonalny pełny import opisano poniżej. Zmienna `DK_DB` wybiera plik SQLite. Dla lokalnego serwera bez SMTP link resetowania hasła pojawia się w terminalu. Przy innym porcie ustaw także `ORIGIN` z protokołem i portem.

Alternatywnie użyj Docker Engine i Docker Compose v2 lub nowszego.

```sh
docker compose -p dk-local up -d --build --wait app
docker compose -p dk-local logs -f app
```

Utwórz konto i wyszukaj szkołę. Dodaj klasę z poziomu szkoły. Domyślna opcja formularza wymaga akceptacji zgłoszeń. Administrator może udostępnić jednorazowy link ważny przez siedem dni. Do testów dwóch osób użyj dwóch profili przeglądarki.

## Szukanie osób i grup

W profilu można uzupełnić szkolny pseudonim oraz dawne nazwisko. Wyłączenie wyszukiwania osób pozostawia wpisy na listach szkoły i klasy zgodnie z widocznością profilu. W szkole wybierz rok ukończenia, by porównać oddziały. W galerii numer na zdjęciu prowadzi do odpowiedniej pozycji na liście osób. Autor może zmienić podpis i rok wykonania.

Grupę można utworzyć po dołączeniu do szkoły lub jednej z jej klas. Nazwa, opis i opcjonalne lata działalności są widoczne w społeczności szkoły. Do czasu akceptacji wniosku forum i lista członków są niedostępne. Założyciel zatwierdza wnioski, może wykluczać członków i przekazać grupę. Członkostwo w grupie trwa także po opuszczeniu szkoły. Wypisz się oddzielnie na stronie grupy. Po ponownym przyjęciu dostęp do historii forum wraca.

## Katalog szkół

Źródłem jest wykaz szkół i placówek oświatowych MEN według stanu SIO na 30.09.2025. Skrypt pobiera wydanie XLSX, weryfikuje sumę SHA-256 i wybiera pola identyfikacyjne, typ, lokalizację i stronę WWW. Import obejmuje także placówki inne niż szkoły. Podczas odbioru przetworzono 55 741 rekordów. [Zbiór danych i zasób 1254769](https://dane.gov.pl/pl/dataset/839/resource/1254769)

Dodatkowe telefony i adresy e-mail placówek pochodzą z wykazu MEN z 25.11.2025. Skrypt łączy wyłącznie pola kontaktowe po numerze RSPO. Import uzupełnia puste dane kontaktowe. Administrator może skorygować wpis w widoku szkoły. [Dane kontaktowe w zasobie 1296333](https://dane.gov.pl/pl/dataset/1963/resource/1296333)

Skrypt wymaga curl i Pythona 3. Uruchom jeden wariant odpowiadający wybranej bazie.

```sh
sh ops/catalog.sh
```

```sh
sh ops/catalog.sh docker compose -p dk-local
```

Własny plik UTF-8 z przecinkiem jako separatorem można załadować przez `node ops/import.js katalog.csv`. Nagłówek ma postać `rspo,name,city,address,kind,region,site,email,phone,closed`. Wymagane są numer RSPO, nazwa i miejscowość. Wartość 1 w polu closed oznacza likwidację placówki. Import aktualizuje rekordy po RSPO, zachowuje poprzednie nazwy, utrzymuje identyfikatory oraz powiązania, a przy błędzie cofa całą partię. Zmiany wykonuj po kopii bazy poza godzinami wzmożonego ruchu. Historyczne nazwy, zdjęcia, kontakt i szkoły nieobecne w wykazie wymagają uzupełniania. Nowe wydanie XLSX wymaga sprawdzenia kolumn i aktualizacji sumy w ops/sio.py.

## Izolowane środowisko testowe

Oddzielny projekt Compose ma własną bazę i kopie. Przykład używa portu 3187.

```sh
export LOCAL_PORT=3187 ORIGIN=http://localhost:3187
docker compose -p dk-staging --profile backup up -d --build --wait
sh ops/catalog.sh docker compose -p dk-staging
npm ci
npx playwright install chromium --only-shell
TEST_ORIGIN=http://localhost:3187 npm run test:browser
docker compose -p dk-staging --profile backup ps
```

Test tworzy w tym środowisku konta, szkołę, klasę, fotografie, rozmowę i spotkanie. Opcjonalnie ustaw `CHROME` na ścieżkę wykonywalną przeglądarki. Zatrzymanie przez `docker compose -p dk-staging --profile backup down` zachowuje wolumeny. Przed zmianą środowiska użyj nowej sesji terminala, aby uniknąć przeniesienia zmiennych.

[GitHub Actions](.github/workflows/test.yml) uruchamia testy Node.js, waliduje Compose, buduje obraz i sprawdza HTTP, przeglądarkę oraz odczyt bazy z kopii w odrębnym projekcie. Test poczty używa lokalnego serwera SMTP. Test migracji tworzy dane zgodne ze starszym schematem.

## Wdrożenie na jednym hoście

Przygotuj host Linux z Dockerem, Compose, trwałym dyskiem i DNS wskazującym na host. Publiczne porty Caddy to 80 i 443. Port aplikacji jest przypięty do interfejsu lokalnego hosta. Caddy kończy TLS i ustawia adres klienta dla ograniczeń żądań. Przy pośrednim CDN trzeba skonfigurować zaufane proxy dla adresów klientów.

Użyj sprawdzonego w CI commitu. Przygotuj na hoście prywatny plik `.env.production` z prawami 600, podstawiając rzeczywiste wartości. Zakoduj znaki specjalne w poświadczeniach URL. Adres ORIGIN podaj bez końcowego ukośnika.

```dotenv
NODE_ENV=production
DOMAIN=absolwenci.example.org
ORIGIN=https://absolwenci.example.org
LOCAL_PORT=3188
SMTP_URL=smtps://login:haslo@smtp.example.org:465
MAIL_FROM=Dziennik Klasowy <poczta@example.org>
```

```sh
docker compose --env-file .env.production -p dk-production --profile https config -q
docker compose --env-file .env.production -p dk-production --profile https up -d --build --wait
sh ops/catalog.sh docker compose --env-file .env.production -p dk-production
docker compose --env-file .env.production -p dk-production --profile https ps
```

Zweryfikuj HTTPS na ścieżce `/health`, dostarczenie kodu rejestracji i linku odzyskiwania hasła na kontrolowaną skrzynkę. Kod jest ważny 15 minut i ma limit pięciu prób. Link resetowania działa raz przez 30 minut i unieważnia sesje po zmianie hasła. Aplikacja wymaga HTTPS i ustawień SMTP w trybie production.

Po rejestracji operatora nadaj rolę moderatora z terminala hosta. Polecenie revoke wycofuje uprawnienia.

```sh
docker compose --env-file .env.production -p dk-production exec -T app node ops/admin.js grant operator@example.org
```

Panel moderacji obsługuje zgłoszenia profili, zdjęć, wpisów i wiadomości oraz zapisuje decyzję, czas i identyfikator moderatora. Przed otwarciem rejestracji ustal operatora zgłoszeń, zasady przetwarzania danych użytkowników, okresy przechowywania kopii i procedurę usuwania zdjęć na wniosek osób przedstawionych.

## Kopie, odtwarzanie i aktualizacje

Profile backup i https uruchamiają usługę snapshots. Tworzy kopię SQLite przez API backup mniej więcej co dobę, weryfikuje integralność i zachowuje ostatnich 14 plików w wolumenie backups. Po 26 godzinach bez świeżej kopii kontrola zdrowia zgłasza błąd. Skonfiguruj monitoring HTTPS, stanu kontenerów, błędów SMTP, czasu odpowiedzi i wolnego miejsca. Eksportuj kopie do szyfrowanego magazynu poza hostem. Pliki zawierają dane prywatne i sesje.

Przed aktualizacją zapisz identyfikator wydania i wykonaj dodatkową kopię. Wybierz nową nazwę pliku dla każdej kopii.

```sh
git rev-parse HEAD
docker compose --env-file .env.production -p dk-production exec -T app node ops/backup.js /tmp/przed-wydaniem.sqlite
umask 077
docker compose --env-file .env.production -p dk-production exec -T app cat /tmp/przed-wydaniem.sqlite > przed-wydaniem.sqlite
```

Migracje uruchamiają się przy starcie w transakcji. Po sprawdzeniu kopii wdrażaj przez ponowne wykonanie polecenia up z nowego commitu. Na czas aktualizacji i odtwarzania wstrzymaj zapisy. W razie wycofania użyj poprzedniego commitu i kopii sprzed aktualizacji. Przywracaj do świeżego wolumenu, aby pliki WAL poprzedniej bazy nie trafiły do odtworzonego zestawu.

```sh
docker compose -p dk-restore build app
docker compose -p dk-restore run --rm -T --no-deps app sh -ec 'test ! -e /data/app.sqlite && cat > /data/app.sqlite' < przed-wydaniem.sqlite
docker compose -p dk-restore run --rm -T --no-deps app node ops/backup.js /tmp/kontrola.sqlite
docker compose -p dk-restore run --rm -T --no-deps app node --input-type=module -e "import {db} from './lib/db.js';db.exec('DELETE FROM sessions;DELETE FROM resets;DELETE FROM verification')"
```

Ostatnie polecenie dotyczy schematu od wersji 5. Po weryfikacji danych przełącz ruch na odtworzony projekt z właściwym plikiem środowiska. Zmiany po wykonaniu kopii wymagają odrębnego odzyskania. Przywrócenie starszej kopii wymaga uwzględnienia późniejszych żądań usunięcia danych.

## Granice przetestowanego wdrożenia

Serwis działa w jednym procesie na jednym hoście. SQLite w trybie WAL przechowuje także zdjęcia i załączniki JPEG. Wyszukiwanie zwraca po 24 wyniki na kategorię. Widoki społeczności pobierają metadane powiązane z użytkownikiem. Czat sprawdza aktualizacje co 2,5 sekundy, a przypomnienia o zjazdach pojawiają się w serwisie. Przy planowaniu pojemności zmierz rzeczywiste obciążenie i rozmiar kopii dla docelowej liczby osób i fotografii. Ten wariant wymaga przerwy przy awarii hosta lub zmianie schematu.
