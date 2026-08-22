import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';

import * as XLSX from 'xlsx';

import type { SQLiteDatabase } from 'expo-sqlite';

import {
  getMonthlyTransactions,
} from '../db/database';

const money = (value: number) =>
  value.toLocaleString('es-MX', {
    style: 'currency',
    currency: 'MXN',
  });

export async function exportExcel(
  db: SQLiteDatabase,
  year: number,
  month: number
) {
  const rows = await getMonthlyTransactions(
    db,
    year,
    month
  );

  const data = rows.map((row: any) => ({
    Fecha: row.date,
    Tipo:
      row.type === 'income'
        ? 'Ingreso'
        : 'Gasto',
    Categoría: row.category,
    Descripción: row.description,
    Importe: row.amount,
  }));

  const worksheet =
    XLSX.utils.json_to_sheet(data);

  worksheet['!cols'] = [
    { wch: 14 },
    { wch: 12 },
    { wch: 20 },
    { wch: 35 },
    { wch: 15 },
  ];

  const workbook = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(
    workbook,
    worksheet,
    'Movimientos'
  );

  const income = data
    .filter((x) => x.Tipo === 'Ingreso')
    .reduce((sum, x) => sum + x.Importe, 0);

  const expenses = data
    .filter((x) => x.Tipo === 'Gasto')
    .reduce((sum, x) => sum + x.Importe, 0);

  const summary = [
    ['REPORTE FINANCIERO'],
    [],
    ['Periodo', `${month}/${year}`],
    [],
    ['Ingresos', income],
    ['Gastos', expenses],
    ['Balance', income - expenses],
  ];

  const summarySheet =
    XLSX.utils.aoa_to_sheet(summary);

  summarySheet['!cols'] = [
    { wch: 25 },
    { wch: 20 },
  ];

  XLSX.utils.book_append_sheet(
    workbook,
    summarySheet,
    'Resumen'
  );

  const base64 = XLSX.write(workbook, {
    type: 'base64',
    bookType: 'xlsx',
  });

  const file = new File(
    Paths.cache,
    `reporte-financiero-${year}-${month}.xlsx`
  );

  file.write(base64, {
    encoding: 'base64',
  });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      dialogTitle:
        'Compartir reporte Excel',
    });
  }

  return file.uri;
}

export async function exportPdf(
  db: SQLiteDatabase,
  year: number,
  month: number
) {
  const rows = await getMonthlyTransactions(
    db,
    year,
    month
  );

  const income = rows
    .filter((x: any) => x.type === 'income')
    .reduce(
      (sum: number, x: any) =>
        sum + x.amount,
      0
    );

  const expenses = rows
    .filter((x: any) => x.type === 'expense')
    .reduce(
      (sum: number, x: any) =>
        sum + x.amount,
      0
    );

  const htmlRows = rows
    .map(
      (row: any) => `
        <tr>
          <td>${row.date}</td>
          <td>${
            row.type === 'income'
              ? 'Ingreso'
              : 'Gasto'
          }</td>
          <td>${row.category}</td>
          <td>${row.description || ''}</td>
          <td class="${
            row.type === 'income'
              ? 'income'
              : 'expense'
          }">
            ${money(row.amount)}
          </td>
        </tr>
      `
    )
    .join('');

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8" />

        <style>
          body {
            font-family: Arial, sans-serif;
            padding: 30px;
            color: #0f172a;
          }

          h1 {
            margin-bottom: 5px;
          }

          .subtitle {
            color: #64748b;
            margin-bottom: 25px;
          }

          .summary {
            display: flex;
            margin-bottom: 25px;
          }

          .card {
            padding: 15px;
            margin-right: 10px;
            background: #f1f5f9;
          }

          table {
            width: 100%;
            border-collapse: collapse;
          }

          th {
            background: #0f172a;
            color: white;
          }

          th, td {
            padding: 8px;
            border: 1px solid #e2e8f0;
            font-size: 11px;
          }

          .income {
            color: #16a34a;
          }

          .expense {
            color: #dc2626;
          }
        </style>
      </head>

      <body>
        <h1>Reporte financiero</h1>

        <div class="subtitle">
          Periodo: ${month}/${year}
        </div>

        <div class="summary">
          <div class="card">
            <strong>Ingresos</strong><br />
            ${money(income)}
          </div>

          <div class="card">
            <strong>Gastos</strong><br />
            ${money(expenses)}
          </div>

          <div class="card">
            <strong>Balance</strong><br />
            ${money(income - expenses)}
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Tipo</th>
              <th>Categoría</th>
              <th>Descripción</th>
              <th>Importe</th>
            </tr>
          </thead>

          <tbody>
            ${htmlRows}
          </tbody>
        </table>
      </body>
    </html>
  `;

  const result =
    await Print.printToFileAsync({
      html,
    });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(
      result.uri,
      {
        mimeType: 'application/pdf',
        dialogTitle:
          'Compartir reporte PDF',
      }
    );
  }

  return result.uri;
}