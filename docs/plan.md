# Plan wdrożenia Dziennika Klasowego

Punktem odbioru jest [scenariusz absolwenta z 1997 roku](nasza-klasa.md). Model wdrożenia to pojedynczy serwer Linux z trwałym wolumenem SQLite, HTTPS, SMTP, niezależnym środowiskiem testowym i kopiami bazy. Kolejne przyrosty mają zachować istniejące dane. Wdrożenie wymaga testów na pustej bazie i aktualizacji istniejącej bazy.

| Etap | Zakres i kryterium odbioru |
|---|---|
| 0 | Powtarzalny start lokalny, izolowany staging, produkcja z TLS, CI, kontrola stanu, kopia i odtworzenie. |
| 1 | Migracje, edycja profilu, poprzednie nazwiska, prywatność, odzyskanie hasła i zamknięcie konta. Sprawdzić dostęp z innego konta. |
| 2 | Stronicowanie po stronie serwera, import RSPO po identyfikatorze, powtórzenie importu bez duplikatów, zachowanie danych historycznych. |
| 3 | Historia edukacji, role, szkoły i nauczyciele, trzy tryby przyjmowania do klasy, zaproszenia, opuszczanie, scalanie. Sprawdzić odmowę dla osoby spoza klasy. |
| 4 | Wyszukiwanie łączone, znajomości, sugestie, wspólni znajomi, blokowanie i zapraszanie spoza platformy. |
| 5 | Albumy, widoczność, wiele fotografii, portrety, komentarze i zatwierdzanie oznaczeń. Sprawdzić bezpośrednie URL zdjęć. |
| 6 | Fora klas i szkół z tematami, odpowiedziami i ogłoszeniami. |
| 7 | Aktualności i powiadomienia z kontrolą widoczności oraz oznaczeniem przeczytania. |
| 8 | Rozmowy z załącznikami, obecność, nieprzeczytane wiadomości i historia. |
| 9 | Organizacja zjazdu od ankiety po album, zaproszenia, przypomnienia, dyskusja. |
| 10 | Historia placówki, chronologia wspomnień i rocznice. |
| 11 | Zgłoszenia, panel moderatora, rejestr decyzji, kontrola uprawnień, testy regresji i instrukcja operacyjna. |

Przed wydaniem sprawdzamy testy integracyjne, ścieżkę przeglądarkową, konfigurację środowisk, odtwarzanie danych oraz wyniki CI. Uruchomienie publicznego środowiska wymaga domeny, hosta, konfiguracji poczty i operatora moderacji. Sekrety i dane użytkowników pozostają poza Git.

## Odbiór wersji jednoserwerowej

| Obszar | Dowód i granice |
|---|---|
| Konto | [Test SMTP](../mail.test.js) sprawdza kod rejestracji, flagę Secure, zmianę hasła, wygaśnięcie sesji i jednorazowość linku. Poczta trafia do lokalnego odbiornika testowego. |
| Dane | [Test migracji](../migration.test.js) sprawdza dane sprzed migracji, identyfikatory, zachowanie dawnych nazw, wycofanie wadliwej partii i ponowne otwarcie kopii. |
| Społeczność | [Testy serwera](../server.test.js) obejmują członkostwo i zaproszenia, prywatność, relacje, albumy, oznaczenia, forum, wiadomości, spotkania i moderację. |
| Przeglądarka | [Scenariusz Chromium](../ops/browser.js) używa dwóch kont przy szerokościach 1280 i 380 px. Obejmuje szkołę, klasę, nauczyciela, przyjęcie do klasy, zatwierdzenie pinezki, czat i spotkanie. |
| Katalog i kopie | Na lokalnym środowisku testowym zaimportowano 55 741 rekordów SIO. Po odtworzeniu w drugim projekcie Compose liczba rekordów była taka sama, kontrola integralności zwróciła ok, a liczba sesji po unieważnieniu wyniosła zero. |
| HTTPS | W osobnym projekcie Compose sprawdzono żądanie do /health przez Caddy z zaufanym lokalnym certyfikatem. Publiczny DNS, certyfikat domenowy i dostarczanie poczty wymagają danych operatora. |

[Procedury uruchomienia, aktualizacji i odtwarzania](../README.md) dotyczą pojedynczego hosta. Wyniki funkcjonalne nie określają maksymalnej liczby jednoczesnych użytkowników.
