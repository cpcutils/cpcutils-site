# Licence and updates

The launcher runs without a licence. A licence - the **PRO** edition - adds the update check and the choice of how often it runs. Everything that touches the profile, the groups, the icons and the shortcuts works in both editions.

## Free and PRO licence comparison

| | Free | PRO |
|---|---|---|
| Tool list, editor, groups, profiles | yes | yes |
| Icons, shortcuts, WinPE support | yes | yes |
| Update check from the About window | - | yes |
| Update check frequency (weekly, monthly, never) | fixed at weekly | selectable |

With no valid licence the frequency field in the settings is dimmed and shows the **PRO** badge; clicking it explains that the option belongs to the PRO edition instead of silently doing nothing.

## A portable licence

The licence is not bound to a computer. It is a signed token that lives in the `keys\` folder next to the executable:

| File | Content |
|---|---|
| `keys\license.bin` | the token protected with DPAPI for the current Windows account |
| `keys\license.bin.plain` | the same token as a plain file, written at activation |

Both files are written when a key is activated, and the plain copy is what makes the licence travel: copy the whole folder - to another drive, a USB stick, a network share or a PE image - and the copy starts in PRO without activating again. The token is signed by the vendor, not encrypted: it identifies the licence but cannot be forged or edited.

A read-only medium (a PE image, a locked stick) is not a problem as long as the `keys\` folder was prepared with the token before the media was closed. If the folder cannot be written, activation cannot be stored there; run the launcher from a writable folder, activate, then copy the folder back.

The About window shows the licence ID on the licence card (`Licence ID: CPC-PRO-...`). Click the ID to copy it to the clipboard - that is the reference to quote when you open an issue on GitHub. The ID is not the licence key: never post the key or the licence files.

## Activating a licence key

Open the licence window (About, or the licence button in the settings) and paste the key in the form `ML-XXXX-XXXX-XXXX-XXXX`. **Activate** checks the key online and stores the token immediately; the edition line in the About window switches to **PRO**. The window also exports the token to a file and imports one back, which is how a machine without internet is licensed: activate somewhere else, export, import there.

There is no seat counter and no reset: the same key can be activated again, and each activation issues a fresh token with an extended validity. Keep the key - it is the only thing needed to bring a stick back to PRO after a wiped `keys\` folder.

## Update check frequency and manual check

The settings hold the frequency: **weekly**, **monthly** or **never**. In PRO the value is selectable, in Free it is weekly. The About window has **Check for updates** for an immediate check.

When the check finds a newer version the update window shows the version and the package size; **Update** downloads the package and installs it, and the launcher restarts with the new version. Nothing is downloaded without a click. Without internet the check fails quietly: the launcher starts and works normally, and the next scheduled check simply runs later.

![The About window: version, licence status and the update check.](../assets/img/en/09-licence-and-updates.webp)
