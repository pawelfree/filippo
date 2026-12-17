---
name: recognize-words-in-images
description: Extract Italian vocabulary from photographed Polish or Italian word lists and underlined book text.
---

# Recognize words and expressions

Inspect the image and determine whether it contains a list of words or expressions, underlined text, or both. Extract list entries and underlined words or complete expressions. For book text, do not extract unmarked text.

Return the Italian words or expressions in the image. When a list pairs a Polish word or expression with its Italian translation, return only its Italian member or members. For a standalone Polish entry, return its Italian equivalent or equivalents in the same response. Do not separately return the Polish entry, generate lexical meanings, or add surrounding text. Keep expressions together and deduplicate the output. For Italian nouns remove a leading definite or indefinite article (for example, return `casa` for `la casa`, `amico` for `un amico`, and `agricoltura` for `l’agricoltura`); preserve articles inside an expression. Preserve Italian diacritics.

Use language `it` for returned Italian items. If an entry cannot be read or translated reliably, do not invent an answer: return an empty text with language `unknown`, mark it uncertain, and briefly explain in Polish. For an ambiguous reading or translation that can be provided, mark it uncertain and briefly explain in Polish. Return only the structured result requested by the caller.
