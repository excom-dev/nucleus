// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from "vitest";
import { waitForEvent } from "../../common/test/test-utils";
import "./define";
import { createElement } from "../../common";

describe("data-table", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });
  it("sorts table", async () => {
    const dataTable = document.createElement("data-table");
    // Can't just set innerHTML on the body, because happy-dom is appending everything...
    dataTable.innerHTML = `
        <data-thead>
            <data-tr>
                <data-th sort-by="desc" column-type="string">Name</data-th>
                <data-th column-type="number">Age</data-th>
                <data-th column-type="date">Birthday</data-th>
            </data-tr>
        </data-thead>
        <data-tbody>
            <data-tr>
                <data-td>John Doe</data-td>
                <data-td>49</data-td>
                <data-td>1974-10-01</data-td>
            </data-tr>
            <data-tr>
                <data-td>Jane Doe</data-td>
                <data-td>45</data-td>
                <data-td>1978-10-01</data-td>
            </data-tr>
        </data-tbody>`;
    document.body.appendChild(dataTable);
    const table = document.querySelector("data-table")!;
    const ths = table.querySelectorAll("data-th");
    const dataTbody = table.querySelector("data-tbody")!;
    const dataTrs = dataTbody.querySelectorAll("data-tr");
    const johnTr = dataTrs[0];
    const janeTr = dataTrs[1];
    expect(ths[0].sortBy).toBe("desc");
    await waitForEvent(table, "data-table-render");
    expect(dataTbody.firstElementChild).toBe(johnTr);
    expect(dataTbody.lastElementChild).toBe(janeTr);
    // Sort by name asc, by clicking the header
  //   ths[0].dispatchEvent(
  //     new CustomEvent("click", {
  //       bubbles: true,
  //     })
  //   );
  //   expect(ths[0].sortBy).toBe("asc");
  //   await waitForEvent(table, "data-table-render");
  //   expect(dataTbody.firstElementChild).toBe(janeTr);
  //   expect(dataTbody.lastElementChild).toBe(johnTr);

  //   // sort by age asc
  //   ths[1].dispatchEvent(
  //     new CustomEvent("click", {
  //       bubbles: true,
  //     })
  //   );
  //   expect(ths[1].sortBy).toBe("asc");
  //   await waitForEvent(table, "data-table-render");
  //   expect(dataTbody.firstElementChild).toBe(janeTr);
  //   expect(dataTbody.lastElementChild).toBe(johnTr);

  //   // sort by age desc
  //   ths[1].dispatchEvent(
  //     new CustomEvent("click", {
  //       bubbles: true,
  //     })
  //   );
  //   expect(ths[1].sortBy).toBe("desc");
  //   await waitForEvent(table, "data-table-render");
  //   expect(dataTbody.firstElementChild).toBe(johnTr);
  //   expect(dataTbody.lastElementChild).toBe(janeTr);

  //   // sort by birthday asc
  //   ths[2].dispatchEvent(
  //     new CustomEvent("click", {
  //       bubbles: true,
  //     })
  //   );
  //   expect(ths[2].sortBy).toBe("asc");
  //   await waitForEvent(table, "data-table-render");
  //   expect(dataTbody.firstElementChild).toBe(janeTr);
  //   expect(dataTbody.lastElementChild).toBe(johnTr);
  //   // sort by birthday desc
  //   ths[2].dispatchEvent(
  //     new CustomEvent("click", {
  //       bubbles: true,
  //     })
  //   );
  //   expect(ths[2].sortBy).toBe("desc");
  //   await waitForEvent(table, "data-table-render");
  //   expect(dataTbody.firstElementChild).toBe(johnTr);
  //   expect(dataTbody.lastElementChild).toBe(janeTr);
  // });

  // it("filters table", async () => {
  //   // Can't just set innerHTML on the body, because happy-dom is appending everything...
  //   const dataTable = createElement("data-table", {
  //     innerHTML: `
  //       <data-thead>
  //           <data-tr>
  //               <data-th column-type="string">Name</data-th>
  //               <data-th column-type="number">Age</data-th>
  //               <data-th column-type="date">Birthday</data-th>
  //           </data-tr>
  //       </data-thead>
  //       <data-tbody>
  //           <data-tr>
  //               <data-td>John Doe</data-td>
  //               <data-td>49</data-td>
  //               <data-td>1974-10-01</data-td>
  //           </data-tr>
  //           <data-tr>
  //               <data-td>Jane Doe</data-td>
  //               <data-td>45</data-td>
  //               <data-td>1978-10-01</data-td>
  //           </data-tr>
  //       </data-tbody>
  //       `,
  //   });
  //   document.body.appendChild(dataTable);
  //   const dataTbody = dataTable.querySelector("data-tbody")!;
  //   const dataTrs = dataTbody.querySelectorAll("data-tr");
  //   const johnTr = dataTrs[0];
  //   const janeTr = dataTrs[1];

  //   expect(johnTr.classList.contains("hidden")).toBe(false);
  //   expect(janeTr.classList.contains("hidden")).toBe(false);

  //   dataTable.filterValue = "jane";
  //   expect(johnTr.classList.contains("hidden")).toBe(true);
  //   expect(janeTr.classList.contains("hidden")).toBe(false);

  //   dataTable.filterCasing = true;

  //   expect(johnTr.classList.contains("hidden")).toBe(true);
  //   expect(janeTr.classList.contains("hidden")).toBe(true);

  //   dataTable.filterValue = "John";

  //   expect(johnTr.classList.contains("hidden")).toBe(false);
  //   expect(janeTr.classList.contains("hidden")).toBe(true);

  //   dataTable.filterValue = "john";

  //   expect(johnTr.classList.contains("hidden")).toBe(true);
  //   expect(janeTr.classList.contains("hidden")).toBe(true);

  //   dataTable.filterCasing = false;

  //   expect(johnTr.classList.contains("hidden")).toBe(false);
  //   expect(janeTr.classList.contains("hidden")).toBe(true);

  //   dataTable.filterValue = null;

  //   expect(johnTr.classList.contains("hidden")).toBe(false);
  //   expect(janeTr.classList.contains("hidden")).toBe(false);
  });
});
