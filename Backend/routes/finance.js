
import { Router } from "express";
import pool from "../db.js";
import { requireAdmin, requirePermission } from "../middleware/auth.js";

const router = Router();

router.use(requirePermission("finance.manage"));

function isValidDate(value) {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
    new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value
  );
}

function validateTransaction(data) {
  const errors = [];

  const kind = data.kind;
  const categoryId = Number(data.category_id);
  const amount = Number(data.amount);
  const description =
    typeof data.description === "string" ? data.description.trim() : "";
  const reference =
    typeof data.reference === "string" ? data.reference.trim() : "";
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

  if (!isValidDate(transactionDate)) {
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

async function writeAuditLog(client, userId, action, entityId, details) {
  await client.query(
    `INSERT INTO finance_audit_logs
      (user_id, action, entity_type, entity_id, details)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, action, "transaction", entityId, JSON.stringify(details)]
  );
}

router.get("/overview", async (req, res) => {
  try {
    const [totalsResult, monthlyResult, trendResult] = await Promise.all([
      pool.query(
        `SELECT
           COALESCE(SUM(amount) FILTER (WHERE kind = 'income'), 0) AS total_income,
           COALESCE(SUM(amount) FILTER (WHERE kind = 'expense'), 0) AS total_expenses
         FROM finance_transactions`
      ),
      pool.query(
        `SELECT
           COALESCE(SUM(amount) FILTER (WHERE kind = 'income'), 0) AS income,
           COALESCE(SUM(amount) FILTER (WHERE kind = 'expense'), 0) AS expenses
         FROM finance_transactions
         WHERE transaction_date >= DATE_TRUNC('month', CURRENT_DATE)
           AND transaction_date < DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month'`
      ),
      pool.query(
        `SELECT
           TO_CHAR(months.month_start, 'YYYY-MM') AS month,
           COALESCE(SUM(ft.amount) FILTER (WHERE ft.kind = 'income'), 0) AS income,
           COALESCE(SUM(ft.amount) FILTER (WHERE ft.kind = 'expense'), 0) AS expenses
         FROM GENERATE_SERIES(
           DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '11 months',
           DATE_TRUNC('month', CURRENT_DATE),
           INTERVAL '1 month'
         ) AS months(month_start)
         LEFT JOIN finance_transactions ft
           ON ft.transaction_date >= months.month_start
           AND ft.transaction_date < months.month_start + INTERVAL '1 month'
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
    const { kind, category_id, start_date, end_date, search } = req.query;
    const conditions = [];
    const values = [];

    if (kind) {
      if (!["income", "expense"].includes(kind)) {
        return res.status(400).json({ message: "Invalid transaction kind." });
      }

      values.push(kind);
      conditions.push(`ft.kind = $${values.length}`);
    }

    if (category_id) {
      const categoryId = Number(category_id);

      if (!Number.isInteger(categoryId) || categoryId < 1) {
        return res.status(400).json({ message: "Invalid category." });
      }

      values.push(categoryId);
      conditions.push(`ft.category_id = $${values.length}`);
    }

    if (start_date) {
      if (!isValidDate(start_date)) {
        return res.status(400).json({ message: "Invalid start date." });
      }

      values.push(start_date);
      conditions.push(`ft.transaction_date >= $${values.length}::date`);
    }

    if (end_date) {
      if (!isValidDate(end_date)) {
        return res.status(400).json({ message: "Invalid end date." });
      }

      values.push(end_date);
      conditions.push(
        `ft.transaction_date < ($${values.length}::date + INTERVAL '1 day')`
      );
    }

    if (start_date && end_date && start_date > end_date) {
      return res.status(400).json({
        message: "Start date cannot be after end date.",
      });
    }

    if (search) {
      const term = String(search).trim();

      if (term.length > 150) {
        return res.status(400).json({ message: "Search text is too long." });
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
       INNER JOIN finance_categories fc ON fc.id = ft.category_id
       INNER JOIN members m ON m.id = ft.recorded_by
       ${whereClause}`,
      values
    );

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
       INNER JOIN finance_categories fc ON fc.id = ft.category_id
       INNER JOIN members m ON m.id = ft.recorded_by
       ${whereClause}
       ORDER BY ft.transaction_date DESC, ft.id DESC
       LIMIT $${values.length + 1}
       OFFSET $${values.length + 2}`,
      [...values, limit, offset]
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
       WHERE id = $1 AND is_active = TRUE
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
        (kind, category_id, amount, description, reference, transaction_date, recorded_by)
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
      { transaction }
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
    return res.status(400).json({ message: "Invalid transaction ID." });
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
      return res.status(404).json({ message: "Transaction not found." });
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
       WHERE id = $1 AND is_active = TRUE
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
      { before: existing, after: transaction }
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

router.get("/reports/summary", async (req, res) => {
  try {
    const [categoryResult, requisitionResult] = await Promise.all([
      pool.query(
        `SELECT
           fc.id AS category_id,
           fc.name AS category_name,
           ft.kind,
           COALESCE(SUM(ft.amount), 0) AS total
         FROM finance_transactions ft
         INNER JOIN finance_categories fc ON fc.id = ft.category_id
         GROUP BY fc.id, fc.name, ft.kind
         ORDER BY fc.name`
      ),
      pool.query(
        `SELECT
           status,
           COUNT(*)::integer AS count,
           COALESCE(SUM(amount), 0) AS total
         FROM requisitions
         GROUP BY status
         ORDER BY status`
      ),
    ]);

    return res.json({
      by_category: categoryResult.rows.map((row) => ({
        ...row,
        total: Number(row.total),
      })),
      requisitions: requisitionResult.rows.map((row) => ({
        ...row,
        count: Number(row.count),
        total: Number(row.total),
      })),
    });
  } catch (error) {
    console.error("Finance summary error:", error);
    return res.status(500).json({
      message: "Unable to retrieve the financial summary.",
    });
  }
});

router.get("/reports/usage", async (req, res) => {
  const { start_date, end_date } = req.query;

  if (!isValidDate(start_date) || !isValidDate(end_date)) {
    return res.status(400).json({
      message: "Select a valid start date and end date.",
    });
  }

  if (start_date > end_date) {
    return res.status(400).json({
      message: "Start date cannot be after end date.",
    });
  }

  try {
    const [
      summaryResult,
      categoryResult,
      transactionsResult,
      generatedByResult,
    ] = await Promise.all([
      pool.query(
        `SELECT
           COUNT(*)::integer AS transaction_count,
           COUNT(*) FILTER (WHERE kind = 'income')::integer AS income_count,
           COUNT(*) FILTER (WHERE kind = 'expense')::integer AS expense_count,
           COALESCE(SUM(amount) FILTER (WHERE kind = 'income'), 0) AS total_income,
           COALESCE(SUM(amount) FILTER (WHERE kind = 'expense'), 0) AS total_expenses,
           COUNT(*) FILTER (
             WHERE kind = 'expense' AND requisition_id IS NOT NULL
           )::integer AS requisition_payment_count,
           COALESCE(SUM(amount) FILTER (
             WHERE kind = 'expense' AND requisition_id IS NOT NULL
           ), 0) AS requisition_payments
         FROM finance_transactions
         WHERE transaction_date >= $1::date
           AND transaction_date < ($2::date + INTERVAL '1 day')`,
        [start_date, end_date]
      ),
      pool.query(
        `SELECT
           fc.id AS category_id,
           fc.name AS category_name,
           ft.kind,
           COALESCE(SUM(ft.amount), 0) AS total,
           COUNT(ft.id)::integer AS transaction_count
         FROM finance_transactions ft
         INNER JOIN finance_categories fc ON fc.id = ft.category_id
         WHERE ft.transaction_date >= $1::date
           AND ft.transaction_date < ($2::date + INTERVAL '1 day')
         GROUP BY fc.id, fc.name, ft.kind
         ORDER BY ft.kind, SUM(ft.amount) DESC`,
        [start_date, end_date]
      ),
      pool.query(
        `SELECT
           ft.id,
           ft.kind,
           ft.amount,
           ft.description,
           ft.reference,
           ft.transaction_date,
           ft.requisition_id,
           ft.recorded_by,
           ft.created_at,
           fc.name AS category_name,
           m.full_name AS recorded_by_name,
           CASE
             WHEN EXISTS (
               SELECT 1
               FROM finance_treasurer_assignments fta
               WHERE fta.member_id = ft.recorded_by
                 AND fta.assigned_at <= ft.created_at
                 AND (
                   fta.ended_at IS NULL
                   OR fta.ended_at >= ft.created_at
                 )
             ) THEN 'Treasurer'
             WHEN m.role = 'admin' THEN 'Admin'
             ELSE 'Authorized user'
           END AS recorded_by_role
         FROM finance_transactions ft
         LEFT JOIN finance_categories fc ON fc.id = ft.category_id
         LEFT JOIN members m ON m.id = ft.recorded_by
         WHERE ft.transaction_date >= $1::date
           AND ft.transaction_date < ($2::date + INTERVAL '1 day')
         ORDER BY ft.transaction_date DESC, ft.id DESC`,
        [start_date, end_date]
      ),
      pool.query(
        `SELECT full_name, role
         FROM members
         WHERE id = $1`,
        [req.session.member.id]
      ),
    ]);

    const summary = summaryResult.rows[0];
    const totalIncome = Number(summary.total_income);
    const totalExpenses = Number(summary.total_expenses);
    const balance = totalIncome - totalExpenses;

    return res.status(200).json({
      report: {
        period: { start_date, end_date },
        generated_at: new Date().toISOString(),
        generated_by: generatedByResult.rows[0] || null,
        summary: {
          transaction_count: summary.transaction_count,
          income_count: summary.income_count,
          expense_count: summary.expense_count,
          total_income: totalIncome,
          total_expenses: totalExpenses,
          balance,
          financial_status:
            balance > 0 ? "surplus" : balance < 0 ? "deficit" : "balanced",
          requisition_payment_count: summary.requisition_payment_count,
          requisition_payments: Number(summary.requisition_payments),
        },
        category_breakdown: categoryResult.rows.map((row) => ({
          ...row,
          total: Number(row.total),
        })),
        transactions: transactionsResult.rows.map((row) => ({
          ...row,
          amount: Number(row.amount),
        })),
      },
    });
  } catch (error) {
    console.error("Finance usage report error:", error);
    return res.status(500).json({
      message: "Unable to generate the finance report.",
    });
  }
});

router.get("/categories", async (req, res) => {
  try {
    const includeInactive = req.query.include_inactive === "true";

    const result = await pool.query(
      `SELECT id, name, category_type, is_active
       FROM finance_categories
       ${includeInactive ? "" : "WHERE is_active = TRUE"}
       ORDER BY category_type, name`
    );

    return res.json({ categories: result.rows });
  } catch (error) {
    console.error("Finance categories error:", error);
    return res.status(500).json({
      message: "Unable to retrieve finance categories.",
    });
  }
});

router.post("/categories", async (req, res) => {
  const { name, category_type } = req.body;

  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 100
  ) {
    return res.status(400).json({
      message: "Enter a valid category name of up to 100 characters.",
    });
  }

  if (!["income", "expense"].includes(category_type)) {
    return res.status(400).json({
      message: "Category type must be income or expense.",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `INSERT INTO finance_categories
         (name, category_type, is_active)
       VALUES ($1, $2, TRUE)
       RETURNING id, name, category_type, is_active`,
      [name.trim(), category_type]
    );

    const category = result.rows[0];

    await client.query(
      `INSERT INTO finance_audit_logs
         (user_id, action, entity_type, entity_id, details)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        req.session.member.id,
        "finance_category.created",
        "finance_category",
        category.id,
        JSON.stringify({ category }),
      ]
    );

    await client.query("COMMIT");

    return res.status(201).json({
      message: "Category created successfully.",
      category,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Create finance category error:", error);
    return res.status(500).json({
      message: "Unable to create the category.",
    });
  } finally {
    client.release();
  }
});

router.patch("/categories/:id", async (req, res) => {
  const categoryId = Number(req.params.id);
  const { name, is_active } = req.body;

  if (!Number.isInteger(categoryId) || categoryId < 1) {
    return res.status(400).json({ message: "Invalid category ID." });
  }

  const updates = [];
  const values = [];

  if (name !== undefined) {
    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.trim().length > 100
    ) {
      return res.status(400).json({ message: "Enter a valid category name." });
    }

    values.push(name.trim());
    updates.push(`name = $${values.length}`);
  }

  if (is_active !== undefined) {
    if (typeof is_active !== "boolean") {
      return res.status(400).json({
        message: "Category active status must be true or false.",
      });
    }

    values.push(is_active);
    updates.push(`is_active = $${values.length}`);
  }

  if (updates.length === 0) {
    return res.status(400).json({
      message: "Provide a category name or active status to update.",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    values.push(categoryId);

    const result = await client.query(
      `UPDATE finance_categories
       SET ${updates.join(", ")}
       WHERE id = $${values.length}
       RETURNING id, name, category_type, is_active`,
      values
    );

    if (result.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Category not found." });
    }

    const category = result.rows[0];

    await client.query(
      `INSERT INTO finance_audit_logs
         (user_id, action, entity_type, entity_id, details)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        req.session.member.id,
        "finance_category.updated",
        "finance_category",
        category.id,
        JSON.stringify({ changes: req.body, category }),
      ]
    );

    await client.query("COMMIT");

    return res.json({
      message: "Category updated successfully.",
      category,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Update finance category error:", error);
    return res.status(500).json({
      message: "Unable to update the category.",
    });
  } finally {
    client.release();
  }
});

router.get("/audit-logs", requireAdmin, async (req, res) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 20)
    );
    const offset = (page - 1) * limit;

    const conditions = [];
    const values = [];

    if (req.query.entity_type) {
      values.push(String(req.query.entity_type));
      conditions.push(`a.entity_type = $${values.length}`);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const countResult = await pool.query(
      `SELECT COUNT(*)::integer AS total
       FROM finance_audit_logs a
       ${whereClause}`,
      values
    );

    const result = await pool.query(
      `SELECT
         a.id,
         a.action,
         a.entity_type,
         a.entity_id,
         a.details,
         a.created_at,
         m.full_name AS user_name
       FROM finance_audit_logs a
       LEFT JOIN members m ON m.id = a.user_id
       ${whereClause}
       ORDER BY a.created_at DESC
       LIMIT $${values.length + 1}
       OFFSET $${values.length + 2}`,
      [...values, limit, offset]
    );

    const total = countResult.rows[0].total;

    return res.json({
      logs: result.rows,
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Finance audit logs error:", error);
    return res.status(500).json({
      message: "Unable to retrieve finance audit logs.",
    });
  }
});

export default router;
