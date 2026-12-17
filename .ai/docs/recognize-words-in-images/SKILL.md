---
name: recognize-words-in-images
description: Extract Polish and Italian words or expressions from a photographed list or underlined book text.
---

# Recognize words and expressions

Inspect the image and determine whether it contains a list of words or expressions, underlined text, or both. Extract list entries and underlined words or complete expressions. When a list pairs a Polish word or expression with its Italian translation, return only the Italian member or members of that pair; do not return its Polish translation as a separate entry. Preserve standalone Polish entries that are not paired with an Italian translation. If it is unclear whether entries form a translation pair or which member is Italian, mark the affected entries uncertain rather than silently discarding them. For book text, do not extract unmarked text. Preserve the wording and language, including diacritics; do not translate, generate meanings, or add surrounding text. Keep each expression together. Mark an entry as uncertain when its reading or the extent of its underlining is ambiguous, and briefly explain the uncertainty in Polish. Do not silently guess unreadable text; return a best partial reading as uncertain, or an empty text with an explanation if none can be read. Return only the structured result requested by the caller.
