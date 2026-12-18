# Niezawodność i pochodzenie weryfikacji

Status: zakończono lokalnie; kontrola wizualna i chmurowa otwarta. Cel: krótkie identyfikatory ocen, ograniczone ponowienia i historia pochodzenia uruchomień. Specyfikacja: [automatyczna weryfikacja](../specs/2026-12-18-automatyczna-weryfikacja-po-generowaniu.md).

Ustalenia: model dwukrotnie zmienił długi identyfikator ćwiczenia; system odrzucił paczkę. Dawne zadania nie zapisują pochodzenia.

Działania: dodano pozycje liczbowe, kontrolę pełnej paczki i dwa ponowienia z odrębnymi trwałymi stanami; zachowano zgodność z rozpoczętymi starymi zapytaniami. Zapisano ręczne i automatyczne pochodzenie z migracją oznaczającą wcześniejsze zadania jako nieznane; dodano historię ostatnich 50 weryfikacji.

Kontrole: build przeszedł, 22 testy kolejki, wznowień, weryfikacji i GOV.UK oraz 7 testów interfejsu i administracji przeszły; dodatkowo przeszły testy zadań weryfikacji. Testy bazy korzystały z izolowanych schematów testowych. Host przeglądarki niedostępny, więc nie sprawdzono wizualnie. Nie wdrażano ani nie migrowano produkcji. Specyfikacja pozostaje aktywna z powodu niezrealizowanych kontroli wizualnej i chmurowej.
