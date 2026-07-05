/* eslint-disable @next/next/no-img-element */
"use client";

import { useRef } from "react";
import ReactToPdf from "react-to-pdf";

/**
 * PrintReport – a reusable component that captures its children as a PDF.
 * It uses the `react-to-pdf` library which works in the browser without any
 * server‑side rendering constraints. The component renders a button that, when
 * clicked, generates a PDF named after the provided `title` prop (or a default
 * `report.pdf`).
 *
 * Usage:
 *   <PrintReport title="Monthly Cash Flow">
 *     <div>…report markup…</div>
 *   </PrintReport>
 */
export default function PrintReport({ title = "report", children }) {
  const ref = useRef();

  return (
    <div className="relative my-6">
      {/* Button that triggers PDF generation */}
      <ReactToPdf
        targetRef={ref}
        filename={`${title.replace(/\s+/g, "_")}.pdf`}
        options={{
          orientation: "portrait",
          unit: "pt",
          format: "a4",
        }}
        x={0}
        y={0}
        scale={1}
      >
        {({ toPdf }) => (
          <button
            onClick={toPdf}
            className="mb-4 px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-500 transition"
          >
            تنزيل التقرير PDF
          </button>
        )}
      </ReactToPdf>

      {/* The content to be rendered as PDF – keep it printable */}
      <div
        ref={ref}
        className="p-6 bg-white rounded shadow-md max-w-full overflow-x-auto"
      >
        {children}
      </div>
    </div>
  );
}
