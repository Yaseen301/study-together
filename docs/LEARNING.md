# Learning outcomes

Open **Passport → Learning outcomes** or **Study → Learning outcomes**. Selecting **Study** at the top of the checklist returns to your timer settings. The game keeps time if your study session is already running.

1. Choose **Grade 12 LOs**, **Units & topics** or **Inventory**.
2. Select a subject. Expand an entry to see details. Tick or untick its box as you work.
3. To correct a topic, choose its pencil. Add missing topics with **Add LO** or **Add topic**. Choose **Remove** in the editor for a topic your school no longer requires.
4. Open a friend's passport to see their list. Only the owner can edit it. When friends are online, compare both overall bars and the selected subject. Each bar uses its own passport's list.

## Which topics count?

**The starting list is provisional.** It summarizes four older STEM PDFs. The printed or report dates include 2015 and 2019. Some file metadata dates to 2023. Each starter topic is marked **Historical** until you edit it and remove that label. Confirm the code, semester and topic against your 2026–27 school documents.

| Historical subject | Semester 1 | Semester 2 | Distinct outcomes |
| --- | ---: | ---: | ---: |
| Physics | 10 | 5 | 15 |
| Chemistry | 15 | 6 | 21 |
| Mathematics | 6 | 5 | 11 |
| Mechanics | 7 | 0 | 7 |
| Total | 38 | 16 | 54 |

The reference preserves printed codes such as PH 3.01 and MA3.06. CH.3.04 appears twice in the original and counts once. The app uses shorter topic descriptions and keeps the source PDFs out of the game.

- **Grade 12 LOs** counts required, coded outcomes. Overall progress is the number checked divided by the number listed, with every LO carrying equal weight. For example, one completed LO out of four counts as 25% even if it finishes a whole subject.
- **Units & topics** tracks uncoded Grade 12 requirements separately. Add Arabic, English and German units from your current books. Add required Statistics topics under Mathematics in the appropriate tab, depending on whether the school provides LO codes.
- **Inventory** starts empty. Include only the Grade 10 and 11 topics that your school explicitly requires. These checks have their own total.
- TOC and URT are separate exam types. None of the percentages estimates exam results. The checklist leaves focus time, streaks and other passport statistics unchanged.

## Updating a whole list

Choose **Export** to save the topics as a JSON file. The export omits names, identity tokens and checkmarks. Progress stays with your passport on the room server.

Choose **Import** to open the JSON file, choose a TSV file, paste cells from a spreadsheet, or preview a friend's list. For spreadsheet rows, put each field in a separate column in the following order.

| Column | Accepted value |
| --- | --- |
| Subject | Physics, Chemistry, Mathematics, Mechanics, Arabic, English or German |
| Grade | 12, 11 or 10 |
| Semester | 1 or 2 |
| Code | Official code, or a blank cell for uncoded topics |
| Title | Up to 120 characters |
| Details | Optional, up to 450 characters |
| Required | Enter yes for each required Inventory row. For JSON use the boolean true. |

Choose **Preview rows** and inspect the result before saving.

- **Merge required entries** adds missing rows without taking a friend's checks. Repeated codes in the same subject and grade count once. Conflicting duplicate titles, semesters or details require correction first.
- **Replace historical entries** is for a complete current list of one or more coded subjects. It removes the older reference entries only for those subjects. The preview shows the affected subjects and new count. Previously checked historical rows retain credit only for matching codes and titles. You can restore missing starter topics through **Import → Older references**.
- To add Inventory entries from a file or another passport, confirm that the selected topics are required for you.
- Keep the final list within 300 topics and 56,000 bytes. If an import is too large, shorten the descriptions or split the file into smaller batches.

Your room can see the text you enter. Keep private notes out of the descriptions. Return with the same passport in the same browser on the same site to continue.
