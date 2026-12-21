# Stały pasek i nakładane menu

- Data: 2026-12-21
- Status: zakończony z ograniczeniem weryfikacji
- Cel: utrzymać górny pasek podczas przewijania i otwierać menu nad treścią bez przesuwania widoku.
- Powiązana specyfikacja: [ekran i nawigacja](../specs/2026-12-09-ekran-dzisiaj-nawigacja.md).
- Zmiana: pasek jest przyklejony; mobilna nawigacja rozwija się jako przewijany panel nad treścią. Wysokość paska jest mierzona, aby przyklejone oceny i liczniki nie chowały się pod nim.
- Kontrole: `npm run build:browser` — sukces, w tym kompilacja design systemu. `node scripts/run-tests.cjs tests/navigation.test.ts tests/govuk-assets.test.ts` — 5/5 po uruchomieniu z dostępem do serwera lokalnego; pierwsza próba w sandboxie nie mogła otworzyć portu.
- Ograniczenie: wizualna kontrola na komputerze i telefonie niewykonana, ponieważ host przeglądarki jest niedostępny. Należy ją powtórzyć po przywróceniu dostępu.
