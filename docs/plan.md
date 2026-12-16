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
