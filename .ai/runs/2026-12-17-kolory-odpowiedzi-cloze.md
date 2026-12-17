# Kolory odpowiedzi cloze

Data: 2026-12-17  
Status: zakończono, weryfikacja wizualna otwarta

Cel: przywrócić wyraźne zielone i czerwone litery podczas wpisywania odpowiedzi w obu motywach, bez zmiany oceny odpowiedzi. Powiązana specyfikacja: [pełny ciemny motyw](../specs/2026-12-17-pelny-ciemny-motyw.md).

Ustalenia: kolorowe litery są rysowane na nakładce nad polem. Ciemny motyw używał bardzo jasnych odcieni zieleni i czerwieni, bliskich bieli; rzeczywisty wygląd na urządzeniu użytkownika wymaga weryfikacji.

Zmiany: osobne semantyczne kolory poprawnej i błędnej odpowiedzi oraz tła pola; w ciemnym motywie bardziej nasycone tokeny GOV.UK na ciemnym tle. Jawna przezroczystość tekstu pola także dla WebKit pozwala widzieć kolorową nakładkę. Ocena i obsługa wpisu nie zostały zmienione.

Kontrole: kompilacja stylów i skryptów przeszła; 49 testów cloze, motywu i tokenów przeszło. Jeden test serwowania zasobów nie mógł uruchomić lokalnego serwera: sandbox odmówił nasłuchiwania 127.0.0.1 (EPERM). Próba utworzenia obrazu testowego w Chrome headless nie przyniosła zrzutu; rzeczywisty wygląd w przeglądarce i na telefonie pozostaje do sprawdzenia. Testy kontrastu ciemnych kolorów odpowiedzi i warstw CSS przeszły. Specyfikacja motywu pozostaje aktywna.

Wynik: poprawka lokalna gotowa, wizualna weryfikacja pozostaje otwarta.
