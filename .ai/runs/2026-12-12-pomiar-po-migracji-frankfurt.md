# Pomiar po migracji Neon

- Data: 2026-12-12
- Status: zakończono
- Cel: zmierzyć czas odczytu i zapisu po przełączeniu lokalnej aplikacji na Frankfurt i porównać wcześniejsze pomiary.
- Specyfikacja: [Szybkość nauki](../specs/2026-12-12-szybkosc-nauki-neon.md).
- Odczyt liczników w działającej lokalnej aplikacji: pięć odpowiedzi HTTP 200 w 30,6; 28,7; 32,6; 29,2; 27,6 ms. Wcześniejsze pomiary tego endpointu po optymalizacji: 300 i 140 ms.
- Zapis odpowiedzi z przygotowaniem następnego ćwiczenia: 376 ms, pojedynczy pomiar rzeczywistego endpointu w teście aplikacji z izolowanym schematem testowym Neon; test przeszedł. Wcześniej na gałęzi w USA 1,30 s na izolowanych danych po optymalizacji.
- Porównanie orientacyjne: różne dane i pojedynczy wcześniejszy pomiar zapisu, bez pomiaru interfejsu. Postęp użytkownika nie był zmieniany.
- Pierwsza próba curl nie miała dostępu do lokalnego portu ze środowiska sandbox; po uruchomieniu z dostępem sieciowym endpoint działał poprawnie.
