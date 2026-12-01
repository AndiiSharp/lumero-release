# Checklist Feature Test

This file demonstrates how the checklist feature works in the Notiz-Journal app.

## Example Note Content

When a note contains content like this:
```
Meeting Notes
- [x] Discuss project timeline
- [ ] Prepare presentation slides
- [ ] Send follow-up emails
- [x] Schedule team meeting
```

The app will display these as clickable checkboxes in the note detail view.

## Feature Description

1. **Detection**: The app automatically detects checklist items in note content
2. **Display**: Checklist items are shown below the main note content
3. **Interaction**: Users can tap on checkboxes to toggle their state
4. **Persistence**: Changes are saved back to the note's content

## Implementation Details

The parsing logic looks for lines that start with:
- "- [ ]" (unchecked item)
- "- [x]" (checked item)

When an item is toggled, the content is updated to reflect the new state.