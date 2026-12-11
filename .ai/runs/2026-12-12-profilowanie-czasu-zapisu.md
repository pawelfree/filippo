# Profilowanie czasu zapisu odpowiedzi

- Data: 2026-12-12
- Status: zakończono
- Cel: rozłożyć czas zapisu odpowiedzi i wyboru kolejnego ćwiczenia na mierzalne etapy.
- Specyfikacja: [Szybkość nauki](../specs/2026-12-12-szybkosc-nauki-neon.md).
- Punkt odniesienia: [przebudowa przepływu](2026-12-12-przebudowa-przeplywu-nauki.md): 4,75 s dla zapisu i kolejnego ćwiczenia na odizolowanych danych.
- Kontrole: uruchomiono rzeczywiste serwisy aplikacji na odizolowanym schemacie gałęzi testowej Neon z dwoma znaczeniami i logowaniem czasów Prisma bez parametrów. Pomiar 4,82 s: transakcja odpowiedzi do COMMIT 2,57 s, a wybór i utworzenie następnego przydziału dalsze 2,25 s. Transakcja zawierała BEGIN, SET, osiem kolejnych zapytań i COMMIT: polecenia sterujące około 130 ms każde, pozostałe około 255–270 ms każde. Po transakcji przygotowanie przydziału wykonało 15 zapytań, częściowo równolegle.
- Dodatkowe pomiary: kolejna odpowiedź bez pobierania następnego ćwiczenia trwała 3,13 s, w tym transakcja 2,58 s oraz dwa późniejsze odczyty. Pierwsze z czterech jednakowych zapytań `count` trwało 270 ms, następne 133–134 ms. W innym przebiegu trzy operacje trwały około 0,94–0,97 s każda, a całość 6,99 s; źródła tego skoku nie ustalono.
- Ograniczenia: są to czasy obserwowane przez Prismę, obejmujące komunikację, sterownik i bazę; nie są pomiarem samego czasu wykonania SQL w PostgreSQL. Pomiary testowe nie przedstawiają pełnego rozkładu czasu konkretnego żądania użytkownika. Nie zmieniano danych użytkownika ani kodu aplikacji; tymczasowy skrypt i schemat testowy usunięto.
- Wynik: 130 ms dotyczyło prostego zapytania, a nie całej operacji nauki. Sekwencyjne zapytania transakcji oraz przygotowanie następnego ćwiczenia wyjaśniają zmierzone kilka sekund; dokładnej przyczyny pojedynczych skoków do około 1 s nie potwierdzono.
