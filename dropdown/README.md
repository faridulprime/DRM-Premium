# Dropdown component

Design **02 Apple Frosted** from Dropdown Designs 20 (picked 2026-12-17).
This folder owns every dropdown on the site. Do not style dropdowns from
another folder and do not override these rules — update the root code here.

Exact design values live at the top of `dropdown.css` (frosted field/menu,
blur 18px saturate 1.4, radius 14/16px, accent #0a84ff, row 44px,
field 48px, filled blue check circle 21px).

Native `<select>` is not used anywhere user-facing: its opened list cannot
be styled. The one remaining `<select>` is `#sbPage` inside the hidden,
unreachable Website Builder section on the homepage.

## Use

```html
<link rel="stylesheet" href="/dropdown/dropdown.css?v=dropdown-03">
<div id="myDropdown"></div>
<script src="/dropdown/dropdown.js?v=dropdown-03"></script>
<script>
  const dd = DRMDropdown.create(document.getElementById("myDropdown"), {
    label: "Quality",                 // aria-label
    name: "gender",                   // optional: hidden input for forms
    options: [{ value: "WEB-DL", label: "WEB-DL" }],
    value: "WEB-DL",
    onChange: (value) => { /* user picked */ }
  });
  dd.value;            // current value
  dd.value = "BluRay"; // set silently, no change event (like native select)
  dd.setOptions(options, value); // rebuild options (e.g. homepage categories)
  // The root element also fires a bubbling "change" event on user pick.
</script>
```

Free-text combobox (typing must keep working, e.g. Upload Category —
never convert it to a closed dropdown):

```js
const combo = DRMDropdown.combobox(inputEl, { label: "Category" });
combo.setSuggestions(["Movie", "Anime"]);
```

Picking a suggestion sets `input.value` and fires `input` + `change`.

## Behaviour

- Keyboard: ArrowUp/ArrowDown open and move, Enter/Space pick,
  Home/End jump, Escape closes and refocuses the field, Tab closes.
- ARIA: `aria-haspopup="listbox"`, `aria-expanded`, `role="listbox"`,
  `role="option"`, `aria-selected`; combobox input gets `role="combobox"`.
- Outside click closes; only one dropdown open at a time.
- Menu flips above the field near the bottom of the viewport, caps its
  height, scrolls inside, and fits 360px mobile width.
- Menu width sizes to the longest option (`width:max-content`, never
  narrower than the field, capped `min(320px, 100vw - 32px)`) and is
  shifted horizontally to stay inside the viewport — a narrow field
  (Upload Quality) must never truncate an option like "4K WEB-DL".
  In the gallery the field spans the whole card, so menu = field width
  there; on the site the menu is wider than a narrow field on purpose.
- Selected check: white stroke (`#fff`) inside the filled blue circle,
  defined in this folder's CSS/JS — do not rely on inherited colour.
  Internal classes are namespaced (`drm-dd-check`, `drm-dd-lbl`) and must
  stay that way: a bare `.check` collided with Upload's check-chip class
  (`.checks .check`), whose padding squeezed the check SVG to zero width
  inside the blue circle. Upload's chip rules are scoped to `.checks`.

## Where it is used

- Upload Quality (`#fQuality`, `upload/Desktop-Upload/`) — automation and
  restore set `qualityDropdown.value`; user pick sets `manualQuality`.
- Upload Category (`#fCategory`) — combobox; new categories can be typed.
- Homepage Category filter (`#categoryFilter`, `homepage/`) — options are
  rebuilt from real categories; slug values and `?category=` deep-link kept.
- Profile Gender (`#gender`, `profile/`) — hidden input `name="gender"`
  keeps the form value; load/save use `genderDropdown.value`.
