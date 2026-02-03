import { Nucleus } from "@excom-dev/nucleus";

// TODO swap this library for something lighter.
import {
  format as formatInput,
  parseDigit,
  parse as parseInput,
  templateFormatter,
  templateParser,
} from "input-format";

const formatValue = (
  value: string,
  selection: number,
  textFormat: string,
  parseFormat?: string | null
) => {
  const parser = templateParser(parseFormat ?? textFormat, parseDigit);
  const formatter = templateFormatter(textFormat);
  return formatInput(parseInput(value, -1, parser).value, selection, formatter)
    .text;
};

export const SuperInput = Nucleus({
  tag: "super-input",
  props: {
    // options
    reflectsValue: Boolean,
    // e.g. xx-xx-xxxx or xx/xx/xxxx
    textFormat: String,
    invalidMessage: String,
    // state
    hasValue: Boolean,
    currentValue: String,
    // TODO htmlinputelement breaks typing
    inputElement: HTMLInputElement,
  },
})
  .defineMethods({
    setCurrentValue: (_, { target }) => ({
      currentValue: target.value,
    }),
    handleBeforeInput: ({ textFormat }, e: InputEvent) => {
      const target = e.target as HTMLInputElement;
      const val = target.value + (e.data || "");
      if (textFormat && val && val.length > target.value.length) {
        e.preventDefault();
        return {
          inputElement: {
            value: formatValue(val, target.selectionEnd ?? 0, textFormat),
          },
        };
      }
    },
    handleInvalid: ({ invalidMessage }) =>
      invalidMessage && {
        inputElement: {
          setCustomValidity: [invalidMessage],
        },
      },
    handleValid: () => ({
      inputElement: {
        setCustomValidity: [""],
      },
    }),
  })
  .onConnected((el) => ({
    inputElement: el.querySelector("input"),
  }))
  .onEvent("keyup", (_, e) => {
    return {
      hasValue: !!(e.target as HTMLInputElement)?.value,
    };
  })
  // in the uncommon scenario where an input needs to be reformatted programatically
  .onPropChanged(
    "textFormat",
    ({ inputElement, textFormat }, previous) =>
      inputElement?.value && {
        inputElement: {
          value: formatValue(
            inputElement.value,
            -1,
            textFormat || "",
            previous?.textFormat
          ),
        },
      }
  )
  // formatting
  .onPropChanged("textFormat", ({ textFormat, handleBeforeInput }) => ({
    toggleListeners: [["beforeinput", handleBeforeInput, !!textFormat]],
  }))

  .onPropChanged(
    ["reflectsValue", "inputElement"],
    ({ reflectsValue, inputElement, setCurrentValue }) =>
      !!inputElement && {
        currentValue: reflectsValue ? inputElement.value : null,
        inputElement: {
          toggleListeners: [["input", setCurrentValue, !!reflectsValue]],
        },
      }
  )
  .onPropChanged(
    ["invalidMessage", "inputElement"],
    ({ invalidMessage, inputElement, handleInvalid, handleValid }) =>
      !!inputElement && {
        inputElement: {
          toggleListeners: [
            ["invalid", handleInvalid, !!invalidMessage],
            ["keydown", handleValid, !!invalidMessage],
          ],
        },
      }
  )
  .onEvent("super-input-increment", ({ inputElement }, e) => {
    e.stopPropagation();
    return (
      !!inputElement && {
        inputElement: {
          value: (
            Number(inputElement.value || 0) + Number(inputElement.step || 1)
          ).toString(),
        },
      }
    );
  })
  .onEvent("super-input-decrement", ({ inputElement }, e) => {
    e.stopPropagation();
    return (
      !!inputElement && {
        inputElement: {
          value: (
            Number(inputElement.value || 0) - Number(inputElement.step || 1)
          ).toString(),
        },
      }
    );
  });
