# Niezależne przyciski ćwiczeń w weryfikacji

- Data: 2026-12-12
- Status: zakończony
- Cel: blokować wyłącznie działania aktualnie poprawianego ćwiczenia, również podczas weryfikacji innych ćwiczeń.
- Powiązanie: [Trwałe weryfikacje](../specs/implemented/2026-12-12-trwale-weryfikacje.md).
- Wprowadzono blokadę według identyfikatora ćwiczenia, komunikat o poprawianiu, ochronę przed starszymi odpowiedziami odświeżania i niezależną obsługę partii. Wynik pozytywnej poprawy pozostaje informacyjnie dostępny do porównania wersji.
- Kompilacja, budowa obrazu oraz cztery testy interfejsu przeszły, w tym testy jednoczesnych poprawek i decyzji podczas weryfikacji. Zmieniony skrypt udostępniono w działającym kontenerze bez restartu i potwierdzono jego serwowanie.
- Narzędzie przeglądarki było niedostępne; interakcje sprawdzono w testach DOM. Nie uruchomiono płatnych wywołań AI.
