# Word list sources and licences

`dictionary.txt` and `common.txt` are extracts of two published word lists. Only four-letter words made of the letters a to z are kept. `blocklist.txt` was written for this project and is under the project's MIT licence.

## ENABLE

- **Used for:** `dictionary.txt`.
- **What it is:** the Enhanced North American Benchmark Lexicon (`enable1.txt`), a word list made for word games by Alan Beale and others.
- **Source:** <https://github.com/dolph/dictionary/blob/master/enable1.txt>
- **Licence:** public domain. The list's authors released it to the public domain.

## SCOWL

- **Used for:** `common.txt` (sizes 10 and 20) and `dictionary.txt` (sizes 10, 20, and 35).
- **What it is:** Spell Checker Oriented Word Lists, version 2020.12.07, by Kevin Atkinson. The files used are `final/english-words.*` and `final/american-words.*`. A lower size number means more common words.
- **Source:** <http://wordlist.aspell.net/> (download: <https://downloads.sourceforge.net/wordlist/scowl-2020.12.07.tar.gz>)
- **Licence:** the SCOWL copyright notice below. The full `Copyright` file in the download also lists the terms of the lists that SCOWL was built from. Those sources are in the public domain or under similar permissive terms.

```
Copyright 2000-2018 by Kevin Atkinson

Permission to use, copy, modify, distribute and sell these word
lists, the associated scripts, the output created from the scripts,
and its documentation for any purpose is hereby granted without fee,
provided that the above copyright notice appears in all copies and
that both that copyright notice and this permission notice appear in
supporting documentation. Kevin Atkinson makes no representations
about the suitability of this array for any purpose. It is provided
"as is" without express or implied warranty.
```

## Rebuild the lists

1. Download `enable1.txt` and the SCOWL archive from the sources above.
2. Extract the SCOWL archive.
3. Run the script with the two paths:

   ```sh
   node scripts/make-wordlists.mjs path/to/enable1.txt path/to/scowl-2020.12.07/final
   ```

The script overwrites `data/dictionary.txt` and `data/common.txt`.
