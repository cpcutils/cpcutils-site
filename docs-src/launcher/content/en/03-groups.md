# Groups

Groups are the structure of the list. They do not correspond to folders: an item belongs to a group because the profile says so, not because of where the file sits on disk. Moving a file does not reorder the list, and reordering the list does not move a file.

## Managing groups

The group manager creates, renames, reorders and deletes groups. The order of the groups is the order you set — up and down move a group, and the result is saved with the profile.

| Action | Effect |
|---|---|
| New | Adds an empty group at the end of the list |
| Rename | Changes the displayed name only; items stay in the group |
| Up / Down | Moves the group, and with it every item inside |
| Delete | Removes the group; a group that still contains items is refused |

A group that is not empty cannot be deleted. Empty it first, or move its items to another group — the program does not delete tools silently.

Changes made here are applied to the list immediately: renaming a group updates its header row, a new group appears, a deleted one disappears. Closing the group manager (**Save** or **Close**, and **Esc** too) keeps the changes — Close saves whatever is still unsaved instead of throwing it away.

## Moving an item to another group

The same action has three entry points, all with the same result:

| Where | How |
|---|---|
| Right-click an item | **Move to group**, then pick the group from the popup |
| Side bar | The **move to group** button, then pick the group |
| Mouse | Drag the item onto the other group's row |

The popup lists the groups in alphabetical order and scrolls: use the wheel, drag the scroll bar, or the arrow keys. The list is always complete, so a newly created group is reachable even when it sits far down the list.

At the top and bottom of a group the **up and down** keys carry the item into the neighbouring group: up moves it to the end of the group above, down to the start of the group below. This also works when the target group is still empty.

## Reordering inside a group

**Ctrl+Up** and **Ctrl+Down** move the selected item one place. At the first item the step goes to the group above, at the last item to the group below - the item changes group.

## Sorting groups and items A-Z

**Sort A-Z** sorts the items inside one group. **Sort all groups** does the same across the whole profile. Folders are sorted with them: the folders of a group are ordered as well, and the items inside a folder keep their own order. The first time an item is moved by hand, that group switches to manual order and is no longer re-sorted automatically; a short message confirms it. New items are inserted alphabetically in an alphabetical group, and after the selected item in a manual group.

## Hidden groups and shortcuts

A group can be marked hidden. A hidden group is not shown in the launcher list, but its items are still part of the profile and their shortcuts are still generated. This is how a set of tools can appear on the PE desktop without occupying the list.

![The group manager with reorder buttons and the hidden flag.](../assets/img/en/03-groups.webp)

## Collapsing groups from the chevron

A group collapses only from its chevron. Clicking the row itself selects the group instead of folding it, so a mis-click never hides the items you were aiming for. While a search filter is active, groups that have items but no match are not drawn - a group that is completely empty stays visible, so an emptied group is never lost by accident.

## Virtual folders

A folder inside a group collects items that belong together — the partitioning tools, the diagnostics, whatever you keep reaching for as a set. It is virtual: nothing is moved on disk, the folder lives in the profile.

A folder is created inside the selected group: **F7**, the folder button in the side bar, or **New folder** in the right-click menu of the list. After **F7** the name is ready for typing - type it and press **Enter**; **Esc** cancels. The folder can have its own icon: **F2** on the folder row opens the folder editor with the name, the icon, the group and the "starts expanded" switch. The icon is chosen the same way as for an item - the picker offers the program icons, the icon library and a file you choose.

| Action | Effect |
|---|---|
| **F7** or the folder button | Creates a folder in the selected group. Its name is ready for typing - type it and press **Enter**, no extra click is needed |
| Double-click / Enter / the chevron | Expands or collapses the folder in the list. Its items become normal rows, indented under the folder, so they can be selected, started, edited (**F2**), moved or deleted like any other item |
| **F2** on the folder row | Opens the folder editor: name, icon, group, and whether the folder starts expanded |
| Right-click the folder row | Its own small menu: **New program** (the item goes straight into that folder), **Edit folder** (F2), **Delete folder** (**Del**) |
| Hover the row | After a moment the folder previews in a popup, so you can start an item without expanding the list |
| Drag out an item | The item leaves the folder and becomes a normal row in the group |

Expanding a folder is only a view: no file is touched, the items keep belonging to the folder. The expanded state is part of the profile, so a folder you leave open is still open the next time the launcher starts — and the same switch sits in the folder editor.

The hover preview belongs to the launcher window: it takes itself away as soon as you click anywhere outside the launcher, and it never floats above another application.

![The folder preview: hovering a folder row shows its items in a popup, ready to start.](../assets/img/en/03-groups-folder-preview.webp)

Right-clicking an item inside the preview opens a shorter menu that acts on that item only: run, run as administrator, edit, show the file, move to another group, duplicate, remove from folder, delete. **Remove from folder** takes the item out of the folder and puts it at the end of the group the folder belongs to; from there it can be moved to another group with **Move to group**. The list-level entries (new program, new group, new folder) are not offered here, because the list selection does not change - those belong to the main list. The same **Remove from folder** entry appears on an item row while the item sits inside an expanded folder. The preview stays on screen while the menu is open. Move the pointer away - off both the menu and the preview - and after a moment (about a third of a second) the menu closes and the preview fades away with it, so nothing is left floating over the list. While a menu is open, hovering a folder row does not bring up a second preview: one menu at a time.

A folder holds items, not other folders: one level, on purpose. Deleting a folder does not delete the items in it — they return to the group as normal rows.

## Moving items: drag and drop

An item can be dragged to a new place in the list. While dragging, a line shows where it will land, and if the pointer comes near the top or bottom edge the list scrolls by itself.

- Dropping **between two rows** sets that position: the upper half of a row means *before* that item, the lower half means *after* it.
- Dropping **on a folder row** moves the item into that folder.
- Dropping **on a group header** moves the item into that group: the upper part of the header puts it first, the rest of the row puts it last. An empty group is a valid target - it highlights like a folder.
- Dropping on the **empty area below the list** puts the item at the end of the last group.

Dragging a folder moves the folder and everything in it; a folder can be dropped into another group but not into another folder.

Reordering by hand switches the group to manual order — the same rule as the sort buttons above.

## Selecting several items

Rows can be selected in groups, and the whole selection can be moved in one step:

| Action | Effect |
|---|---|
| **Ctrl+click** | Adds a row to the selection, or takes it out again |
| **Shift+click** | Selects the range between the anchor row and the clicked row |
| Plain click | Back to a single selected row |
| Start a drag on a selected row | Moves every selected row together, keeping their order |

Everything else still acts on the active row only: **Enter**, **Del**, **F2** and the side bar buttons do not multiply onto the selection. A large selection cannot be launched or deleted by accident - it is a moving tool, not a bulk editor.

The footer shows the state of the list: the number of items, how many are missing or hidden; while several rows are selected it shows how many are selected.

## Dropping files and folders from Explorer

Files can be dragged from an Explorer window onto the list, and they become normal items of the profile:

| What is dropped | What happens |
|---|---|
| A program, a `.lnk` or a `.url` file | Becomes an item in the group you dropped it on |
| A folder | Becomes a virtual folder with the folder's name, and the files and shortcuts on its first level go inside it. A name that already exists gets a ` (2)` suffix |
| A shortcut that points to a folder | Becomes an item that opens that folder in Explorer. In WinPE this is refused - there is no Explorer to open it with |
| Any other file | Becomes an item; it starts with the program associated with its type |

Nothing is copied: the item points at the file where it already is, exactly like an item added by hand. The one exception is the shortcut to a folder, which stays a `.lnk` in the profile so that it keeps its own icon.

## Move to another group without dragging

The side bar has a **move to group** button: it lists the groups in a popup, and choosing one moves the selected item there. This is the reliable path when the target group is scrolled out of sight.
