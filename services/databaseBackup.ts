import * as SQLite from 'expo-sqlite';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';

import type { SQLiteDatabase } from 'expo-sqlite';

const DATABASE_NAME = 'finanzas.db';

const EXPECTED_TABLES = [
  'categories',
  'transactions',
  'debts',
  'debt_payments',
  'debt_installments',
] as const;

type TableName = (typeof EXPECTED_TABLES)[number];

type TableColumn = {
  name: string;
  type: string;
  notnull: number;
  pk: number;
};

const EXPECTED_COLUMNS: Record<
  TableName,
  string[]
> = {
  categories: [
    'id',
    'name',
    'type',
    'color',
  ],

  transactions: [
    'id',
    'type',
    'amount',
    'category',
    'description',
    'date',
    'created_at',
  ],

  debts: [
    'id',
    'name',
    'creditor',
    'initial_amount',
    'current_balance',
    'interest_rate',
    'due_date',
    'created_at',
  ],

  debt_payments: [
    'id',
    'debt_id',
    'amount',
    'date',
    'note',
  ],

  debt_installments: [
    'id',
    'debt_id',
    'installment_number',
    'due_date',
    'amount_due',
    'principal_amount',
    'interest_amount',
    'amount_paid',
    'status',
    'paid_at',
  ],
};

// Exporta la base de datos SQLite completa.
export async function exportDatabase(
  db: SQLiteDatabase
) {
  try {
    // Serializamos la base de datos completa
    const bytes =
      await db.serializeAsync('main');

    const date = new Date();

    const year =
      date.getFullYear();

    const month =
      String(
        date.getMonth() + 1
      ).padStart(2, '0');

    const day =
      String(
        date.getDate()
      ).padStart(2, '0');

    const hour =
      String(
        date.getHours()
      ).padStart(2, '0');

    const minute =
      String(
        date.getMinutes()
      ).padStart(2, '0');

    const second =
      String(
        date.getSeconds()
      ).padStart(2, '0');

    const fileName =
      `gallo-finance-backup-${year}-${month}-${day}-${hour}${minute}${second}.db`;

    const file =
      new File(
        Paths.cache,
        fileName
      );

    // Escribimos los bytes directamente al archivo.
    file.write(bytes);

    // Abrimos el menú de compartir del dispositivo
    if (
      await Sharing.isAvailableAsync()
    ) {
      await Sharing.shareAsync(
        file.uri,
        {
          mimeType:
            'application/x-sqlite3',

          dialogTitle:
            'Guardar respaldo de Gallo Finance',
        }
      );
    }

    return file.uri;
  } catch (error) {
    console.error(
      'Error exportando base de datos:',
      error
    );

    throw new Error(
      'No se pudo crear el respaldo de la base de datos.'
    );
  }
}

// Obtiene las tablas de una base de datos SQLite
async function getTables(
  db: SQLiteDatabase
) {
  return db.getAllAsync<{
    name: string;
  }>(
    `
      SELECT name
      FROM sqlite_master
      WHERE type = 'table'
      AND name NOT LIKE 'sqlite_%'
      ORDER BY name
    `
  );
}

// Obtiene las columnas de una tabla
async function getTableColumns(
  db: SQLiteDatabase,
  tableName: string
) {
  // tableName solamente puede venir de EXPECTED_TABLES, por lo que es seguro utilizarlo como identificador.
  return db.getAllAsync<TableColumn>(
    `PRAGMA table_info(${tableName})`
  );
}

// Comprueba que la BD importada tenga las tablas que espera Gallo Finance.
async function validateDatabaseStructure(
  db: SQLiteDatabase
) {
  const tables =
    await getTables(db);

  const tableNames =
    tables.map(
      (table) => table.name
    );

  for (
    const expectedTable
    of EXPECTED_TABLES
  ) {
    if (
      !tableNames.includes(
        expectedTable
      )
    ) {
      throw new Error(
        `La base de datos no es compatible con Gallo Finance. Falta la tabla "${expectedTable}".`
      );
    }

    const columns =
      await getTableColumns(
        db,
        expectedTable
      );

    const columnNames =
      columns.map(
        (column) => column.name
      );

    const expectedColumns =
      EXPECTED_COLUMNS[
        expectedTable
      ];

    for (
      const expectedColumn
      of expectedColumns
    ) {
      if (
        !columnNames.includes(
          expectedColumn
        )
      ) {
        throw new Error(
          `La base de datos no es compatible con Gallo Finance. Falta la columna "${expectedColumn}" en la tabla "${expectedTable}".`
        );
      }
    }
  }

  return true;
}

// Obtiene todas las filas de una tabla
async function getRows(
  db: SQLiteDatabase,
  tableName: TableName
) {
  return db.getAllAsync<Record<string, any>>(
    `SELECT * FROM ${tableName}`
  );
}

// Inserta todas las filas de una tabla conservando sus IDs originales
async function insertRows(
  db: SQLiteDatabase,
  tableName: TableName,
  rows: Record<string, any>[]
) {
  if (
    rows.length === 0
  ) {
    return;
  }

  const columns =
    EXPECTED_COLUMNS[
      tableName
    ];

  const columnList =
    columns.join(', ');

  const placeholders =
    columns
      .map(() => '?')
      .join(', ');

  const sql = `
    INSERT INTO ${tableName}
    (${columnList})
    VALUES (${placeholders})
  `;

  for (
    const row of rows
  ) {
    const values =
      columns.map(
        (column) =>
          row[column] ?? null
      );

    await db.runAsync(
      sql,
      ...values
    );
  }
}

// Importa una base de datos reemplazando los datos de la BD actual
export async function importDatabase(
  db: SQLiteDatabase
) {
  let importedDb:
    | SQLiteDatabase
    | null = null;

  try {
    // Abrimos el selector de archivos
    const result =
      await DocumentPicker.getDocumentAsync(
        {
          type: [
            'application/x-sqlite3',
            'application/vnd.sqlite3',
            'application/octet-stream',
          ],

          copyToCacheDirectory:
            true,

          multiple: false,
        }
      );

    if (
      result.canceled
    ) {
      return {
        canceled: true,
      };
    }

    const selectedFile =
      result.assets[0];

    if (
      !selectedFile ||
      !selectedFile.uri
    ) {
      throw new Error(
        'No se pudo obtener el archivo seleccionado.'
      );
    }

    // Se lee el archivo como bytes
    const file =
      new File(
        selectedFile.uri
      );

    const bytes =
      await file.bytes();

    if (
      bytes.length === 0
    ) {
      throw new Error(
        'El archivo seleccionado está vacío.'
      );
    }

    // Abrimos el respaldo como una BD temporal en memoria
    importedDb =
      await SQLite.deserializeDatabaseAsync(
        bytes,
        {
          enableChangeListener:
            false,
        }
      );

    // Activamos foreign keys
    await importedDb.execAsync(
      `
        PRAGMA foreign_keys = ON;
      `
    );

    // Validamos que sea una BD de Gallo Finance
    await validateDatabaseStructure(
      importedDb
    );

    // Obtenemos los datos antes de modificar la BD actual
    const categories =
      await getRows(
        importedDb,
        'categories'
      );

    const transactions =
      await getRows(
        importedDb,
        'transactions'
      );

    const debts =
      await getRows(
        importedDb,
        'debts'
      );

    const debtPayments =
      await getRows(
        importedDb,
        'debt_payments'
      );

    const debtInstallments =
      await getRows(
        importedDb,
        'debt_installments'
      );

    // Reemplazamos todos los datos de la base actual
    await db.withExclusiveTransactionAsync(
      async (transaction) => {
        //Primero eliminamos las tablas que dependen de otras
        await transaction.runAsync(
          'DELETE FROM debt_payments'
        );

        await transaction.runAsync(
          'DELETE FROM debt_installments'
        );

        await transaction.runAsync(
          'DELETE FROM transactions'
        );

        await transaction.runAsync(
          'DELETE FROM debts'
        );

        await transaction.runAsync(
          'DELETE FROM categories'
        );

        /*
         * Después insertamos las tablas
         * principales.
         */
        await insertRows(
          transaction,
          'categories',
          categories
        );

        await insertRows(
          transaction,
          'transactions',
          transactions
        );

        await insertRows(
          transaction,
          'debts',
          debts
        );

        // Finalmente insertamos las tablas dependientes
        await insertRows(
          transaction,
          'debt_payments',
          debtPayments
        );

        await insertRows(
          transaction,
          'debt_installments',
          debtInstallments
        );
      }
    );

    return {
      canceled: false,

      categories:
        categories.length,

      transactions:
        transactions.length,

      debts:
        debts.length,

      debtPayments:
        debtPayments.length,

      debtInstallments:
        debtInstallments.length,
    };
  } catch (error) {
    console.error(
      'Error importando base de datos:',
      error
    );

    if (
      error instanceof Error
    ) {
      throw error;
    }

    throw new Error(
      'No se pudo importar la base de datos.'
    );
  } finally {
    // Cerramos la BD temporal que abrimos en memoria
    if (
      importedDb
    ) {
      try {
        await importedDb.closeAsync();
      } catch (closeError) {
        console.error(
          'Error cerrando BD importada:',
          closeError
        );
      }
    }
  }
}

// Obtiene información sencilla de la base de datos actual
export async function getDatabaseInfo(
  db: SQLiteDatabase
) {
  const categories =
    await db.getFirstAsync<{
      count: number;
    }>(
      `
        SELECT COUNT(*) AS count
        FROM categories
      `
    );

  const transactions =
    await db.getFirstAsync<{
      count: number;
    }>(
      `
        SELECT COUNT(*) AS count
        FROM transactions
      `
    );

  const debts =
    await db.getFirstAsync<{
      count: number;
    }>(
      `
        SELECT COUNT(*) AS count
        FROM debts
      `
    );

  const debtPayments =
    await db.getFirstAsync<{
      count: number;
    }>(
      `
        SELECT COUNT(*) AS count
        FROM debt_payments
      `
    );

  const installments =
    await db.getFirstAsync<{
      count: number;
    }>(
      `
        SELECT COUNT(*) AS count
        FROM debt_installments
      `
    );

  return {
    categories:
      categories?.count ?? 0,

    transactions:
      transactions?.count ?? 0,

    debts:
      debts?.count ?? 0,

    debtPayments:
      debtPayments?.count ?? 0,

    installments:
      installments?.count ?? 0,
  };
}