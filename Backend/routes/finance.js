
import { Router } from "express";
import pool from "../db.js";
import { requirePermission } from "../middleware/auth.js";

const router = Router();

router.use(requirePermission("finance.manage"));

function validateTransaction(data) {
  const errors = [];

  const kind = data.kind;
  const categoryId = Number(data.category_id);
  const amount = Number(data.amount);
  const description =
    typeof data.description === "string"
      ? data.description.trim()
      : "";
  const reference =
    typeof data.reference === "string"
      ? data.reference.trim()
      : "";
  const transactionDate = data.transaction_date;

  if (!["income", "expense"].includes(kind)) {
    errors.push("Transaction kind must be income or expense.");
  }

  if (!Number.isInteger(categoryId) || categoryId < 1) {
    errors.push("Select a valid category.");
  }

  if (
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !/^\d+(\.\d{1,2})?$/.test(String(data.amount))
  ) {
    errors.push("Enter a valid amount with up to two decimal places.");
  }

  if (description.length > 2000) {
    errors.push("Description cannot exceed 2000 characters.");
  }

  if (reference.length > 100) {
    errors.push("Reference cannot exceed 100 characters.");
  }

  if (
    typeof transactionDate !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(transactionDate) ||
    Number.isNaN(Date.parse(`${transactionDate}T00:00:00Z`)) ||
    new Date(`${transactionDate}T00:00:00Z`)
      .toISOString()
      .slice(0, 10) !== transactionDate
  ) {
    errors.push("Enter a valid transaction date.");
  }

  return {
    errors,
    values: {
      kind,
      categoryId,
      amount,
      description: description || null,
      reference: reference || null,
      transactionDate,
    },
  };
}

async function writeAuditLog(
  client,
  userId,
  action,
  entityId,
  details
) {
  await client.query(
    `INSERT INTO finance_audit_logs
      (user_id, action, entity_type, entity_id, details)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      userId,
      action,
      "transaction",
      entityId,
      JSON.stringify(details),
    ]
  );
}

router.get("/overview", async (req, res) => {
  try {
    const [totalsResult, monthlyResult, trendResult] =
      await Promise.all([
        pool.query(
          `SELECT
             COALESCE(
               SUM(amount) FILTER (WHERE kind = 'income'),
               0
             ) AS total_income,
             COALESCE(
               SUM(amount) FILTER (WHERE kind = 'expense'),
               0
             ) AS total_expenses
           FROM finance_transactions`
        ),

        pool.query(
          `SELECT
             COALESCE(
               SUM(amount) FILTER (WHERE kind = 'income'),
               0
             ) AS income,
             COALESCE(
               SUM(amount) FILTER (WHERE kind = 'expense'),
               0
             ) AS expenses
           FROM finance_transactions
           WHERE transaction_date >= DATE_TRUNC('month', CURRENT_DATE)
             AND transaction_date < (
               DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month'
             )`
        ),

        pool.query(
          `SELECT
             TO_CHAR(months.month_start, 'YYYY-MM') AS month,
             COALESCE(
               SUM(ft.amount) FILTER (WHERE ft.kind = 'income'),
               0
             ) AS income,
             COALESCE(
               SUM(ft.amount) FILTER (WHERE ft.kind = 'expense'),
               0
             ) AS expenses
           FROM GENERATE_SERIES(
             DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '11 months',
             DATE_TRUNC('month', CURRENT_DATE),
             INTERVAL '1 month'
           ) AS months(month_start)
           LEFT JOIN finance_transactions ft
             ON ft.transaction_date >= months.month_start
             AND ft.transaction_date <
               months.month_start + INTERVAL '1 month'
           GROUP BY months.month_start
           ORDER BY months.month_start`
        ),
      ]);

    const totals = totalsResult.rows[0];
    const monthly = monthlyResult.rows[0];

    const totalIncome = Number(totals.total_income);
    const totalExpenses = Number(totals.total_expenses);
    const monthlyIncome = Number(monthly.income);
    const monthlyExpenses = Number(monthly.expenses);

    return res.status(200).json({
      overview: {
        total_income: totalIncome,
        total_expenses: totalExpenses,
        balance: totalIncome - totalExpenses,
        monthly_income: monthlyIncome,
        monthly_expenses: monthlyExpenses,
        monthly_balance: monthlyIncome - monthlyExpenses,
      },
      monthly_performance: trendResult.rows.map((row) => ({
        month: row.month,
        income: Number(row.income),
        expenses: Number(row.expenses),
        balance: Number(row.income) - Number(row.expenses),
      })),
    });
  } catch (error) {
    console.error("Finance overview error:", error);

    return res.status(500).json({
      message: "Unable to retrieve the financial overview.",
    });
  }
});

router.get("/transactions", async (req, res) => {
  try {
    const {
      kind,
      category_id,
      start_date,
      end_date,
      search,
    } = req.query;

    const conditions = [];
    const values = [];

    if (kind) {
      if (!["income", "expense"].includes(kind)) {
        return res.status(400).json({
          message: "Invalid transaction kind.",
        });
      }

      values.push(kind);
      conditions.push(`ft.kind = $${values.length}`);
    }

    if (category_id) {
      const categoryId = Number(category_id);

      if (!Number.isInteger(categoryId) || categoryId < 1) {
        return res.status(400).json({
          message: "Invalid category.",
        });
      }

      values.push(categoryId);
      conditions.push(`ft.category_id = $${values.length}`);
    }

    if (start_date) {
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(start_date) ||
        Number.isNaN(Date.parse(`${start_date}T00:00:00Z`)) ||
        new Date(`${start_date}T00:00:00Z`)
          .toISOString()
          .slice(0, 10) !== start_date
      ) {
        return res.status(400).json({
          message: "Invalid start date.",
        });
      }

      values.push(start_date);
      conditions.push(`ft.transaction_date >= $${values.length}`);
    }

    if (end_date) {
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(end_date) ||
        Number.isNaN(Date.parse(`${end_date}T00:00:00Z`)) ||
        new Date(`${end_date}T00:00:00Z`)
          .toISOString()
          .slice(0, 10) !== end_date
      ) {
        return res.status(400).json({
          message: "Invalid end date.",
        });
      }

      values.push(end_date);
      conditions.push(`ft.transaction_date <= $${values.length}`);
    }

    if (start_date && end_date && start_date > end_date) {
      return res.status(400).json({
        message: "Start date cannot be after end date.",
      });
    }

    if (search) {
      const term = String(search).trim();

      if (term.length > 150) {
        return res.status(400).json({
          message: "Search text is too long.",
        });
      }

      values.push(`%${term}%`);

      conditions.push(
        `(ft.description ILIKE $${values.length}
          OR ft.reference ILIKE $${values.length}
          OR fc.name ILIKE $${values.length}
          OR m.full_name ILIKE $${values.length})`
      );
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const requestedLimit = Number(req.query.limit) || 20;
    const requestedPage = Number(req.query.page) || 1;

    const limit = Math.min(Math.max(requestedLimit, 1), 100);
    const page = Math.max(requestedPage, 1);
    const offset = (page - 1) * limit;

    const countResult = await pool.query(
      `SELECT COUNT(*)::integer AS total
       FROM finance_transactions ft
       INNER JOIN finance_categories fc
         ON fc.id = ft.category_id
       INNER JOIN members m
         ON m.id = ft.recorded_by
       ${whereClause}`,
      values
    );

    const transactionValues = [...values, limit, offset];

    const result = await pool.query(
      `SELECT
         ft.id,
         ft.kind,
         ft.category_id,
         fc.name AS category_name,
         ft.amount,
         ft.description,
         ft.reference,
         ft.transaction_date,
         ft.requisition_id,
         ft.recorded_by,
         m.full_name AS recorded_by_name,
         ft.created_at
       FROM finance_transactions ft
       INNER JOIN finance_categories fc
         ON fc.id = ft.category_id
       INNER JOIN members m
         ON m.id = ft.recorded_by
       ${whereClause}
       ORDER BY ft.transaction_date DESC, ft.id DESC
       LIMIT $${values.length + 1}
       OFFSET $${values.length + 2}`,
      transactionValues
    );

    const total = countResult.rows[0].total;

    return res.status(200).json({
      transactions: result.rows,
      pagination: {
        total,
        page,
        limit,
        total_pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Transaction retrieval error:", error);

    return res.status(500).json({
      message: "Unable to retrieve transactions.",
    });
  }
});

router.post("/transactions", async (req, res) => {
  const { errors, values } = validateTransaction(req.body);

  if (errors.length) {
    return res.status(400).json({
      message: "Please correct the transaction information.",
      errors,
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const categoryResult = await client.query(
      `SELECT id, name, category_type
       FROM finance_categories
       WHERE id = $1
         AND is_active = TRUE
       FOR SHARE`,
      [values.categoryId]
    );

    if (categoryResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "The selected category does not exist or is inactive.",
      });
    }

    const category = categoryResult.rows[0];

    if (category.category_type !== values.kind) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "The selected category does not match the transaction type.",
      });
    }

    const result = await client.query(
      `INSERT INTO finance_transactions
        (
          kind,
          category_id,
          amount,
          description,
          reference,
          transaction_date,
          recorded_by
        )
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        values.kind,
        values.categoryId,
        values.amount,
        values.description,
        values.reference,
        values.transactionDate,
        req.session.member.id,
      ]
    );

    const transaction = result.rows[0];

    await writeAuditLog(
      client,
      req.session.member.id,
      "transaction.created",
      transaction.id,
      {
        transaction,
      }
    );

    await client.query("COMMIT");

    return res.status(201).json({
      message: "Transaction recorded successfully.",
      transaction,
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Transaction creation error:", error);

    return res.status(500).json({
      message: "Unable to record the transaction.",
    });
  } finally {
    client.release();
  }
});

router.put("/transactions/:id", async (req, res) => {
  const transactionId = Number(req.params.id);

  if (!Number.isInteger(transactionId) || transactionId < 1) {
    return res.status(400).json({
      message: "Invalid transaction ID.",
    });
  }

  const { errors, values } = validateTransaction(req.body);

  if (errors.length) {
    return res.status(400).json({
      message: "Please correct the transaction information.",
      errors,
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existingResult = await client.query(
      `SELECT *
       FROM finance_transactions
       WHERE id = $1
       FOR UPDATE`,
      [transactionId]
    );

    if (existingResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Transaction not found.",
      });
    }

    const existing = existingResult.rows[0];

    if (existing.requisition_id !== null) {
      await client.query("ROLLBACK");

      return res.status(403).json({
        message: "Transactions linked to requisitions cannot be edited here.",
      });
    }

    const categoryResult = await client.query(
      `SELECT id, category_type
       FROM finance_categories
       WHERE id = $1
         AND is_active = TRUE
       FOR SHARE`,
      [values.categoryId]
    );

    if (categoryResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "The selected category does not exist or is inactive.",
      });
    }

    if (categoryResult.rows[0].category_type !== values.kind) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "The selected category does not match the transaction type.",
      });
    }

    const result = await client.query(
      `UPDATE finance_transactions
       SET
         kind = $1,
         category_id = $2,
         amount = $3,
         description = $4,
         reference = $5,
         transaction_date = $6
       WHERE id = $7
       RETURNING *`,
      [
        values.kind,
        values.categoryId,
        values.amount,
        values.description,
        values.reference,
        values.transactionDate,
        transactionId,
      ]
    );

    const transaction = result.rows[0];

    await writeAuditLog(
      client,
      req.session.member.id,
      "transaction.updated",
      transaction.id,
      {
        before: existing,
        after: transaction,
      }
    );

    await client.query("COMMIT");

    return res.status(200).json({
      message: "Transaction updated successfully.",
      transaction,
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Transaction update error:", error);

    return res.status(500).json({
      message: "Unable to update the transaction.",
    });
  } finally {
    client.release();
  }
});

export default router;
