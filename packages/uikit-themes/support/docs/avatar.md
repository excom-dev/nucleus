# avatar

Circular image / initials chip. Drives its size from a single
`--u-avatar-size` custom property — `.sm` `.md` `.lg` `.xl` are presets
of that.

<live-demo src="uikit-themes/avatar"></live-demo>

## Notes

- Wraps `<img>` automatically — drop one inside `.avatar` and it'll be
  cropped to a circle.
- `.rounded` swaps the circle for a `--u-radius-md` square.
