Valence CSS is a fork of the phenomenal Pico CSS framework, re-composed to:
- Be compatible with custom elements via aria and class aliases. (see src/aliases.css)
- Allow drop-in themes. Ships with three separate themes: flat, paper, and basic (Pico-flavor)
    - Renamed "theme" (e.g. light/dark) to "scheme" to support drop-in themes
- Provide opt-outs for semantic styling
- Add higher-level "molecule" styles (following Atomic Design)
- Other additions:
    - [popover]