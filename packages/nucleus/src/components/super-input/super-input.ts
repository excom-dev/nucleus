import { Nucleus, NEvent, ReturnState } from "../../nucleus";

// TODO swap this library to something lighter.
import {
  templateParser,
  templateFormatter,
  parseDigit,
  format as formatInput,
  parse as parseInput,
} from "input-format";

const formatValue = (
  value: string,
  selection: number,
  format: string,
  parseFormat?: string
) => {
  const parser = templateParser(parseFormat ?? format, parseDigit);
  const formatter = templateFormatter(format);
  return formatInput(parseInput(value, -1, parser).value, selection, formatter)
    .text;
};

const INPUT_PROPS = {
  type: "string",
  placeholder: "string",
  value: "string",
  name: "string",
  disabled: "boolean",
  required: "boolean",
  autofocus: "boolean",
  autocomplete: "string",
  min: "number",
  max: "number",
  step: "number",
  pattern: "string",
  size: "number",
  spellcheck: "boolean",
  autocapitalize: "string",
  multiple: "boolean",
  accept: "string",
  files: "string",
  form: "string",
  height: "number",
  width: "number",
  alt: "string",
  src: "string",
  align: "string",
} as const;

export const SuperInput = Nucleus({
  tag: "super-input",
  props: {
    hasValue: "boolean",
    // e.g. xx-xx-xxxx or xx/xx/xxxx
    format: "string",
    invalidMessage: "string",
    ...INPUT_PROPS,
  },
  mirror: {
    tag: "input",
    props: Object.keys(INPUT_PROPS),
  },
})
  .onEvent("keyup", (e) => ({
    hasValue: !!(e.target as HTMLInputElement)?.value,
  }))
  // in the uncommon scenario where an input needs to be reformatted programatically
  .onPropChanged(
    "format",
    ({ mirror, format }, { oldValue }) =>
      mirror?.value && {
        mirror: {
          value: formatValue(mirror.value, -1, format || "", oldValue),
        },
      }
  )
  // formatting
  .onPropChanged("format", ({ format }) => ({
    toggleListeners: [["beforeinput", handleBeforeInput, !!format]],
  }))

  // validation
  // TODO event listeners extremely verbose. Better way?
  .onPropChanged("invalidMessage", ({ invalidMessage }) => ({
    mirror: {
      toggleListeners: [
        ["invalid", handleInvalid, !!invalidMessage],
        ["keydown", handleValid, !!invalidMessage],
      ],
    },
  }));

type CE = ReturnType<typeof SuperInput.create>;

function handleBeforeInput(
  e: NEvent<CE, HTMLInputElement, InputEvent>
): ReturnState<CE> {
  const { currentTarget, target } = e;
  const val = target.value + (e.data || "");
  if (currentTarget.format && val && val.length > target.value.length) {
    e.preventDefault();
    console.log(e)
    return {
      mirror: {
        value: formatValue(val, e.selectionEnd, currentTarget.format),
      },
    };
  }
}

function handleInvalid({
  target,
}: NEvent<any, HTMLInputElement, InputEvent>): ReturnState<CE> {
  const ce = target.closest("super-input") as CE;
  return ce.invalidMessage && {
    mirror: {
      setCustomValidity: [ce.invalidMessage],
    },
  };
}
function handleValid(): ReturnState<CE> {
  return {
    mirror: {
      setCustomValidity: [""],
    },
  };
}
