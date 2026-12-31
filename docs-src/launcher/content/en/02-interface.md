# The window at a glance

The window is built from four parts: the top bar, the tool list, the info bar and the side bar. Everything else — the editor, the group manager, the icon picker, the settings — opens in place or as a dialog and closes back to the same list.

![The item editor: icon, display name, target path, arguments, group, start folder, desktop name and the per-item switches.](../assets/img/en/02-interface-editor.webp)

## Top bar: profile switch and list actions

The top bar holds the **profile** switch and the actions that belong to the whole list: loading, duplicating, renaming and exporting a profile, the group manager, the settings, and the side bar toggle. The profile switch is also available with **Ctrl+P**.

## Tool list

Each group has a header row and a chevron. Items appear under their group with their icon and displayed name. An item whose target file is missing stays in the list and is marked **not found** — a broken stick is visible before a client sits down. Groups collapse and expand from the chevron, not from a click anywhere on the row.

## Info bar: selected tool path and parameters

Selecting an item fills the info bar. It shows the displayed name, the target path with `{Patch}` resolved, the parameters, the OS value and the size in KB. Items flagged as PE-only are marked **WinPE only**. With nothing selected the bar shows a short hint.

![The info bar of a selected tool, with path, parameters and platform.](../assets/img/en/02-interface.webp)

## Side bar

The side bar holds the day-to-day actions as sixteen buttons, opened with **F3**. It is the fast path for editing, adding, deleting and moving items without going through the menus. The buttons are grouped by purpose: run and create, reorder and organise, then save and settings.

## Tooltips

Every button in the side bar and the top bar explains itself: hold the mouse still on it for half a second and a tooltip appears under the control, with the keyboard shortcut next to the name (for example *Edit selected item (F2)*). Moving between buttons shows the next tooltip immediately, so you never wait twice.

The tooltip belongs to the button it describes, not to the mouse pointer: it does not follow the cursor, and it disappears when you leave the control or switch to another window.

## Keyboard shortcuts and navigation

| Key | Action |
|---|---|
| **F10** | Run the selected item |
| **Enter** | Run the selected item; **Shift+Enter** runs it as administrator |
| **F2** | Edit the selected item, or the selected folder |
| **F3** | Show or hide the side bar |
| **F7** | New virtual folder |
| **Ctrl+Q** | Beacon (quick search window) |
| **Ctrl+F** | Put the cursor in the list filter |
| **Ctrl+N / Ctrl+C / Ctrl+P / Ctrl+S / Ctrl+E** | New item, copy, profiles, save, open the profile in Notepad |
| **Del** | Delete the selected item (a small panel asks for confirmation) |
| **Up / Down** | Move the selection |
| **Ctrl+click / Shift+click** | Select several rows; a drag started on a selected row moves them all (see [Groups](03-groups.html)) |
| **Ctrl+Up / Ctrl+Down** | Move the selected item up or down; at the edge of a group the item moves into the neighbouring group |
| **Page Up / Page Down / Home / End** | Scroll a page, jump to the top or the bottom |
| **Esc** | Close what is open; with nothing open, clears the filter and hides the window to the tray |

## Launch behaviour, tray and snapping

After a program is started the launcher can do nothing, minimise, or go to the tray. The tray icon has its own menu: show, hide, settings, reset window position, exit. The window normally appears at the right edge of the screen, snapped against the taskbar; **reset window position** returns it there without changing its size. If a tray icon cannot be created, the window stays visible instead of disappearing.

The window also follows a change of the screen: when the resolution or the work area changes - a remote desktop session starts or ends, the monitor layout is rearranged, the taskbar is moved - it stays on the right edge and its bottom is pulled back above the taskbar instead of hanging off the screen. The same correction runs at startup, so a window position saved on a larger screen cannot push the list out of sight on a smaller one.

Three font sizes are available in settings, and every action that changes the profile shows a short confirmation for three seconds.

## Settings: language, text size, startup and update check

The settings window opens from the top bar and holds:

| Setting | Values |
|---|---|
| Language | interface language |
| Text size | Small, Normal, Large |
| Start menu in quick search (Beacon) | on or off (see [Search](04-search.html)) |
| Administrator mode | run as administrator: the launcher restarts itself elevated at startup (UAC) |
| After launching | nothing, minimize or to tray |
| Startup | start with Windows (not applicable in WinPE) |
| Update check | weekly, monthly or never (PRO, see [Licence and updates](09-licence-and-updates.html)) |

The buttons at the bottom reset the window position, open the log, restore the defaults, save or cancel. Settings are stored in `ui.dat`; **Save** applies them at once.
