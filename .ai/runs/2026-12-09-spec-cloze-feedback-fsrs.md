# Specyfikacja informacji zwrotnej cloze i oceny FSRS

Date: 2026-12-09  
Status: completed

- Cel: przygotować specyfikację wpisywania odpowiedzi z kolorowaniem liter i wyborem oceny FSRS; aktualizacja profilu gramatycznego poza zakresem.
- Specyfikacja: [szkic](../specs/2026-12-09-cloze-feedback-i-ocena-fsrs.md).
- Działania: sprawdzono istniejące specyfikacje cloze, kolejkę FSRS i aktualny przepływ odpowiedzi; zapisano szkic oraz pytania blokujące projekt.
- Kontrola: sprawdzono zgodność szkicu z zakresem zgłoszonym przez użytkownika; implementacji ani testów nie uruchamiano.
- Decyzje: istniejący automatyczny wybór Easy/Again ma zostać zastąpiony propozycją i wyborem użytkownika; profil gramatyczny wyłączony.
- Użytkownik potwierdził liczenie całego nieprzerwanego ciągu czerwonych liter jako jednego błędu, edycję wyłącznie od końca, progi ocen, natychmiastowy zapis innej oceny i dopasowanie do jednego z wielu wariantów.
- Sprawdzono źródło FSRS: Hard, Good i Easy oznaczają sukces, a Again porażkę; wybór innej oceny po błędnej odpowiedzi jest świadomą decyzją użytkownika. Źródło: https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm.
- Użytkownik potwierdził dowolną liczbę prób pierwszej litery i pokazanie najbliższego rozwiązania; dla pustej odpowiedzi pierwszy wariant.
- Uzupełniono projekt, kryteria akceptacji i plan wdrożenia; przegląd zakresu wskazał konieczność doprecyzowania przechodzenia między lukami oraz konfliktu równoległych kart, co uwzględniono.
- Nierozstrzygnięte: brak blokujących decyzji; sposób wyliczania podobieństwa i nawigacja między lukami są propozycjami w specyfikacji.
- Wynik: aktywna specyfikacja gotowa do przeglądu; kod aplikacji nie został zmieniony.
