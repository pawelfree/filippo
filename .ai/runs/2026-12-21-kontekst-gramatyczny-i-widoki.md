# Konteksty gramatyczne i czytelność widoków

- Data: 2026-12-21
- Status: zakończona
- Cel: rozszerzyć instrukcje generatora o różnorodność kontekstu zdań według profilu, poprawić mobilny wybór kategorii i uprościć ekran główny.
- Powiązanie: [analiza profilu](2026-12-21-analiza-profilu-gramatycznego.md).
- Działania: dodano do instrukcji generatora dobór różnorodnych konstrukcji całego zdania z profilu, bez przypisywania obserwacji samemu kontekstowi. W profilu zmieniono mobilną listę kategorii na pionową z przewijaniem; usunięto powtórzone podpisy i objaśnienia serii z ekranu nauki.
- Kontrole: `npm run build` przechodzi; 19/19 testów `today-screen`, `govuk-assets`, `cloze-study` po uruchomieniu lokalnego serwera poza sandboxem. Przeglądarka Chrome, widok 400 px: czytelna lista kategorii, wybór kategorii aktualizuje listę kompetencji, ekran główny pokazuje liczniki i przyciski. Podgląd korzystał z danych testowych.
- Decyzja: pozostawiono informację o niepełnej historii i różnicy między planowaną a dostępną paczką. Nie generowano nowych ćwiczeń przez OpenAI, więc rzeczywisty wpływ na różnorodność należy ocenić na kolejnych wynikach modelu.
- Wynik: zakończono wszystkie trzy zmiany. Istniejące ćwiczenia nie zmieniają się.
