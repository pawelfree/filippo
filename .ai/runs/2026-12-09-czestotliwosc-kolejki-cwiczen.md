# Częstotliwość sprawdzania kolejki ćwiczeń

Data: 2026-12-09
Status: zakończono

Cel: ograniczyć częstotliwość sprawdzania kolejki generowania ćwiczeń.

Działania: zmiana interwału z jednej sekundy na 30 sekund, z zachowaniem natychmiastowego sprawdzenia przy uruchomieniu aplikacji.
Kontrole: `npm run build` zakończony pomyślnie. Nowe zlecenie może oczekiwać do 30 sekund na rozpoczęcie; działający serwer wymaga restartu, aby zastosować zmianę.
