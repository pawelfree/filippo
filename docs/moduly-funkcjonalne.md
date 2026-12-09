# Moduły funkcjonalne

Aplikacja jest modularnym monolitem NestJS. Moduły działają w jednym procesie i korzystają ze wspólnej bazy; nie są niezależnymi usługami. Ich składanie i powiązanie tokenów z implementacjami znajduje się w `src/features.module.ts`.

| Funkcja | Kontrakt | Domyślna implementacja i właściciel danych |
| --- | --- | --- |
| Katalog znaczeń | `meaning-catalog/meaning-catalog.port.ts` | `PrismaMeaningCatalog`; `LexicalSense` |
| Generowanie znaczeń | `meaning-generation/meaning-generator.port.ts` | `OpenAiMeaningGenerator`; propozycje i historię obsługuje `MeaningJobStore` |
| Zlecenia znaczeń | `meaning-generation/meaning-job-store.port.ts`, `meaning-result-log.port.ts` | `PrismaMeaningJobStore`, `PrismaMeaningResultLog`; osobny `MeaningGenerationWorker` |
| Katalog ćwiczeń | `exercise-catalog/exercise-catalog.port.ts`, `exercise-validator.port.ts` | `PrismaExerciseCatalog`, `ExerciseContentValidator`; `ClozeExercise`, `ClozeExerciseUsage` |
| Generowanie ćwiczeń | `exercise-generation/exercise-generator.port.ts`, `exercise-generation-input/exercise-input.port.ts`, `generation-context.port.ts` | `ExerciseGenerator`; dane wejściowe przez katalog, profil i taksonomię |
| Zlecenia ćwiczeń | `exercise-generation/exercise-job-store.port.ts`, `exercise-job-runner.port.ts` | `PrismaExerciseJobStore`, `ExerciseGenerationWorker`; stan w `ClozeSession` należy do sesji |
| Ocena odpowiedzi | `answer-evaluation/answer-evaluator.port.ts`; `browser/cloze-answer-evaluation.ts` | `DefaultAnswerEvaluator` oraz czyste reguły przeglądarki; zapis oceny jest osobną operacją |
| Planowanie powtórek | `review-scheduler/review-scheduler.port.ts` | `FsrsReviewScheduler` i `FsrsService`; `FsrsState`, `FsrsReview`, `FsrsConfigRevision` |
| Profil gramatyczny | `profile/profile.port.ts`, `profile/grammar-profile.port.ts` | `ProfileService`, `GrammarObservationsAdapter`; `GrammarObservation` |
| Taksonomia | `taxonomy/taxonomy.port.ts` | `TaxonomyService`; walidowany plik i jego hash |
| Sesje nauki | `study/study-session.port.ts`, `study-selection.port.ts`, `cloze/cloze-session.port.ts` | `StudyService`, `ClozeService`; sesje, próby i kolejność utrwaleń |
| Postępy | `study/progress-analytics.port.ts`, `progress/progress-read-model.port.ts` | silniki FSRS i transakcyjny `PrismaProgressReadModel` |

## Podmiana

1. Zaimplementuj właściwy interfejs portu, w tym zachowanie dla błędów i ponowień; dane wyjściowe i semantyka muszą pozostać zgodne z odbiorcą.
2. W module kompozycyjnym zastąp powiązanie `provide: TOKEN` nową klasą lub fabryką i wyeksportuj token. Konsument wstrzykuje token, nie klasę adaptera. Przykładowo `MEANING_GENERATOR` oraz `EXERCISE_GENERATOR` zastępują odpowiednie adaptery OpenAI.
3. Dodaj test z alternatywną implementacją i sprawdź zachowanie operacji oraz błędów. Istniejące przykłady znajdują się w `tests/module-substitution.test.ts` i `tests/nest-injection.test.ts`.
4. Zmieniając FSRS, dostarcz zgodne implementacje `REVIEW_SCHEDULER`, `STATISTICS_ENGINE` i `SIMULATION_ENGINE` w składaniu modułu planowania. Obecne silniki analityczne i projekcja `PrismaProgressReadModel` rozumieją format FSRS i nie obsłużą automatycznie innego formatu kart.

## Transakcje i granice danych

Przyjęcie odpowiedzi formalnej, zapis obserwacji, zaplanowanie kolejnej powtórki, zapis próby i przesunięcie sesji wykonują się atomowo. Każdy uczestnik otrzymuje ten sam nieprzezroczysty `UnitOfWork`; adapter Prisma rozpoznaje wyłącznie konteksty utworzone przez `prismaUnitOfWork`. Inny adapter trwałości musi zapewnić równoważną wspólną transakcję dla wszystkich uczestników albo odrzucić nieobsługiwany kontekst. Nie wolno utrwalać kontekstu po zakończeniu transakcji.

Po `Again` utrwalenie jest powtarzane w sesji bez ponownej formalnej oceny FSRS i bez nowej obserwacji gramatycznej. Zapis wypracowanych ćwiczeń i postępu zlecenia jest atomowy; po usunięciu sesji worker nie zapisuje wyniku.

`PrismaProgressReadModel` jest celowym, tylko do odczytu wyjątkiem infrastrukturalnym: w jednej migawce składa projekcje z tabel znaczeń, ocen i prób dla statystyki i symulacji. Nie przyznaje ich własności modułowi statystyk. Zmiana modelu danych lub planowania wymaga równoważnej projekcji i testów zgodności. Inne moduły korzystają z portów, a nie z tabel innego właściciela.

Po restarcie nieukończone zadania znaczeń są oznaczane jako przerwane, a działające zadania ćwiczeń jako nieudane; oczekujące zadania ćwiczeń pozostają w kolejce. Oba workery zwalniają timery przy zamknięciu kontenera.

## Weryfikacja

`npm test` uruchamia testy reguł, podmiany providerów, granic, API i transakcji na tymczasowej bazie; `npm run build` kompiluje backend oraz przeglądarkę. Testy integracyjne mogą otwierać tymczasowy port i go zamykają. Kontrola granic w `tests/module-boundaries.test.ts` obejmuje najważniejsze przepływy; nowe zależności należy dopisać do reguł i objąć testem zachowania.
