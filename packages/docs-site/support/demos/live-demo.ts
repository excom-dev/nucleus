// @ts-ignore
export const getDemoSource = (key: string): string | undefined => window.PACKAGE_METAS[key.split("/")[0]].demos[key.split("/")[1]];
/**
 * <live-demo> renders an editable HTML snippet with a live preview.
 *
 * Usage:
 *   <live-demo src="super-input/basic"></live-demo>
 *   <live-demo>
 *     <script type="text/html">
 *       <super-input auto-label><label>X</label><input /></super-input>
 *     </script>
 *   </live-demo>
 */
class LiveDemo extends HTMLElement {
  #preview!: HTMLDivElement;
  #source!: HTMLTextAreaElement;
  #initial = "";

  connectedCallback() {
    if (this.#source) return;

    const src = this.getAttribute("src");
    const inline = this.querySelector(
      'script[type="text/html"]',
    ) as HTMLScriptElement | null;
    this.#initial = (
      src ? (getDemoSource(src) ?? "") : (inline?.textContent ?? "")
    ).replace(/^\s+|\s+$/g, "");

    this.innerHTML = "";
    this.append(
      Object.assign(document.createElement("div"), {
        className: "ld-preview",
      }),
      Object.assign(document.createElement("details"), {
        className: "ld-details",
        innerHTML: `
          <summary>Source (editable)</summary>
          <textarea class="ld-source" spellcheck="false"></textarea>
          <div class="ld-toolbar">
            <button type="button" data-action="reset">Reset</button>
            <button type="button" data-action="copy">Copy</button>
          </div>
        `,
      }),
    );
    this.#preview = this.querySelector(".ld-preview")!;
    this.#source = this.querySelector(".ld-source")!;
    this.#source.value = this.#initial;
    this.#source.rows = Math.min(
      20,
      Math.max(3, this.#initial.split("\n").length + 1),
    );
    this.#render();

    this.#source.addEventListener("input", this.#render);
    this.addEventListener("click", (e) => {
      const btn = (e.target as HTMLElement).closest(
        "button[data-action]",
      ) as HTMLButtonElement | null;
      if (!btn) return;
      if (btn.dataset.action === "reset") {
        this.#source.value = this.#initial;
        this.#render();
      } else if (btn.dataset.action === "copy") {
        navigator.clipboard?.writeText(this.#source.value);
      }
    });
  }

  #render = () => {
    renderHtmlWithScripts(this.#preview, this.#source.value);
  };
}

/**
 * innerHTML won't execute <script> tags. We parse the snippet, replace any
 * <script> with freshly-created nodes so the browser executes them, and write
 * the result into `target`. Demos may include <script type="module"> etc.
 */
function renderHtmlWithScripts(target: HTMLElement, html: string) {
  target.textContent = "";
  const fragment = document
    .createRange()
    .createContextualFragment(html);
  for (const oldScript of Array.from(fragment.querySelectorAll("script"))) {
    const newScript = document.createElement("script");
    for (const { name, value } of Array.from(oldScript.attributes)) {
      newScript.setAttribute(name, value);
    }
    newScript.textContent = oldScript.textContent;
    oldScript.replaceWith(newScript);
  }
  target.append(fragment);
}

if (!customElements.get("live-demo")) {
  customElements.define("live-demo", LiveDemo);
}
