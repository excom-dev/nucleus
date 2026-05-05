# dialog

Native `<dialog>` styled with a centered card, dimmed/blurred backdrop,
and slot conventions for header/body/footer.

<live-demo src="uikit-themes/dialog"></live-demo>

## Slots

- `.dialog-header` — title row with bottom divider
- `.dialog-title` — heading mixin (don't use `<h3>` if you don't want
  the spacing)
- `.dialog-body` — body copy
- `.dialog-footer` — right-aligned action row

Open via `dialogEl.showModal()` and close via `dialogEl.close()` or by
the button's native `formmethod="dialog"` behavior.
