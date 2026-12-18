import { useState } from 'react'
import { BarChart3, Table2 } from 'lucide-react'
import { Card, CardHeader } from '../ui'

/**
 * Card wrapper for a chart with a "Table" toggle, so the numbers are always
 * available as text (better for accessibility and quick reading).
 * tableRows: [[label, formattedValue], ...]
 */
export default function ChartCard({ title, description, children, tableRows, tableHeaders = ['Label', 'Value'], className }) {
  const [showTable, setShowTable] = useState(false)
  return (
    <Card className={className}>
      <CardHeader
        title={title}
        description={description}
        action={
          tableRows && (
            <button
              onClick={() => setShowTable((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
              aria-pressed={showTable}
            >
              {showTable ? <BarChart3 className="h-4 w-4" aria-hidden="true" /> : <Table2 className="h-4 w-4" aria-hidden="true" />}
              {showTable ? 'Chart' : 'Table'}
            </button>
          )
        }
      />
      <div className="p-5">
        {showTable ? (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                {tableHeaders.map((h) => (
                  <th key={h} className="py-2 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tableRows.map((row) => (
                <tr key={row[0]} className="border-b border-slate-100 last:border-0">
                  {row.map((cell, i) => (
                    <td key={i} className={`py-2 ${i > 0 ? 'tabular-nums' : ''}`}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          children
        )}
      </div>
    </Card>
  )
}
