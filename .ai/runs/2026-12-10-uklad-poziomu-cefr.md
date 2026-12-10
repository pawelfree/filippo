# Układ informacji o poziomie CEFR

Data: 2026-12-10
Status: zakończono lokalnie
Cel: ułożyć informacje o poziomie w równych boksach na szerokim ekranie, z dostosowaniem do wąskiego ekranu.
Specyfikacja: [profil kompetencyjny](../specs/implemented/2026-10-24-competence-profile-viewer.md).
Działania: przyczyną był kontener metadanych w pierwszej wąskiej kolumnie siatki poziomu. Rozciągnięto go na całą szerokość i zastosowano cztery równe kolumny oraz dwie poniżej progu tablet, z tokenami GOV.UK.
Kontrole: kompilacja design systemu i kontrola wygenerowanych reguł CSS; próba obejrzenia w Safari zakończyła się przekroczeniem limitu narzędzia. Nie uruchomiono serwera ani portu 3000.
Wynik: układ poprawiony w kodzie; weryfikacja wizualna w przeglądarce nie została zakończona.
