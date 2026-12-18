# Changelog

## 1.1.2 (2026-12-18)

### Fixed

- A sidebar filter label of about 30 characters no longer squeezes the date fields.
  The floated "Set range" link sat outside the label's box, so when the label text
  fit a line but left no room for the link, the link dropped onto the fields' line
  and both fields shrank (115px to 80px in one app, so the placeholder read
  `YYYY-M`). The label now contains the float and the link sits on its own line
  above the fields.

## 1.1.1 (2026-12-16)

### Fixed

- active_admin_theme 4 date inputs (`data-aat-date`): a date field gets `YYYY-MM-DD`
  and a datetime field `YYYY-MM-DD HH:MM` on both ends, with `:SS` when its `step`
  allows seconds, whatever `show_time` says. The plugin no longer picks the theme's
  hidden picker input as the end of a range: a form pair filled the start field
  with the end of the range and left the "to" field empty, and a
  `*_lteq_datetime_picker` end lost the start of the next day.

## 1.1.0 (2026-12-01)

### Added

- `active_admin_date_range_preset/page_objects`: `choose_preset` and `range` for the
  date range filter of active_admin_page_objects 2.x.

### Fixed

- With `date_to_human_readable`, an end input named `*_lteq_datetime_picker`
  (active_admin_datetimepicker's strict `<` predicate) now gets the start of the next
  day. It used to get 23:59, which dropped the last minute of the range.

## 1.0.0 (2026-11-27)

### Breaking

- The plugin is plain JavaScript; jQuery is no longer used. `$.fn.date_range_ext_preset`
  is removed. Use `ActiveAdminDateRangePreset.init(selector, options)` and
  `ActiveAdminDateRangePreset.defaults`. Options keep their names, so
  `$('.my_pairs').date_range_ext_preset({ show_time: true })` becomes:

  ```javascript
  document.addEventListener('DOMContentLoaded', function () {
    ActiveAdminDateRangePreset.init('.my_pairs', { show_time: true });
  });
  ```

  and `$.fn.date_range_ext_preset.defaults.show_time = true` becomes
  `ActiveAdminDateRangePreset.defaults.show_time = true`.
- `gteq_input` and `lteq_input` take CSS selectors or elements, not jQuery selectors.
- The stylesheet is plain CSS: `active_admin_date_range_preset.scss` is now
  `active_admin_date_range_preset.css`, in the gem and the npm package. A bare
  `@import "active_admin_date_range_preset";` still works.
- Filling an input fires bubbling `input` and `change` events.
- `add_range` titles are plain text; HTML in a title is shown as written.

### Added

- Active Admin 4 support: the module is pinned into `ActiveAdmin.importmap`.
- `date` inputs get `YYYY-MM-DD` and `datetime-local` inputs get `YYYY-MM-DDTHH:MM`,
  plus seconds when the input's `step` allows them.
- Dark mode for the menu under the `.dark` class.
- `data-date-range-preset-toggle`, `data-date-range-preset-menu` and
  `data-date-range-preset="<key>"` hooks.
- A `.datetime_preset_pair` wrapper that holds both inputs, such as a range filter,
  fills its own first and last input.
- Opening the menu focuses the first preset. Arrow keys move between presets,
  Enter or Space picks one and Escape closes the menu.
