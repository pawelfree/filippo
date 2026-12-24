# Rozmiar czcionki przykładów propozycji

Data: 2026-12-24
Status: zakończony

Cel: ujednolicić rozmiar przykładów i polskiego wyjaśnienia z włoskim wyjaśnieniem na kartach propozycji ze zdjęcia. Powiązana [specyfikacja propozycji](../specs/2026-12-12-odpowiedniki-i-przyklady-propozycji.md).

Działania: sprawdzono zdjęcie i style karty; lista GOV.UK ustala własny rozmiar czcionki, a pole polskiego wyjaśnienia dziedziczy rozmiar karty.

Działania: lista przykładów dziedziczy rozmiar i wysokość wiersza karty. Polskie wyjaśnienie już dziedziczy rozmiar karty, tak jak włoski akapit.

Kontrole: kompilacja design systemu, kontrola tokenów i `git diff --check` przeszły. Test serwowania zasobów nie mógł uruchomić serwera lokalnego (EPERM); host przeglądarki jest niedostępny, więc wizualna kontrola pozostaje niewykonana.

Wynik: style ujednolicone; działanie na rzeczywistym urządzeniu nie zostało sprawdzone.
