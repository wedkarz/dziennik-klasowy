# Jedno konto w Dzienniku Klasowym

E-mail identyfikuje konto w obrębie jednej bazy. Serwer usuwa otaczające spacje i zamienia litery na małe. Zachowuje kropki i aliasy z plusem. Jeśli Facebook i Google podają różne adresy, powstaną odrębne konta.

- Przy pierwszym logowaniu przez Google lub Facebook serwer tworzy lokalny profil albo wiąże dostawcę z istniejącym kontem po potwierdzeniu adresu. Można też zacząć od rejestracji hasłem.
- Dołączenie dostawcy do istniejącego konta wymaga kodu z poczty. Przy tworzeniu konta przez Facebooka kod jest również wymagany. Dla nowego konta Google wystarcza potwierdzony adres Gmail lub potwierdzony adres z atrybutem `hd`, zgodnie z [wyjaśnieniem Google dotyczącym adresów e-mail](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token). Pozostałe adresy Google wymagają kodu. Kod dla logowania społecznościowego jest jednorazowy, ważny 10 minut i pozwala na pięć prób.
- Pierwsze połączenie wymaga udostępnienia e-maila. Późniejsze logowania korzystają z trwałej pary dostawcy i identyfikatora profilu. Zmiana adresu u dostawcy nie przenosi powiązania. Konto może mieć jeden profil Google i jeden profil Facebooka. Tokeny dostawców nie trafiają do bazy.
- Po zalogowaniu otwórz swój profil → Ustawienia konta → Ustaw hasło do logowania. Od tej chwili można korzystać również z e-maila i hasła. Hasło jest wymagane przy usunięciu konta. Usunięcie kasuje powiązania z dostawcami.

## Konfiguracja głównej aplikacji

1. Utwórz klienta WWW w [Google Cloud](https://console.cloud.google.com/auth/clients) i skonfiguruj [Facebook Login](https://developers.facebook.com/documentation/facebook-login/guides/advanced/manual-flow) w aplikacji Meta. Zarejestruj dokładne adresy powrotu z tabeli, zastępując przykładową domenę właściwą. Zadbaj o dostęp kont testowych i publikację aplikacji u dostawców przed udostępnieniem użytkownikom.
2. Przekaż zmienne do procesu serwera przez menedżer sekretów lub lokalny plik `.env` poza Gitem. Każdego dostawcę można włączyć oddzielnie. Pomiń obie zmienne nieużywanego dostawcy. Niepełna para zatrzyma start. Przyciski pojawiają się w logowaniu i rejestracji po restarcie.
3. Uruchom przez `docker compose up -d --build app` za skonfigurowanym proxy HTTPS lub `node --env-file=.env server.js`. W produkcji wymagane są HTTPS, SMTP i adres nadawcy. Serwer przechowuje rozpoczęte logowania w pamięci jednego procesu. Restart wymaga ponownego rozpoczęcia logowania.

| Metoda | Adres powrotu | Zakres |
| --- | --- | --- |
| Google | `https://dziennik.example.org/auth/google/callback` | `openid email profile` |
| Facebook | `https://dziennik.example.org/auth/facebook/callback` | `public_profile,email` |

```dotenv
NODE_ENV=production
ORIGIN=https://dziennik.example.org
SMTP_URL=smtps://user:password@smtp.example.org:465
MAIL_FROM=Dziennik Klasowy <kontakt@example.org>
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
FACEBOOK_CLIENT_ID=
FACEBOOK_CLIENT_SECRET=
```

Dla Facebooka użyj App ID i App Secret. Integracja korzysta z [oauth4webapi](https://github.com/panva/oauth4webapi) i [Graph API v25.0](https://developers.facebook.com/docs/graph-api/changelog/versions). Google używa PKCE, nonce i weryfikacji podpisu tokenu ID. Facebook pobiera profil z Graph API z parametrem `appsecret_proof`.

## Testowanie

Lokalnie ustaw `NODE_ENV=development` i `ORIGIN=http://localhost:3000`. Wejdź na dokładnie ten sam adres. Zarejestruj lokalne adresy powrotu u dostawców, jeśli są obsługiwane. W przeciwnym razie użyj testowego środowiska HTTPS. Bez SMTP w trybie deweloperskim kod pojawia się w terminalu serwera. Korzystaj z osobnych testowych baz danych.

`npm test` sprawdza m.in. podpisane testowe tokeny Google, blokowanie powtórzeń, łączenie metod w różnej kolejności i usuwanie powiązań. `node ops/browser-oauth.js` uruchamia w Playwright lokalny scenariusz Facebooka z kodem i ustawieniem hasła. Oba testy symulują dostawców. Po skonfigurowaniu prawdziwych aplikacji sprawdź na środowisku testowym rejestrację, odmowę zgody, dostarczenie kodu i naprzemienne logowanie wszystkimi metodami do tego samego profilu.

## Lokalny podgląd 11B

Podgląd korzysta z odrębnej bazy i testowego czatu z wyborem postaci. Zainstaluj zależności w katalogu głównym i przez `npm ci --prefix concepts`. Uruchom `node --env-file=.env concepts/serve.mjs` w trybie deweloperskim. Domyślne `PREVIEW_ORIGIN=http://127.0.0.1:3190` zastępuje `ORIGIN` w obu adresach powrotu. Otwórz [11B](http://127.0.0.1:3190/school.html?d=21). Podgląd jest przeznaczony wyłącznie do pracy lokalnej.

Starsze konta bez e-maila przyjmują dawny login. Po zalogowaniu dodaj adres w panelu konta przed pierwszym logowaniem zewnętrznym. Od tego momentu login służy jako publiczny pseudonim, a e-mail pozostaje prywatny.
