# Daily translation run: Kyrgyz, Russian, Spanish

Each day one essay is translated and published in each of Kyrgyz (ky), Russian (ru) and Spanish (es).
Richard Hewitt (Risbek) has asked for these to go live **without waiting for review**: readers review them online and corrections follow.
So the run must check its own work carefully before it publishes.

## Files

- `scripts/translation/queue.json` – the order of source essays (`sources`) and what each language has done (`done`: source → translated file name). `pending_publish` lists finished translations held as drafts that the next run publishes.
- `content/essays/*.md` – essays. A translation is a new file with `lang: ky`, `lang: ru` or `lang: es` in its front matter. The build puts it at `/<lang>/essays/<file name>` and lists it first on `/<lang>/essays`.
- `scripts/translation/verse.py` – prints verses word for word from the site's Kyrgyz scripture (`бичик/`). `--books` lists the book numbers (they are not in the usual order: e.g. book-43 John, book-52 Romans, book-56 Ephesians, book-19 Psalms).
- The full glossary is the Claude Doc "LTI language requirements" (https://claude.ai/artifact/WPggPpfLRTAB4oidCNjM1i). The rules below repeat what a run needs.

## Steps for each run

1. `git pull` the repository. Read `queue.json`.
2. Add any English essay in `content/essays` (no `lang`, or `lang: en`) that is missing from `sources` to the end of `sources`, newest first.
3. For each language in `pending_publish`: set `draft: false` and today's date in that file (rename the file so its date prefix is today), update `done`, remove it from `pending_publish`.
4. For each language (ky, ru, es) with no item published today: take the first source in `sources` not in that language's `done`. Translate it (rules below). File name: `YYYY-MM-DD-<short Latin transliteration of the translated title>.md`, today's date, `date:` today, `draft: false`, `lang:` set, `author:` as in the source (Kyrgyz/Russian render "Richard Hewitt (Risbek)" as «Ричард Хьюитт (Рисбек)»; Spanish keeps "Richard Hewitt (Risbek)").
5. Check every translation (checklist below). Fix anything that fails.
6. `npm ci` (first time) and `npm run build`. It must finish and print the essay counts for ky, ru and es.
7. Update `queue.json`, commit with a clear message, `git pull --rebase`, then push to `main`. Netlify publishes from `main`.
8. After about two minutes, fetch the new pages on https://losttribesinstitute.com/<lang>/essays/<slug> to confirm they are live.
9. Report: titles and links of what went live, anything uncertain, and any rule you could not meet.

## Rules for all three languages

- Translate the whole essay faithfully: same sections, same claims, same sources and links. Do not add facts. Where the source quotes someone in English (Adair, scholars), translate the quotation and keep it in quotation marks.
- **Every translation uses the modern form of its language**, as people speak and write it today: current spelling and grammar, everyday vocabulary, no archaic, bookish or liturgical forms. This applies to verses too.
  - Kyrgyz: today's standard Kyrgyz (Cyrillic) as written in Bishkek; no outdated Soviet-era or Arabic-script forms, no Kazakh or Russian calques where a Kyrgyz word exists.
  - Russian: today's literary Russian; none of «сей», «оный», «дабы», «ибо», «се», «доколе», «отрок», «уста», «очи» or other Church Slavonic forms.
  - Spanish: today's neutral Latin American Spanish (ustedes, not vosotros); none of «he aquí», «mas» for "but", «empero», «vuestro» or other old forms.
- Plain, modern, everyday language. No church vocabulary in the site's own voice, no archaic religious wording. Avoid the "AI" style: no staged one-line sentences, no "not X but Y" flourishes, no punchy mirrored closing lines.
- The site is not a Christian site. It serves Jesus-centered communities of all faiths. **No Christianese in any form, in any language**: no church words, no church jargon (saved, born again, ministry, fellowship, witness, gospel, church, Christian, Christ, Bible study, pastor, amen, hallelujah, LORD in capitals, and their equivalents in Kyrgyz, Russian and Spanish), no pious tone. They appear only inside quotations of other people or in English titles. Run `python3 scripts/translation/christianese.py <new files>` and reword every hit in the site's own voice; the word lists in that script are a minimum, not the whole rule.
- The Institute does not believe in conversion. Every translated essay ends with a short paragraph saying that although these customs point to Jesus, the Institute does not ask anyone to leave their faith and convert; God made each people with its own language, customs and character, and each people can live out the teachings of Jesus within its own culture. (If the essay already says this, do not repeat it.)
- Link to Jesus: keep it where the source essay has one. If it has none, add a short paragraph only when a clear connection between the customs discussed and Jesus can be found and said simply, quoting one Hebrew Bible verse and one New Testament verse that support it. Risbek expects about 80–90% of articles to have such a connection, so look for it carefully: most essays on these peoples' customs have one. **But never force it.** If none can be found or said simply, add nothing, and say so in the run report.
- The Ten Tribes are not Jews, Judaism or the modern state of Israel. Use Jew/Jewish/Judah only for the southern kingdom and its descendants.
- Seed language (Israel sown among the nations), never "mass descent".
- Never name Wu Damin; write "our Chinese colleague" in the target language.
- Do not cite Wikipedia when any other source exists.
- "Bible" and "biblical" are rarely used. Prefer Scripture, the Tanakh, the prophets, the Torah.
- "Lord of Hosts" is "Lord of Armies".
- Verse numbering: where the target-language text numbers a verse differently, give its number and put the other in parentheses, e.g. Забур 125:1–2 (126:1–2).
- Pronouns that are taken to point to Jesus are not capitalized unless the original text does so.
- Titles of English books, essays and videos stay in English; add a translated title in brackets or guillemets after it when it helps.
- End with a line linking to the English original (`/essays/<source>.html`).

## Kyrgyz (ky)

- Quote every verse **word for word** from the site's scripture with `verse.py`, and link each reference to it: `[Сандар 31:19](/бичик/book-04.html#c31-v19)`. Check each anchor exists. Use the book names the scripture uses (Башталыш, Мисирден Чыгуу, Лебилер, Сандар, Мыйзамды Кайталоо, Нундун уулу Жашыя, Биринчи/Экинчи Шемуел, Забур, Ышайа, Жеремия, Жезекиел, Ошуя, Амос, Жакан жазган Сүйүнчү, Ыйык Элчилердин Иштери, Римдиктерге, Эфестиктерге…). Names as in the scripture: Жакып, Манаса, Дөөт, Голийат, Уза, Муса, Арун.
- Messiah: «Машайак» (as the scripture spells it). Jesus: Ыйса. God: Кудай, Теңир, Жараткан, Эгедер, Барбардыгер, Эң Жогорку Кудай. Lord of Armies: Кошуун Теңири.
- Scripture: чар китеп, бичик жазма, Бичик Жазмасы, пайгамбарлардын кол жазмасы, Ыйык Жазма, Кудай Сөзү, Кудайдын кеби. Avoid Библия (only in hidden search text).
- Tanakh: Тоорат, Забур. Good news: Сүйүнчү, кабар.
- House of worship: шерене, чогулуш, курултай. Avoid чиркөө.
- Avoid Христос, Евангелие, жөөт/еврей for the Ten Tribes, «башка динге өтүү» except to say the Institute does not ask for it.
- The Institute: "Lost Tribes Institute (Жоголгон уруулар институту)" at first mention.
- Kyrgyz only: check there are no Kazakh letters (ә, қ, ғ, ұ, і, һ) and no Kazakh word forms.

## Russian (ru)

- Verses: translate fresh from the Hebrew and Greek into everyday Russian. Do not quote the Synodal translation.
- Messiah: Мессия, Помазанник. Jesus: Иисус, Йешуа (Иешуа). Avoid Христос.
- God: Бог, Всевышний, Господь (not in capitals). Lord of Armies: Господь воинств. Avoid «Господь Саваоф».
- Scripture: Писание, Танах, Тора, книги пророков. Use «Библия» rarely. Good news: благая весть, весть. Avoid «Евангелие» except as a book title.
- House of worship: дом молитвы, собрание, община. Avoid «церковь» in the site's own voice.
- Avoid обращение/обратиться в веру except to say the Institute does not ask for it.
- The Institute: "Lost Tribes Institute (Институт потерянных колен)" at first mention. Ten Tribes: десять колен Израиля, потерянные колена.
- Names: Ричард Хьюитт (Рисбек), Марго Кроссинг, Джеймс Адэр, чероки, чикасо, чокто, маскоги (крики), навахо (дине).

## Spanish (es)

- Verses: translate fresh from the Hebrew and Greek into everyday Spanish. Do not quote Reina-Valera or other published versions.
- Messiah: Mesías, el Ungido. Jesus: Jesús, Yeshúa. Avoid Cristo.
- God: Dios, el Altísimo, el Señor. Lord of Armies: el Señor de los Ejércitos.
- Scripture: las Escrituras, el Tanaj, la Torá, los profetas. Use «Biblia» rarely. Good news: la buena noticia, el mensaje. Avoid «evangelio» except as a book title.
- House of worship: casa de oración, comunidad, reunión. Avoid «iglesia» in the site's own voice.
- Avoid convertir/conversión except to say the Institute does not ask for it.
- The Institute: "Lost Tribes Institute (Instituto de las Tribus Perdidas)" at first mention. Ten Tribes: las diez tribus de Israel, las tribus perdidas.
- Use neutral Latin American Spanish.

## Checklist before publishing (every translation)

1. Nothing left untranslated except names and English titles; no paragraph or section dropped (compare headings and paragraph count with the source).
2. Every verse reference checked: Kyrgyz quotes match `verse.py` output exactly and every `/бичик/` link anchor exists; Russian and Spanish verses are fresh translations whose meaning matches the Hebrew/Greek.
3. Run `python3 scripts/translation/christianese.py` on the new files and reword every hit that is in the site's own voice; read the text once more for church jargon the script cannot catch. Scan Kyrgyz for Kazakh letters.
4. Dates, numbers, names and sources match the source essay.
5. The closing no-conversion paragraph is present; any link to Jesus is natural and simply said, never forced; the link to the English original is present.
6. Front matter valid (`title`, `date`, `author`, `lang`, `summary`, `draft: false`); the build passes.
7. Render the page locally (or read the built HTML) and look at it once.

## Main pages in other languages
The home, contact, symposiums, thanks and books pages exist in Kyrgyz (`ky/`, made by `scripts/ky/*.py`) and in Russian and Spanish (`ru/`, `es/`, made by `python3 scripts/i18n/build_ru_es.py`, text in `scripts/i18n/ru_es_text.py`). The language menu on every page comes from `scripts/i18n/langmenu.py`. These daily runs do not rebuild those pages; they only add essays.

Since Dec 22, 2026 the site also has home pages in Assamese (`as/`), Mandarin in Simplified characters (`zh/`) and Cantonese in Traditional characters with Hong Kong usage (`yue/`), made by `python3 scripts/i18n/build_more.py` from `scripts/i18n/more_text.py`. Karbi (`mjw/`) has a placeholder: the English home page with a note, kept out of search results until Karbi readers check a translation. The language menu is a drop-down; after changing `langmenu.py`, rerun `en_menu.py`, `build_ru_es.py`, `build_more.py` and `scripts/ky/*.py`. Essays in these four languages are added in separate batches, not by the daily run.
