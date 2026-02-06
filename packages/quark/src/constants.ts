// currently, quark will not watch classes or ids
export const ATTRIBUTE_BLACKLIST_REGEXES = [
  /^q-/,
  /^n-/,
  /^on-/,
  /^off-/,
  /^style$/,
  /^class$/,
  /^id$/,
  /^content$/,
];
