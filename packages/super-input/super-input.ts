import { Nucleus } from "@excom-dev/nucleus";
// TODO swap this library for something lighter.
import {
  format as formatInput,
  parse as parseInput,
  parseDigit,
  templateFormatter,
  templateParser,
} from "input-format";

const formatValue = (
  value: string,
  selection: number,
  textFormat: string,
  parseFormat?: string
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
    reflectValue: Boolean,
    // e.g. xx-xx-xxxx or xx/xx/xxxx
    textFormat: String,
    invalidMessage: String,
    autoLabel: Boolean,
    // state
    currentValue: String,
    _inputElement: HTMLInputElement,
  },
})
  .defineMethods({
    doFormat: ({ textFormat, _inputElement }, parseFormat?: string) => {
      if ((!!textFormat || parseFormat) && _inputElement?.value) {
        return {
          _inputElement: {
            value: formatValue(
              _inputElement!.value,
              _inputElement!.selectionEnd ?? 0,
              textFormat ?? "",
              parseFormat
            ),
          },
        };
      }
    },
    setCurrentValue: ({ reflectValue, _inputElement }) => ({
      currentValue: reflectValue ? _inputElement?.value || null : null,
    }),
    handleInput: ({ reflectValue }) => [
      {
        doFormat: [],
      },
      reflectValue && {
        setCurrentValue: [],
      },
    ],
    handleInvalid: ({ invalidMessage }) =>
      invalidMessage && {
        _inputElement: {
          setCustomValidity: [invalidMessage],
        },
      },
    handleValid: () => ({
      _inputElement: {
        setCustomValidity: [""],
      },
    }),
  })
  .onConnected((el) => ({
    _inputElement: el.querySelector("input"),
  }))
  // formatting
  .onPropChanged(
    ["_inputElement", "reflectValue", "textFormat"],
    ({ _inputElement, reflectValue, textFormat, handleInput }, previous) => [
      // in the uncommon scenario where an input needs to be reformatted programatically
      { doFormat: [previous?.textFormat ?? undefined] },
      { setCurrentValue: [] },
      _inputElement && {
        _inputElement: {
          // both tasks need to be called from within the same handler because the tasks need to be run in order
          toggleListeners: [
            ["input", handleInput, reflectValue || !!textFormat],
          ],
        },
      },
    ]
  )
  .onPropChanged(
    ["_inputElement", "invalidMessage"],
    ({ _inputElement, invalidMessage, handleInvalid, handleValid }) =>
      !!_inputElement && {
        _inputElement: {
          toggleListeners: [
            ["invalid", handleInvalid, !!invalidMessage],
            ["keydown", handleValid, !!invalidMessage],
          ],
        },
      }
  )
  .onPropChanged(["_inputElement", "autoLabel"], (ce) => {
    const { _inputElement, autoLabel } = ce;
    const labelElement = ce.querySelector("label");
    if (_inputElement && autoLabel && labelElement) {
      const labelValue =
        _inputElement.id ||
        labelElement.htmlFor ||
        "super-input-" + Math.random().toString(36).substring(2, 10);
      _inputElement.id = labelValue;
      labelElement.htmlFor = labelValue;
    }
  })
  .onEvent("super-input-stepup", ({ _inputElement }, e) => {
    e.stopPropagation();
    return (
      !!_inputElement && {
        _inputElement: {
          value: (
            Number(_inputElement.value || 0) + Number(_inputElement.step || 1)
          ).toString(),
        },
      }
    );
  })
  .onEvent("super-input-stepdown", ({ _inputElement }, e) => {
    e.stopPropagation();
    return (
      !!_inputElement && {
        _inputElement: {
          value: (
            Number(_inputElement.value || 0) - Number(_inputElement.step || 1)
          ).toString(),
        },
      }
    );
  });
