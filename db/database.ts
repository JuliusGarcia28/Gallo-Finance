import type { SQLiteDatabase } from 'expo-sqlite';


// Convierte una fecha Date a YYYY-MM-DD
function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

// Agrega meses a una fecha YYYY-MM-DD
function addMonths(dateString: string, months: number): string {
  const [year, month, day] = dateString
    .split('-')
    .map(Number);

  const date = new Date(year, month - 1, 1);

  date.setMonth(date.getMonth() + months);

  const lastDayOfMonth = new Date(
    date.getFullYear(),
    date.getMonth() + 1,
    0
  ).getDate();

  date.setDate(Math.min(day, lastDayOfMonth));

  return formatDate(date);
}

// Calcula el pago mensual de una deuda
function calculateMonthlyPayment(
  principal: number,
  annualInterestRate: number,
  months: number
): number {
  if (months <= 0) {
    return principal;
  }

  if (annualInterestRate <= 0) {
    return principal / months;
  }

  const monthlyRate =
    annualInterestRate / 100 / 12;

  const payment =
    principal *
    (
      monthlyRate *
      Math.pow(1 + monthlyRate, months)
    ) /
    (
      Math.pow(1 + monthlyRate, months) - 1
    );

  return payment;
}

// Genera las cuotas de una deuda
async function createDebtInstallments(
  db: SQLiteDatabase,
  debtId: number,
  principal: number,
  annualInterestRate: number,
  months: number,
  firstDueDate: string
) {
  if (months <= 0) {
    return;
  }

  const monthlyPayment = calculateMonthlyPayment(
    principal,
    annualInterestRate,
    months
  );

  let remainingBalance = principal;

  for (let index = 1; index <= months; index++) {
    const dueDate = addMonths(
      firstDueDate,
      index - 1
    );

    let interestAmount = 0;
    let principalAmount = 0;
    let amountDue = 0;

    if (annualInterestRate > 0) {
      const monthlyRate =
        annualInterestRate / 100 / 12;

      interestAmount =
        remainingBalance * monthlyRate;

      if (index === months) {
        principalAmount =
          remainingBalance;

        amountDue =
          principalAmount + interestAmount;
      } else {
        amountDue = monthlyPayment;

        principalAmount =
          amountDue - interestAmount;

        if (principalAmount > remainingBalance) {
          principalAmount =
            remainingBalance;

          amountDue =
            principalAmount + interestAmount;
        }
      }
    } else {
      if (index === months) {
        principalAmount =
          remainingBalance;

        amountDue =
          principalAmount;
      } else {
        amountDue =
          principal / months;

        principalAmount =
          amountDue;
      }
    }

    remainingBalance -= principalAmount;

    if (remainingBalance < 0.000001) {
      remainingBalance = 0;
    }

    await db.runAsync(
      `
        INSERT INTO debt_installments
        (
          debt_id,
          installment_number,
          due_date,
          amount_due,
          principal_amount,
          interest_amount,
          amount_paid,
          status,
          paid_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      debtId,
      index,
      dueDate,
      amountDue,
      principalAmount,
      interestAmount,
      0,
      'pending',
      null
    );
  }
}

export async function migrateDbIfNeeded(
  db: SQLiteDatabase
) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#2563EB'
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      amount REAL NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS debts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      creditor TEXT NOT NULL,
      initial_amount REAL NOT NULL,
      current_balance REAL NOT NULL,
      interest_rate REAL NOT NULL DEFAULT 0,
      due_date TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS debt_payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      debt_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      date TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      FOREIGN KEY(debt_id)
        REFERENCES debts(id)
        ON DELETE CASCADE
    );

    /*
     * Tabla de cuotas mensuales.
     *
     * Cada deuda puede tener varias cuotas.
     *
     * status:
     * pending = pendiente
     * partial = pago parcial
     * paid = pagada
     * overdue = vencida
     */
    CREATE TABLE IF NOT EXISTS debt_installments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      debt_id INTEGER NOT NULL,

      installment_number INTEGER NOT NULL,

      due_date TEXT NOT NULL,

      amount_due REAL NOT NULL,

      principal_amount REAL NOT NULL DEFAULT 0,

      interest_amount REAL NOT NULL DEFAULT 0,

      amount_paid REAL NOT NULL DEFAULT 0,

      status TEXT NOT NULL DEFAULT 'pending',

      paid_at TEXT,

      FOREIGN KEY(debt_id)
        REFERENCES debts(id)
        ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_transactions_date
      ON transactions(date);

    CREATE INDEX IF NOT EXISTS idx_transactions_type
      ON transactions(type);

    CREATE INDEX IF NOT EXISTS idx_debt_payments_debt
      ON debt_payments(debt_id);

    CREATE INDEX IF NOT EXISTS idx_debt_installments_debt
      ON debt_installments(debt_id);

    CREATE INDEX IF NOT EXISTS idx_debt_installments_due_date
      ON debt_installments(due_date);

    CREATE INDEX IF NOT EXISTS idx_debt_installments_status
      ON debt_installments(status);
  `);

  // Migración para instalaciones existentes

  const categories =
    await db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM categories'
    );

  if (!categories || categories.count === 0) {
    const defaults = [
      ['Salario', 'income', '#16A34A'],
      ['Freelance', 'income', '#22C55E'],
      ['Otros ingresos', 'income', '#84CC16'],

      ['Comida', 'expense', '#EF4444'],
      ['Transporte', 'expense', '#F97316'],
      ['Vivienda', 'expense', '#8B5CF6'],
      ['Servicios', 'expense', '#3B82F6'],
      ['Entretenimiento', 'expense', '#EC4899'],
      ['Salud', 'expense', '#14B8A6'],
      ['Educación', 'expense', '#6366F1'],
      ['Compras', 'expense', '#F59E0B'],
      ['Otros gastos', 'expense', '#64748B'],
    ];

    for (const [name, type, color] of defaults) {
      await db.runAsync(
        `
          INSERT INTO categories
          (
            name,
            type,
            color
          )
          VALUES (?, ?, ?)
        `,
        name,
        type,
        color
      );
    }
  }
}


// Obtiene el resumen del dashboard.
export async function getDashboardSummary(
  db: SQLiteDatabase
) {
  const now = new Date();

  const year = now.getFullYear();

  const month = String(
    now.getMonth() + 1
  ).padStart(2, '0');

  const startDate =
    `${year}-${month}-01`;

  const income =
    await db.getFirstAsync<{
      total: number | null;
    }>(
      `
        SELECT SUM(amount) as total
        FROM transactions
        WHERE type = 'income'
        AND date >= ?
      `,
      startDate
    );

  const expenses =
    await db.getFirstAsync<{
      total: number | null;
    }>(
      `
        SELECT SUM(amount) as total
        FROM transactions
        WHERE type = 'expense'
        AND date >= ?
      `,
      startDate
    );

  const debts =
    await db.getFirstAsync<{
      total: number | null;
    }>(
      `
        SELECT SUM(current_balance) as total
        FROM debts
        WHERE current_balance > 0
      `
    );

  const incomeTotal =
    income?.total ?? 0;

  const expenseTotal =
    expenses?.total ?? 0;

  return {
    income: incomeTotal,
    expenses: expenseTotal,
    balance:
      incomeTotal - expenseTotal,
    debts: debts?.total ?? 0,
  };
}


// Obtiene todas las transacciones.
export async function getTransactions(
  db: SQLiteDatabase
) {
  return db.getAllAsync(
    `
      SELECT *
      FROM transactions
      ORDER BY date DESC, id DESC
    `
  );
}

// Obtiene las transacciones de un mes.
export async function getMonthlyTransactions(
  db: SQLiteDatabase,
  year: number,
  month: number
) {
  const monthString =
    String(month).padStart(2, '0');

  const start =
    `${year}-${monthString}-01`;

  const nextDate =
    new Date(year, month, 1);

  const nextYear =
    nextDate.getFullYear();

  const nextMonth =
    String(
      nextDate.getMonth() + 1
    ).padStart(2, '0');

  const end =
    `${nextYear}-${nextMonth}-01`;

  return db.getAllAsync(
    `
      SELECT *
      FROM transactions
      WHERE date >= ?
      AND date < ?
      ORDER BY date ASC, id ASC
    `,
    start,
    end
  );
}


// Obtiene categorías.
export async function getCategories(
  db: SQLiteDatabase,
  type?: 'income' | 'expense'
) {
  if (type) {
    return db.getAllAsync(
      `
        SELECT *
        FROM categories
        WHERE type = ?
        ORDER BY name
      `,
      type
    );
  }

  return db.getAllAsync(
    `
      SELECT *
      FROM categories
      ORDER BY type, name
    `
  );
}

// Crea un movimiento.
export async function createTransaction(
  db: SQLiteDatabase,
  data: {
    type: 'income' | 'expense';
    amount: number;
    category: string;
    description: string;
    date: string;
  }
) {
  await db.runAsync(
    `
      INSERT INTO transactions
      (
        type,
        amount,
        category,
        description,
        date,
        created_at
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `,
    data.type,
    data.amount,
    data.category,
    data.description,
    data.date,
    new Date().toISOString()
  );
}

// Elimina un movimiento
export async function deleteTransaction(
  db: SQLiteDatabase,
  id: number
) {
  await db.runAsync(
    'DELETE FROM transactions WHERE id = ?',
    id
  );
}

// Obtiene todas las deudas
export async function getDebts(
  db: SQLiteDatabase
) {
  return db.getAllAsync(
    `
      SELECT *
      FROM debts
      ORDER BY
        CASE
          WHEN current_balance > 0 THEN 0
          ELSE 1
        END,
        current_balance DESC
    `
  );
}

// Obtiene una deuda específica
export async function getDebt(
  db: SQLiteDatabase,
  debtId: number
) {
  return db.getFirstAsync(
    `
      SELECT *
      FROM debts
      WHERE id = ?
    `,
    debtId
  );
}

// Crea una deuda
export async function createDebt(
  db: SQLiteDatabase,
  data: {
    name: string;
    creditor: string;
    initialAmount: number;
    interestRate: number;
    dueDate: string;
    months?: number;
  }
) {
  const months =
    data.months && data.months > 0
      ? Math.floor(data.months)
      : 1;

  const interestRate =
    data.interestRate >= 0
      ? data.interestRate
      : 0;

  const firstDueDate =
    data.dueDate ||
    formatDate(new Date());

  await db.withTransactionAsync(
    async () => {
      const result =
        await db.runAsync(
          `
            INSERT INTO debts
            (
              name,
              creditor,
              initial_amount,
              current_balance,
              interest_rate,
              due_date,
              created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
          `,
          data.name,
          data.creditor,
          data.initialAmount,
          data.initialAmount,
          interestRate,
          firstDueDate,
          new Date().toISOString()
        );

      const debtId =
        result.lastInsertRowId;

      await createDebtInstallments(
        db,
        debtId,
        data.initialAmount,
        interestRate,
        months,
        firstDueDate
      );
    }
  );
}


// Obtiene todas las cuotas de una deuda.
export async function getDebtInstallments(
  db: SQLiteDatabase,
  debtId: number
) {
  return db.getAllAsync(
    `
      SELECT *
      FROM debt_installments
      WHERE debt_id = ?
      ORDER BY installment_number ASC
    `,
    debtId
  );
}

// Obtiene las cuotas pendientes de una deuda
export async function getPendingDebtInstallments(
  db: SQLiteDatabase,
  debtId: number
) {
  return db.getAllAsync(
    `
      SELECT *
      FROM debt_installments
      WHERE debt_id = ?
      AND status != 'paid'
      ORDER BY due_date ASC, installment_number ASC
    `,
    debtId
  );
}

// Obtiene la próxima cuota pendiente.
export async function getNextDebtInstallment(
  db: SQLiteDatabase,
  debtId: number
) {
  return db.getFirstAsync(
    `
      SELECT *
      FROM debt_installments
      WHERE debt_id = ?
      AND status != 'paid'
      ORDER BY due_date ASC, installment_number ASC
      LIMIT 1
    `,
    debtId
  );
}

// Actualiza automáticamente las cuotas vencidas.
export async function updateOverdueInstallments(
  db: SQLiteDatabase
) {
  const today =
    formatDate(new Date());

  await db.runAsync(
    `
      UPDATE debt_installments
      SET status = 'overdue'
      WHERE due_date < ?
      AND status = 'pending'
      AND amount_paid < amount_due
    `,
    today
  );
}

// Obtiene todas las cuotas que vencen en una fecha determinada.
export async function getInstallmentsByDate(
  db: SQLiteDatabase,
  date: string
) {
  return db.getAllAsync(
    `
      SELECT
        debt_installments.*,
        debts.name AS debt_name,
        debts.creditor AS creditor
      FROM debt_installments
      INNER JOIN debts
        ON debts.id = debt_installments.debt_id
      WHERE debt_installments.due_date = ?
      ORDER BY debt_installments.installment_number ASC
    `,
    date
  );
}

// Obtiene las próximas cuotas
export async function getUpcomingInstallments(
  db: SQLiteDatabase,
  limit: number = 10
) {
  const today =
    formatDate(new Date());

  return db.getAllAsync(
    `
      SELECT
        debt_installments.*,
        debts.name AS debt_name,
        debts.creditor AS creditor
      FROM debt_installments
      INNER JOIN debts
        ON debts.id = debt_installments.debt_id
      WHERE debt_installments.status != 'paid'
      AND debts.current_balance > 0
      ORDER BY
        debt_installments.due_date ASC
      LIMIT ?
    `,
    limit
  );
}

// Registra un pago de deuda
export async function payDebt(
  db: SQLiteDatabase,
  debtId: number,
  amount: number,
  note: string
) {
  if (amount <= 0) {
    throw new Error(
      'El importe del pago debe ser mayor a 0.'
    );
  }

  const debt =
    await db.getFirstAsync<{
      id: number;
      current_balance: number;
    }>(
      `
        SELECT
          id,
          current_balance
        FROM debts
        WHERE id = ?
      `,
      debtId
    );

  if (!debt) {
    throw new Error(
      'La deuda no existe.'
    );
  }

  if (debt.current_balance <= 0) {
    throw new Error(
      'La deuda ya está liquidada.'
    );
  }

  if (amount > debt.current_balance) {
    throw new Error(
      'El pago no puede ser mayor al saldo de la deuda.'
    );
  }

  const paymentDate =
    formatDate(new Date());

  await db.withTransactionAsync(
    async () => {
      // Primero registramos el pago general
      await db.runAsync(
        `
          INSERT INTO debt_payments
          (
            debt_id,
            amount,
            date,
            note
          )
          VALUES (?, ?, ?, ?)
        `,
        debtId,
        amount,
        paymentDate,
        note
      );



      // Después distribuimos el pago entre las cuotas.
      let remainingPayment =
        amount;

      const installments =
        await db.getAllAsync<{
          id: number;
          amount_due: number;
          amount_paid: number;
          due_date: string;
          status: string;
        }>(
          `
            SELECT
              id,
              amount_due,
              amount_paid,
              due_date,
              status
            FROM debt_installments
            WHERE debt_id = ?
            AND status != 'paid'
            ORDER BY
              due_date ASC,
              installment_number ASC
          `,
          debtId
        );

      for (
        const installment of installments
      ) {
        if (remainingPayment <= 0) {
          break;
        }

        const installmentRemaining =
          Math.max(
            installment.amount_due -
              installment.amount_paid,
            0
          );

        if (
          installmentRemaining <= 0
        ) {
          continue;
        }

        const paymentForInstallment =
          Math.min(
            remainingPayment,
            installmentRemaining
          );

        const newAmountPaid =
          installment.amount_paid +
          paymentForInstallment;

        const isPaid =
          newAmountPaid >=
          installment.amount_due -
            0.000001;

        await db.runAsync(
          `
            UPDATE debt_installments
            SET
              amount_paid = ?,
              status = ?,
              paid_at = ?
            WHERE id = ?
          `,
          newAmountPaid,
          isPaid
            ? 'paid'
            : 'partial',
          isPaid
            ? new Date().toISOString()
            : null,
          installment.id
        );

        remainingPayment -=
          paymentForInstallment;
      }

      // Actualizamos el saldo general de la deuda.
      await db.runAsync(
        `
          UPDATE debts
          SET current_balance =
            MAX(current_balance - ?, 0)
          WHERE id = ?
        `,
        amount,
        debtId
      );
    }
  );
}

// Obtiene el resumen de cuotas de una deuda.

// Obtiene el resumen de cuotas de una deuda.
export async function getDebtInstallmentSummary(
  db: SQLiteDatabase,
  debtId: number
) {
  const summary =
    await db.getFirstAsync<{
      total_installments: number | null;
      paid_installments: number | null;
      pending_installments: number | null;
      overdue_installments: number | null;
      total_due: number | null;
      total_paid: number | null;
    }>(
      `
        SELECT
          COUNT(*) AS total_installments,

          SUM(
            CASE
              WHEN status = 'paid'
              THEN 1
              ELSE 0
            END
          ) AS paid_installments,

          SUM(
            CASE
              WHEN status = 'pending'
                OR status = 'partial'
              THEN 1
              ELSE 0
            END
          ) AS pending_installments,

          SUM(
            CASE
              WHEN status = 'overdue'
              THEN 1
              ELSE 0
            END
          ) AS overdue_installments,

          SUM(amount_due) AS total_due,

          SUM(amount_paid) AS total_paid

        FROM debt_installments
        WHERE debt_id = ?
      `,
      debtId
    );

  const totalDue =
    summary?.total_due ?? 0;

  const totalPaid =
    summary?.total_paid ?? 0;

  return {
    totalInstallments:
      summary?.total_installments ?? 0,

    paidInstallments:
      summary?.paid_installments ?? 0,

    pendingInstallments:
      summary?.pending_installments ?? 0,

    overdueInstallments:
      summary?.overdue_installments ?? 0,

    totalDue,

    totalPaid,

    remainingInstallmentsAmount:
      Math.max(
        totalDue - totalPaid,
        0
      ),
  };
}

// Obtiene todas las deudas junto con información resumida de sus cuotas.
export async function getDebtsWithSummary(
  db: SQLiteDatabase
) {
  return db.getAllAsync(
    `
      SELECT
        debts.*,

        COUNT(
          debt_installments.id
        ) AS total_installments,

        SUM(
          CASE
            WHEN debt_installments.status = 'paid'
            THEN 1
            ELSE 0
          END
        ) AS paid_installments,

        SUM(
          CASE
            WHEN debt_installments.status = 'pending'
              OR debt_installments.status = 'partial'
            THEN 1
            ELSE 0
          END
        ) AS pending_installments,

        SUM(
          CASE
            WHEN debt_installments.status = 'overdue'
            THEN 1
            ELSE 0
          END
        ) AS overdue_installments,

        SUM(
          debt_installments.amount_due
        ) AS total_installments_amount,

        SUM(
          debt_installments.amount_paid
        ) AS total_installments_paid

      FROM debts

      LEFT JOIN debt_installments
        ON debt_installments.debt_id = debts.id

      GROUP BY debts.id

      ORDER BY
        CASE
          WHEN debts.current_balance > 0
          THEN 0
          ELSE 1
        END,
        debts.current_balance DESC
    `
  );
}


// Obtiene las cuotas vencidas.
export async function getOverdueInstallments(
  db: SQLiteDatabase
) {
  const today =
    formatDate(new Date());

  await updateOverdueInstallments(db);

  return db.getAllAsync(
    `
      SELECT
        debt_installments.*,
        debts.name AS debt_name,
        debts.creditor AS creditor
      FROM debt_installments
      INNER JOIN debts
        ON debts.id = debt_installments.debt_id
      WHERE debt_installments.status = 'overdue'
      AND debt_installments.due_date < ?
      ORDER BY
        debt_installments.due_date ASC
    `,
    today
  );
}

// Obtiene las cuotas del mes actual.
export async function getCurrentMonthInstallments(
  db: SQLiteDatabase
) {
  const now = new Date();

  const year =
    now.getFullYear();

  const month =
    String(
      now.getMonth() + 1
    ).padStart(2, '0');

  const start =
    `${year}-${month}-01`;

  const nextDate =
    new Date(
      year,
      now.getMonth() + 1,
      1
    );

  const nextYear =
    nextDate.getFullYear();

  const nextMonth =
    String(
      nextDate.getMonth() + 1
    ).padStart(2, '0');

  const end =
    `${nextYear}-${nextMonth}-01`;

  await updateOverdueInstallments(db);

  return db.getAllAsync(
    `
      SELECT
        debt_installments.*,
        debts.name AS debt_name,
        debts.creditor AS creditor
      FROM debt_installments
      INNER JOIN debts
        ON debts.id = debt_installments.debt_id
      WHERE debt_installments.due_date >= ?
      AND debt_installments.due_date < ?
      ORDER BY
        debt_installments.due_date ASC
    `,
    start,
    end
  );
}

export async function getInstallmentsForNotifications(
  db: SQLiteDatabase
) {
  const today = formatDate(
    new Date()
  );

  return db.getAllAsync<{
    id: number;
    debt_id: number;
    installment_number: number;
    due_date: string;
    amount_due: number;
    amount_paid: number;
    status: string;
    debt_name: string;
    creditor: string;
  }>(
    `
      SELECT
        debt_installments.id,
        debt_installments.debt_id,
        debt_installments.installment_number,
        debt_installments.due_date,
        debt_installments.amount_due,
        debt_installments.amount_paid,
        debt_installments.status,
        debts.name AS debt_name,
        debts.creditor AS creditor
      FROM debt_installments
      INNER JOIN debts
        ON debts.id = debt_installments.debt_id
      WHERE debts.current_balance > 0
        AND debt_installments.due_date >= ?
        AND (
          debt_installments.status != 'paid'
          OR debt_installments.amount_paid <
             debt_installments.amount_due
        )
      ORDER BY
        debt_installments.due_date ASC,
        debt_installments.installment_number ASC
    `,
    today
  );
}

// Elimina una deuda
export async function deleteDebt(
  db: SQLiteDatabase,
  debtId: number
) {
  await db.runAsync(
    `
      DELETE FROM debts
      WHERE id = ?
    `,
    debtId
  );
}

// Elimina una cuota
export async function deleteDebtInstallment(
  db: SQLiteDatabase,
  installmentId: number
) {
  await db.runAsync(
    `
      DELETE FROM debt_installments
      WHERE id = ?
    `,
    installmentId
  );
}

// Obtiene los pagos realizados de una deuda
export async function getDebtPayments(
  db: SQLiteDatabase,
  debtId: number
) {
  return db.getAllAsync(
    `
      SELECT *
      FROM debt_payments
      WHERE debt_id = ?
      ORDER BY date DESC, id DESC
    `,
    debtId
  );
}