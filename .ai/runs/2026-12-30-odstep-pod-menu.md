# Odstęp pod menu

Data: 2026-12-30
Status: zakończony

Cel: zmniejszyć odstęp pod menu na wszystkich stronach, wyrównując go z odstępem między panelami ze strony głównej.
Specyfikacja: brak osobnej specyfikacji dla zmiany odstępu.

Działania: sprawdzono wspólny kontener stron, mobilne nadpisanie i marginesy paneli.

Wynik: wspólny odstęp pod menu wynosi tyle samo co odstęp między panelami; dla pierwszego panelu strony głównej usunięto dodatkowy margines. Pozostałe odstępy zachowano.

Sprawdzenia: build design systemu, 7 testów strony głównej, 2 testy GOV.UK oraz kontrola wygenerowanych stylów przeszły. Obejrzano lokalny podgląd w Chrome; podgląd używał sztucznych danych. `git diff --check` bez błędów.
