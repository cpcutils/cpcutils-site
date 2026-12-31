# Search

There are two ways to find something: the filter in the list header, and the **Beacon** window on **Ctrl+Q**. They answer different questions, and they look in different places.

## Filtering the list

The filter narrows the list you already have. It does not open a window, it does not query the disk, and it does not need a confirmation step: the first character typed narrows the list.

- Typing filters immediately, without pressing Enter.
- **Backspace** widens the list again, one character at a time.
- Matching is accent-insensitive, so `lemezkep` finds `Lemezkép` and `particio` finds `Partíció`.
- Groups collapse to the items that match; a group with no match disappears from the list entirely.
- The match is checked against the displayed name, so the tool is found by the name you gave it, not by its file name on disk.

Deleting the last character of the filter restores the full grouped list with the previous expansion state. **Esc** clears the filter and leaves the list as it was.

## Beacon (Ctrl+Q)

**Ctrl+Q** opens the **Beacon**: a small search window that appears anywhere on screen, whatever the launcher is doing. Its field reads *Search with Beacon…*. It is the path for "I know the name, I do not want to look for it".

It answers from three places at once:

| Result | Comes from | What happens on **Enter** |
|---|---|---|
| An item of the profile | the profile you have open | Starts it. **Shift+Enter** starts it as administrator |
| A virtual folder | the profile you have open | Opens the folder in the list, so its items are one click away |
| A program of the Start menu | Windows: Start menu, Store apps, App Paths | Starts it. **Shift+Enter** starts it as administrator |
| The last row, **Search the web** | Google | Opens a search with what you typed |

Every row shows a second line with where it comes from: the target path for a profile item, or `Start menu: …` for a program Windows itself has registered. That line is also the answer to "why is this in the list at all".

The list is keyboard-first: **Up / Down** move the selection, **Enter** runs, **Esc** closes. Each profile row also has a small folder button on the right that opens Explorer with the target file selected, which is the fast way to check what a profile entry actually points at.

**Ctrl+V** or **Shift+Insert** pastes text into the box; line breaks become spaces.

Two more actions work on the highlighted result: **Ctrl+Enter** opens the folder of the target in Explorer (with the file selected when it exists), and **Ctrl+Shift+C** copies the target path to the clipboard - handy when the path is needed in a command prompt or another tool. On a Start menu result both use the real target behind the shortcut.

All three shortcuts are also shown as clickable keycaps under the list - **[Shift+Enter] Admin**, **[Ctrl+Enter] Folder**, **[Ctrl+Shift+C] Copy path** - and they run the same action on the highlighted result. When nothing is selected they are greyed out and do not react.

![The quick search window: Start menu results, the keycaps under the list and the web row.](../assets/img/en/04-search-start-menu.webp)

The window closes when you press **Esc**, click the clear button, or click anywhere outside it - it never stays in the way. Pressing **Ctrl+Q** again while it is open closes it too.

At most six results are shown, plus the web row. When there are more matches than that, the best ones win - the order is described below.

### Calculator

If the text in the box is an arithmetic expression, the first row shows the result instead of a search hit. **Enter** copies the plain number to the clipboard. The usual operators work - `+ - * / ^`, parentheses and `%` - along with `sqrt()`, `round()` and `abs()`; anything that is not an expression is searched as before.

![A calculation in the quick search: the result is the first row, and Enter copies it to the clipboard.](../assets/img/en/04-search-calculator.webp)

### Command mode (>)

If the first character in the box is `>`, the window lists command lines instead of programs. The built-in templates cover the usual commands with a short description - 251 of them, in the interface language. Your own commands live in `commands.txt` next to the launcher.

**Enter** runs the command in a command window (`cmd /k`), **Shift+Enter** runs it as administrator and **Ctrl+Enter** opens PowerShell. In command mode the profile, Start menu, web and calculator sources are off.

### Paths, settings pages and built-in tools

A typed path - `X:\`, `\\server\share`, `%windir%`, `shell:` - becomes the first row. **Enter** opens it, **Shift+Enter** opens an administrator command window in that folder, **Ctrl+Enter** opens it in Explorer. Nothing is read from the disk while typing.

Windows Settings pages are found by their name and keywords: `windows update`, `display`, `bluetooth`, `recovery` and many more (`ms-settings:` URIs). **Enter** opens the page directly. In WinPE there is no Settings, so these rows are hidden.

Built-in tools are found by name or by a short name: `cmd`, `powershell`, `regedit`, `services`, `diskmgmt`, `devmgmt`, `msconfig`, `taskmgr`, `control`. A tool whose file is not on the system is left out - in WinPE this hides PowerShell, Task Manager and the management consoles.

### Network addresses

The adapters of the machine appear in the list with their IP address and MAC address; virtual adapters are marked **virtual**. **Enter** copies the IP address, **Shift+Enter** the MAC address and **Ctrl+Enter** both. When the typed text asks for a MAC address (for example `mac`), Enter copies the MAC address.

### Private search

With the web row selected, **Shift+Enter** opens the search in a private window of the default browser (InPrivate in Edge, incognito in the Chromium browsers, private window in Firefox). When the browser cannot be started privately, the search opens normally.

## Where the Start menu results come from

The launcher builds its own index of the programs Windows knows about. It is built in the background while the program starts and takes a fraction of a second for a few hundred entries; nothing is written to disk and no administrator rights are needed.

The index contains:

- **Start menu shortcuts** of the current user and of all users, including the subfolders (down to four levels).
- **Store and UWP apps** from the Windows application list, with their real icon.
- **App Paths entries** - programs that can be started from the Run dialog but have no Start menu icon.

Three details matter in daily use:

- **The Windows language is used.** A program shows up under its localized name, and the English file name is kept as an alias next to it. So `szamitogep` and `computer` both find *Számítógép-kezelés*, and `calc` and `szamologep` both find the calculator.
- **Dead shortcuts are skipped.** A link whose target no longer exists does not become a result.
- **One row per program.** If a program is both in your profile and in the Start menu, you get a single row, and it carries the localized Windows name. Where your profile entry and the Windows entry start the same file, your entry is kept with its icon, parameters and administrator flag; where only the name is the same, the Windows entry is the one shown and run.

In WinPE there is no Start menu, so the Beacon looks only at the profile and its folders. The web row stays. See [WinPE](07-winpe.html).

### Switching the Start menu off

The Start menu source can be turned off in **Settings**, with the **Start menu in quick search (Beacon)** switch. This is for machines where the Windows menu is noise: only the profile and its folders are searched, and the index is not built at all - no background work, no memory use.

The switch takes effect immediately after saving; an index that is already in memory is kept, so turning it back on does not rebuild it. WinPE ignores the switch, because there is no Start menu to index in the first place.

## In which order results appear

Results are ranked by how well the name matches, not by where they come from - a Start menu program with a better name match comes before a profile entry that only matches by its path.

| Order | Match |
|---|---|
| 1 | The name is exactly what you typed |
| 2 | The name starts with what you typed |
| 3 | A word inside the name starts with what you typed |
| 4 | The English alias starts with what you typed |
| 5 | The name or the alias contains what you typed |
| 6 | The file name of the target (`msedge`) contains it |
| 7 | Only the folder path contains it |
| 8 | A virtual folder name matches |
| 9 | The web row |

On the same rank a profile entry stays ahead of a Start menu entry, so your own list keeps its weight when the match is equally good. This is what puts **Microsoft Edge** above a web-app shortcut that merely runs on Edge: the program matches by name, the shortcut only by its path.

A monogram match sits at rank 5: after the name matches and ahead of the path matches.

## Monogram search

The first letters of the words and CamelCase parts of the displayed name work as a short alias: `tc` finds Total Commander, `hds` finds Hard Disk Sentinel. The monogram must be at least two characters, typed without spaces, and it matches from the start of the name. It applies to profile items and Start menu results.

## Learning from use

The launcher remembers what you launch and which queries led to it, in `usage.dat` next to the executable. A program used or searched for often moves ahead: a word-start match can be lifted one rank band, and a weak match (contains, monogram or path) up to two bands. This is enough for a frequently used word-start match to pass a name-prefix match; exact and name-prefix matches are never lifted. Profile items, folders and Start menu results are learned; the web row and commands are not. Without a writable folder the learning stays in memory for the session. The part of the name that matched is highlighted in the result row.

## Which one to use

- **Filter** when you want to see the result in context: which group it belongs to, what sits next to it.
- **Beacon** when you already know the name: it does not disturb the list, and it also finds folders, Start menu programs and the web row.

## Search at startup

The launcher can be started with a filter already applied, using `--filter <text>`. This is useful for a dedicated shortcut or a PE shell entry that opens the list at one specific tool set.

![The quick search window with matches from the profile and from the Start menu.](../assets/img/en/04-search.webp)

## What search does not do

Neither search reads inside files or scans the disk for programs. The Beacon only knows what Windows itself has registered: items reachable from Win+X or a control panel applet without a Start menu shortcut are not in the index, and a program without a Start menu entry, an App Paths entry or a profile entry will not be found. If an item is missing from the profile, search will not find the file - the info bar and the **not found** marker tell you what the profile expects and where it expects it.
