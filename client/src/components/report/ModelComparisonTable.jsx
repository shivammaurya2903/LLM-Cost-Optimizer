import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card.jsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table.jsx';
import { formatUsd } from '../../lib/format.js';

/**
 * Per-line costs and the informational full-switch alternative.
 * @param {{ lines?: Array<Record<string, any>> }} props
 */
export default function ModelComparisonTable({ lines }) {
  const rows = Array.isArray(lines) ? lines : [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Model comparison</CardTitle>
        <CardDescription>
          Per-workload costs; the alternative column is a full-switch reference and is not added
          to the optimized total.
        </CardDescription>
      </CardHeader>

      <CardContent className="p-0">
        {rows.length === 0 ? (
          <p className="px-6 pb-6 text-sm leading-6 text-muted-foreground">
            No workload lines were recorded in this snapshot.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table className="min-w-[720px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Workload</TableHead>
                  <TableHead className="text-right">Current $/mo</TableHead>
                  <TableHead className="text-right">Optimized $/mo</TableHead>
                  <TableHead>Alternative model</TableHead>
                  <TableHead className="text-right">Alternative $/mo</TableHead>
                  <TableHead className="pr-5 text-right">Savings</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((line) => {
                  const key = `${line.index}-${line.provider}-${line.modelId}`;
                  const alternative = line.alternativeModel;
                  const savings = Number.isFinite(line.monthlySavings)
                    ? line.monthlySavings
                    : 0;

                  return (
                    <TableRow key={key}>
                      <TableCell className="pl-5">
                        <p className="font-semibold text-foreground">{line.displayName || '—'}</p>
                        <p className="mt-0.5 font-mono text-xs text-subtle-foreground">
                          {line.provider} · {line.modelId}
                        </p>
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {formatUsd(line.baselineMonthlyCost)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-foreground">
                        {formatUsd(line.optimizedMonthlyCost)}
                      </TableCell>
                      <TableCell>
                        {alternative ? (
                          <>
                            <p className="text-sm text-foreground">{alternative.displayName}</p>
                            <p className="mt-0.5 font-mono text-xs text-subtle-foreground">
                              {alternative.modelId}
                            </p>
                          </>
                        ) : (
                          <span className="text-subtle-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {alternative ? formatUsd(alternative.monthlyCost) : '—'}
                      </TableCell>
                      <TableCell
                        className={`pr-5 text-right tabular-nums ${
                          savings > 0 ? 'text-success' : 'text-muted-foreground'
                        }`}
                      >
                        {formatUsd(savings)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
