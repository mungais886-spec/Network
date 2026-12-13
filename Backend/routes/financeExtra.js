import { Router } from "express";
import pool from "../db.js";
import { requireFinanceManager } from "../middleware/financeAccess.js";

const router = Router();

router.use(requireFinanceManager);

const AUDIT_ENTITY_TYPES = [
  "requisition",
  "transaction",
  "finance_transaction",
  "finance_category",
  "treasurer",
];

function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

async function writeAuditLog(client, userId, action, entityId, details) {
  await client.query(
    `INSERT INTO finance_audit_logs
      (user_id, action, entity_type, entity_id, details, created_at)
     VALUES ($1, $2, 'finance_category', $3, $4, NOW())`,
    [userId, action, entityId, details]
  );
}

router.get("/categories", async (req, res) => {
  try {
    const { kind, include_inactive: includeInactive } = req.query;
    const conditions = [];
    const values = [];

    if (kind) {
      if (!["income", "expense"].includes(kind)) {
        return res.status(400).json({
          message: "Invalid category type.",
        });
      }

      values.push(kind);
      conditions.push(`category_type = $${values.length}`);
    }

    if (includeInactive !== "true") {
      conditions.push("is_active = TRUE");
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const result = await pool.query(
      `SELECT id, name, category_type, is_active
       FROM finance_categories
       ${whereClause}
       ORDER BY category_type, name`,
      values
    );

    return res.json({ categories: result.rows });
  } catch (error) {
    console.error("Fetch categories error:", error.message);

    return res.status(500).json({
      message: "Unable to fetch categories.",
    });
  }
});

router.post("/categories", async (req, res) => {
  const name =
    typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const categoryType = req.body?.category_type;

  if (!name || name.length > 100) {
    return res.status(400).json({
      message: "Enter a category name of up to 100 characters.",
    });
  }

  if (!["income", "expense"].includes(categoryType)) {
    return res.status(400).json({
      message: "Category type must be income or expense.",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `INSERT INTO finance_categories (name, category_type, is_active)
       VALUES ($1, $2, TRUE)
       RETURNING id, name, category_type, is_active`,
      [name, categoryType]
    );

    const category = result.rows[0];

    await writeAuditLog(
      client,
      req.session.member.id,
      "category.created",
      category.id,
      category
    );

    await client.query("COMMIT");

    return res.status(201).json({
      message: "Category created successfully.",
      category,
    });
  } catch (error) {
    await client.query("ROLLBACK");

    if (error.code === "23505") {
      return res.status(409).json({
        message: "A category with that name already exists.",
      });
    }

    console.error("Create category error:", error.message);

    return res.status(500).json({
      message: "Unable to create the category.",
    });
  } finally {
    client.release();
  }
});

router.patch("/categories/:id", async (req, res) => {
  const categoryId = Number.parseInt(req.params.id, 10);

  if (!Number.isInteger(categoryId) || categoryId < 1) {
    return res.status(400).json({
      message: "Invalid category ID.",
    });
  }

  const hasName = req.body?.name !== undefined;
  const hasActive = req.body?.is_active !== undefined;

  if (!hasName && !hasActive) {
    return res.status(400).json({
      message: "Provide a name or an active status to update.",
    });
  }

  let name = null;

  if (hasName) {
    name =
      typeof req.body.name === "string" ? req.body.name.trim() : "";

    if (!name || name.length > 100) {
      return res.status(400).json({
        message: "Enter a category name of up to 100 characters.",
      });
    }
  }

  if (hasActive && typeof req.body.is_active !== "boolean") {
    return res.status(400).json({
      message: "Active status must be true or false.",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existingResult = await client.query(
      `SELECT id, name, category_type, is_active
       FROM finance_categories
       WHERE id = $1
       FOR UPDATE`,
      [categoryId]
    );

    if (existingResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Category not found.",
      });
    }

    const existing = existingResult.rows[0];

    const result = await client.query(
      `UPDATE finance_categories
       SET name = $1, is_active = $2
       WHERE id = $3
       RETURNING id, name, category_type, is_active`,
      [
        hasName ? name : existing.name,
        hasActive ? req.body.is_active : existing.is_active,
        categoryId,
      ]
    );

    const category = result.rows[0];

    await writeAuditLog(
      client,
      req.session.member.id,
      "category.updated",
      categoryId,
      { before: existing, after: category }
    );

    await client.query("COMMIT");

    return res.json({
      message: "Category updated successfully.",
      category,
    });
  } catch (error) {
    await client.query("ROLLBACK");

    if (error.code === "23505") {
      return res.status(409).json({
        message: "A category with that name already exists.",
      });
    }

    console.error("Update category error:", error.message);

    return res.status(500).json({
      message: "Unable to update the category.",
    });
  } finally {
    client.release();
  }
});

router.get("/reports/summary", async (req, res) => {
  const { start_date: startDate, end_date: endDate } = req.query;

  if (startDate !== undefined && !isValidDate(startDate)) {
    return res.status(400).json({
      message: "Invalid start date.",
    });
  }

  if (endDate !== undefined && !isValidDate(endDate)) {
    return res.status(400).json({
      message: "Invalid end date.",
    });
  }

  const today = new Date().toISOString().slice(0, 10);
  const rangeStart = startDate || `${today.slice(0, 8)}01`;
  const rangeEnd = endDate || today;

  if (rangeStart > rangeEnd) {
    return res.status(400).json({
      message: "Start date cannot be after end date.",
    });
  }

  try {
    const [categoryResult, requisitionResult] = await Promise.all([
      pool.query(
        `SELECT
           fc.id AS category_id,
           fc.name AS category_name,
           ft.kind,
           COALESCE(SUM(ft.amount), 0) AS total,
           COUNT(*)::int AS transaction_count
         FROM finance_transactions ft
         INNER JOIN finance_categories fc
           ON fc.id = ft.category_id
         WHERE ft.transaction_date >= $1
           AND ft.transaction_date <= $2
         GROUP BY fc.id, fc.name, ft.kind
         ORDER BY ft.kind, total DESC`,
        [rangeStart, rangeEnd]
      ),
      pool.query(
        `SELECT
           status,
           COUNT(*)::int AS count,
           COALESCE(SUM(amount), 0) AS total
         FROM requisitions
         GROUP BY status`
      ),
    ]);

    const categories = categoryResult.rows.map((row) => ({
      category_id: row.category_id,
      category_name: row.category_name,
      kind: row.kind,
      total: Number(row.total),
      transaction_count: row.transaction_count,
    }));

    const totalIncome = categories
      .filter((row) => row.kind === "income")
      .reduce((sum, row) => sum + row.total, 0);

    const totalExpenses = categories
      .filter((row) => row.kind === "expense")
      .reduce((sum, row) => sum + row.total, 0);

    return res.json({
      range: { start_date: rangeStart, end_date: rangeEnd },
      totals: {
        income: totalIncome,
        expenses: totalExpenses,
        balance: totalIncome - totalExpenses,
      },
      by_category: categories,
      requisitions: requisitionResult.rows.map((row) => ({
        status: row.status,
        count: row.count,
        total: Number(row.total),
      })),
    });
  } catch (error) {
    console.error("Finance summary error:", error.message);

    return res.status(500).json({
      message: "Unable to generate the financial summary.",
    });
  }
});

router.get("/audit-logs", async (req, res) => {
  try {
    const conditions = [];
    const values = [];

    if (req.query.entity_type) {
      if (!AUDIT_ENTITY_TYPES.includes(req.query.entity_type)) {
        return res.status(400).json({
          message: "Invalid entity type.",
        });
      }

      values.push(req.query.entity_type);
      conditions.push(`a.entity_type = $${values.length}`);
    }

    if (req.query.entity_id) {
      const entityId = Number.parseInt(req.query.entity_id, 10);

      if (!Number.isInteger(entityId) || entityId < 1) {
        return res.status(400).json({
          message: "Invalid entity ID.",
        });
      }

      values.push(entityId);
      conditions.push(`a.entity_id = $${values.length}`);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 20)
    );
    const offset = (page - 1) * limit;

    const countResult = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM finance_audit_logs a
       ${whereClause}`,
      values
    );

    const total = countResult.rows[0].total;

    const result = await pool.query(
      `SELECT a.*, m.full_name AS user_name
       FROM finance_audit_logs a
       LEFT JOIN members m
         ON m.id = a.user_id
       ${whereClause}
       ORDER BY a.created_at DESC, a.id DESC
       LIMIT $${values.length + 1}
       OFFSET $${values.length + 2}`,
      [...values, limit, offset]
    );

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
    console.error("Audit log fetch error:", error.message);

    return res.status(500).json({
      message: "Unable to fetch the audit log.",
    });
  }
});

export default router;