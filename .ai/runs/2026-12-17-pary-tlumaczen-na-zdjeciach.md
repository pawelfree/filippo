# Pary tłumaczeń na zdjęciach

Data: 2026-12-17
Status: zakończony

Cel: przy odczycie par polsko-włoskich zachować tylko włoskie pozycje. [Specyfikacja](../specs/2026-12-17-rozpoznawanie-slow-ze-zdjec.md).

Działania: doprecyzowano [skill rozpoznawania](../docs/recognize-words-in-images/SKILL.md); samodzielne polskie wpisy nadal są zachowywane, a niepewne pary oznaczane do decyzji. Zaktualizowano specyfikację i lekcję.

Kontrole: odczyt instrukcji i test istniejącego przepływu z kontrolowaną odpowiedzią modelu. Rzeczywista jakość rozpoznawania par wymaga próby na zdjęciach; zdjęć testowych nie dostarczono.

Wynik: model otrzymuje regułę przed rozpoznaniem; dalszy etap nie dostaje polskich członów rozpoznanych par.
