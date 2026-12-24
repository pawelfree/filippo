# Mobilne ćwiczenia wymagające uwagi

Data: 2026-12-24
Status: zakończony

Cel: poprawić widok tabeli decyzji na telefonie, widoczny na zdjęciu użytkownika. Powiązana [specyfikacja administracji](../specs/2026-12-18-podzial-administracji-raporty.md).

Działania: sprawdzono strukturę tabeli, style i zdjęcie; cztery kolumny wykraczają poza ekran.

Działania: na telefonie wiersze mają pionowy układ z podpisami pól i przyciskami; na większym ekranie pozostaje tabela. Nagłówki tabeli pozostają dostępne dla czytników ekranu.

Kontrole: build przeglądarki i design systemu, kontrola tokenów, pięć testów ekranu i `git diff --check` przeszły. Test serwowania zasobów nie mógł otworzyć portu lokalnego (EPERM). Host przeglądarki był niedostępny w tej sesji; widok na telefonie nie został zweryfikowany wizualnie.

Wynik: wdrożono responsywny układ; kontrola wizualna na urządzeniu pozostaje otwarta.
