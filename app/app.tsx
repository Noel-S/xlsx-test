'use client';
import Fuse from "fuse.js";
import { ChangeEvent, KeyboardEvent, useCallback, useMemo, useRef, useState } from "react";
import { TableVirtuoso } from "react-virtuoso";
import { read, utils } from "xlsx";

const COLUMN_LABELS = ["", "Nombre", "Categoría", "Precio", "Unidad de Venta", "Descripcion", "Costo", "Codigo de Barras", "Stock Actual", "Stock Mínimo", "IVA", "IEPS", "Clave del SAT"];
const COLUMN_WIDTHS = [60, 200, 150, 120, 120, 200, 120, 80, 80, 70, 70, 50, 50];

const App = () => {
  const [search, setSearch] = useState("");
  //
  const [data, setData] = useState<string[][]>([]);
  const [colWidths, setColWidths] = useState(COLUMN_WIDTHS);
  const colWidthsRef = useRef(colWidths);
  colWidthsRef.current = colWidths;
  const isEditingRef = useRef(false);

  const onFileChange = useCallback(async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buffer = await file.arrayBuffer();
    const workbook = read(buffer, { type: "buffer" });
    const sheet = workbook.Sheets["Productos"];
    if (!sheet) {
      console.log('Sheet "Productos" not found');
      return;
    }
    const rows = utils.sheet_to_json<string[]>(sheet, { header: 1, blankrows: false }).slice(1);
    const data: string[][] = [];
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const newRow: string[] = [`${i + 1}`];
      for (const cell of row) {
        newRow.push(cell);
      }
      data.push(newRow);
    }
    setData(data);
  }, []);

  const startResize = useCallback((colIndex: number, e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = colWidthsRef.current[colIndex];

    const onMouseMove = (e: MouseEvent) => {
      const delta = e.clientX - startX;
      setColWidths((prev) => {
        const next = [...prev];
        next[colIndex] = Math.max(30, startWidth + delta);
        return next;
      });
    };

    const onMouseUp = () => {
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    };

    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  }, []);

  const onSearchChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
  }, []);

  const fuseData = useMemo(() => data.map((row) => ({ row, text: row.slice(1).join(" ") })), [data]);
  const fuse = useMemo(() => new Fuse(fuseData, { keys: ["text"], threshold: 0.3, ignoreLocation: true, ignoreDiacritics: true }), [fuseData]);

  const filteredDataRef = useRef<string[][]>([]);
  filteredDataRef.current = search.trim() ? fuse.search(search).map((r) => r.item.row) : data;

  const onCellChangeFiltered = useCallback((rowIndex: number, colIndex: number, value: string) => {
    const realRowIndex = Number.parseInt(filteredDataRef.current[rowIndex][0], 10) - 1;
    setData((prev) => {
      const next = prev.map((r) => [...r]);
      next[realRowIndex][colIndex] = value;
      return next;
    });
    isEditingRef.current = false;
  }, []);

  const onEscPressed = useCallback((e: KeyboardEvent<HTMLInputElement>) => {
    const keys: Record<string, number> = { Escape: 27, Tab: 9, Enter: 13 };
    if (keys[e.key] && isEditingRef.current) {
      e.preventDefault();
      if (e.target instanceof HTMLInputElement) {
        e.target.blur();
      }
      isEditingRef.current = false;
    }
  }, []);

  return (
    <div className="flex flex-col gap-4 w-full">
      <input type="file" id="file" onChange={onFileChange} className="w-full px-2 py-1 text-sm bg-transparent focus:outline-none focus:bg-blue-50 dark:focus:bg-blue-950" />
      <input type="text" id="search" onChange={onSearchChange} className="w-full px-2 py-1 text-sm bg-transparent border border-zinc-200 dark:border-zinc-700 focus:outline-none focus:bg-blue-50 dark:focus:bg-blue-950" />
      {data.length > 0 && (
        <TableVirtuoso
          style={{ height: 600 }}
          data={filteredDataRef.current}
          components={{
            Table: (props) => (
              <table
                {...props}
                style={{ ...props.style, tableLayout: "fixed", borderCollapse: "collapse" }}
              />
            ),
          }}
          fixedHeaderContent={() => (
            <tr>
              {COLUMN_LABELS.map((label, colIndex) => (
                <th
                  key={label}
                  style={{ width: colWidths[colIndex], minWidth: colWidths[colIndex], position: "relative" }}
                  className="px-2 py-1 bg-zinc-200 dark:bg-zinc-700 text-left text-sm font-semibold whitespace-nowrap border border-zinc-300 dark:border-zinc-600"
                >
                  {label}
                  <div
                    style={{
                      position: "absolute",
                      right: 0,
                      top: 0,
                      width: 4,
                      height: "100%",
                      cursor: "col-resize",
                    }}
                    className="hover:bg-blue-400 active:bg-blue-600"
                    onMouseDown={(e) => startResize(colIndex, e)}
                  />
                </th>
              ))}
            </tr>
          )}
          itemContent={(rowIndex, row) => (
            <>
              {COLUMN_LABELS.map((_, colIndex) => (
                <td
                  key={colIndex}
                  style={{ width: colWidths[colIndex], minWidth: colWidths[colIndex] }}
                  className="border border-zinc-200 dark:border-zinc-700 p-0"
                >
                  <input
                    className={`w-full px-2 py-1 text-sm bg-transparent focus:outline-none ${colIndex === 0 ? "text-zinc-400 dark:text-zinc-500 cursor-default select-none" : "focus:bg-blue-50 dark:focus:bg-blue-950"}`}
                    defaultValue={row[colIndex] ?? ""}
                    // value={row[colIndex] ?? ""}
                    // onChange={(e) => onCellChangeFiltered(rowIndex, colIndex, e.target.value)}
                    onFocus={colIndex !== 0 ? () => isEditingRef.current = true : undefined}
                    onBlur={colIndex !== 0 ? (e) => onCellChangeFiltered(rowIndex, colIndex, e.target.value) : undefined}
                    onKeyDown={onEscPressed}
                    readOnly={colIndex === 0}
                    tabIndex={colIndex === 0 ? -1 : undefined}
                  />
                </td>
              ))}
            </>
          )}
        />
      )}
    </div>
  );
};

export default App;
