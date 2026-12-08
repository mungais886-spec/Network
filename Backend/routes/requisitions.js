
import { Router } from "express";
import pool from "../db.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";

const router = Router();

const VALID_STATUSES = ["pending", "approved", "rejected", "paid"];

function isValidAmount(value) {
  const amount = Number(value);

  return (
    Number.isFinite(amount) &&
    amount > 0 &&
    /^\d+(\.\d{1,2})?$/.test(String(value).trim())
  );
}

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

async function writeAuditLog(
  client,
  userId,
  action,
  entityType,
  entityId,
  details = {}
) {
  await client.query(
    `INSERT INTO finance_audit_logs
      (user_id, action, entity_type, entity_id, details, created_at)
     VALUES ($1, $2, $3, $4, $5, NOW())`,
    [userId, action, entityType, entityId, details]
  );
}

async function getRequisitionAccess(userId) {
  const result = await pool.query(
    `SELECT
       m.role,
       COALESCE(
         ARRAY_AGG(p.permission_key)
           FILTER (WHERE p.permission_key IS NOT NULL),
         ARRAY[]::varchar[]
       ) AS permissions
     FROM members m
     LEFT JOIN member_permissions mp
       ON mp.member_id = m.id
     LEFT JOIN permissions p
       ON p.id = mp.permission_id
     WHERE m.id = $1
     GROUP BY m.id, m.role`,
    [userId]
  );

  if (result.rows.length === 0) {
    return null;
  }

  const { role, permissions } = result.rows[0];

  return {
    role,
    isAdmin: role === "admin",
    canManageFinance: role === "admin" || permissions.includes("finance.manage"),
    canViewOwn:
      role === "leader" && permissions.includes("requisitions.view"),
  };
}

router.use(requireAuth);

router.post(
  "/",
  requirePermission("requisitions.create"),
  async (req, res) => {
    const { title, description, amount } = req.body;

    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.trim().length > 150
    ) {
      return res.status(400).json({
        message: "Enter a valid requisition title of up to 150 characters.",
      });
    }

    if (
      typeof description !== "string" ||
      !description.trim() ||
      description.trim().length > 2000
    ) {
      return res.status(400).json({
        message: "Enter a valid description of up to 2000 characters.",
      });
    }

    if (!isValidAmount(amount)) {
      return res.status(400).json({
        message: "Enter a valid amount greater than zero with up to two decimal places.",
      });
    }

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const result = await client.query(
        `INSERT INTO requisitions
          (requested_by, title, description, amount, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, 'pending', NOW(), NOW())
         RETURNING *`,
        [
          req.session.member.id,
          title.trim(),
          description.trim(),
          Number(amount),
        ]
      );

      const requisition = result.rows[0];

      await writeAuditLog(
        client,
        req.session.member.id,
        "requisition.created",
        "requisition",
        requisition.id,
        {
          title: requisition.title,
          amount: requisition.amount,
          status: requisition.status,
        }
      );

      await client.query("COMMIT");

      return res.status(201).json({
        message: "Requisition submitted successfully.",
        requisition,
      });
    } catch (error) {
      await client.query("ROLLBACK");

      console.error("Requisition submission error:", error.message);

      return res.status(500).json({
        message: "Unable to submit the requisition.",
      });
    } finally {
      client.release();
    }
  }
);

router.get("/", async (req, res) => {
  try {
    const access = await getRequisitionAccess(req.session.member.id);

    if (!access) {
      return res.status(401).json({
        message: "Account not found.",
      });
    }

    if (!access.canManageFinance && !access.canViewOwn) {
      return res.status(403).json({
        message: "You do not have permission to view requisitions.",
      });
    }

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 20)
    );
    const offset = (page - 1) * limit;

    const conditions = [];
    const values = [];

    if (!access.canManageFinance) {
      values.push(req.session.member.id);
      conditions.push(`r.requested_by = $${values.length}`);
    }

    if (req.query.status) {
      if (!VALID_STATUSES.includes(req.query.status)) {
        return res.status(400).json({
          message: "Invalid requisition status.",
        });
      }

      values.push(req.query.status);
      conditions.push(`r.status = $${values.length}`);
    }

    if (req.query.search) {
      const search = String(req.query.search).trim();

      if (search.length > 100) {
        return res.status(400).json({
          message: "Search text is too long.",
        });
      }

      values.push(`%${search}%`);
      conditions.push(
        `(r.title ILIKE $${values.length} OR r.description ILIKE $${values.length})`
      );
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const countResult = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM requisitions r
       ${whereClause}`,
      values
    );

    const total = countResult.rows[0].total;

    const dataValues = [...values, limit, offset];

    const result = await pool.query(
      `SELECT
         r.*,
         requester.full_name AS requester_name,
         requester.email AS requester_email,
         reviewer.full_name AS reviewer_name
       FROM requisitions r
       INNER JOIN members requester
         ON requester.id = r.requested_by
       LEFT JOIN members reviewer
         ON reviewer.id = r.reviewed_by
       ${whereClause}
       ORDER BY
         CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END,
         r.created_at DESC
       LIMIT $${dataValues.length - 1}
       OFFSET $${dataValues.length}`,
      dataValues
    );

    return res.json({
      requisitions: result.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      access: {
        canManageFinance: access.canManageFinance,
        canViewOwn: access.canViewOwn,
      },
    });
  } catch (error) {
    console.error("Fetch requisitions error:", error.message);

    return res.status(500).json({
      message: "Unable to fetch requisitions.",
    });
  }
});

router.get("/:id", async (req, res) => {
  const requisitionId = Number.parseInt(req.params.id, 10);

  if (!Number.isInteger(requisitionId) || requisitionId < 1) {
    return res.status(400).json({
      message: "Invalid requisition ID.",
    });
  }

  try {
    const access = await getRequisitionAccess(req.session.member.id);

    if (!access) {
      return res.status(401).json({
        message: "Account not found.",
      });
    }

    if (!access.canManageFinance && !access.canViewOwn) {
      return res.status(403).json({
        message: "You do not have permission to view requisitions.",
      });
    }

    const values = [requisitionId];
    let ownershipCondition = "";

    if (!access.canManageFinance) {
      values.push(req.session.member.id);
      ownershipCondition = "AND r.requested_by = $2";
    }

    const result = await pool.query(
      `SELECT
         r.*,
         requester.full_name AS requester_name,
         requester.email AS requester_email,
         reviewer.full_name AS reviewer_name
       FROM requisitions r
       INNER JOIN members requester
         ON requester.id = r.requested_by
       LEFT JOIN members reviewer
         ON reviewer.id = r.reviewed_by
       WHERE r.id = $1
       ${ownershipCondition}`,
      values
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Requisition not found.",
      });
    }

    return res.json({
      requisition: result.rows[0],
    });
  } catch (error) {
    console.error("Fetch requisition error:", error.message);

    return res.status(500).json({
      message: "Unable to fetch the requisition.",
    });
  }
});

router.patch(
  "/:id/review",
  requirePermission("finance.manage"),
  async (req, res) => {
    const requisitionId = Number.parseInt(req.params.id, 10);
    const { status, review_comment } = req.body;

    if (!Number.isInteger(requisitionId) || requisitionId < 1) {
      return res.status(400).json({
        message: "Invalid requisition ID.",
      });
    }

    if (!["approved", "rejected"].includes(status)) {
      return res.status(400).json({
        message: "Choose either approved or rejected.",
      });
    }

    if (
      review_comment !== undefined &&
      (typeof review_comment !== "string" || review_comment.length > 2000)
    ) {
      return res.status(400).json({
        message: "The review comment must not exceed 2000 characters.",
      });
    }

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const existingResult = await client.query(
        `SELECT *
         FROM requisitions
         WHERE id = $1
         FOR UPDATE`,
        [requisitionId]
      );

      if (existingResult.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          message: "Requisition not found.",
        });
      }

      const existing = existingResult.rows[0];

      if (existing.requested_by === req.session.member.id) {
        await client.query("ROLLBACK");

        return res.status(403).json({
          message: "You cannot review your own requisition.",
        });
      }

      if (existing.status !== "pending") {
        await client.query("ROLLBACK");

        return res.status(409).json({
          message: "Only pending requisitions can be reviewed.",
        });
      }

      const comment = review_comment?.trim() || null;

      const result = await client.query(
        `UPDATE requisitions
         SET
           status = $1,
           reviewed_by = $2,
           reviewed_at = NOW(),
           review_comment = $3,
           updated_at = NOW()
         WHERE id = $4
         RETURNING *`,
        [status, req.session.member.id, comment, requisitionId]
      );

      await writeAuditLog(
        client,
        req.session.member.id,
        `requisition.${status}`,
        "requisition",
        requisitionId,
        {
          previous_status: existing.status,
          new_status: status,
          review_comment: comment,
        }
      );

      await client.query("COMMIT");

      return res.json({
        message: `Requisition ${status} successfully.`,
        requisition: result.rows[0],
      });
    } catch (error) {
      await client.query("ROLLBACK");

      console.error("Requisition review error:", error.message);

      return res.status(500).json({
        message: "Unable to review the requisition.",
      });
    } finally {
      client.release();
    }
  }
);

router.patch(
  "/:id/pay",
  requirePermission("finance.manage"),
  async (req, res) => {
    const requisitionId = Number.parseInt(req.params.id, 10);
    const categoryId = Number.parseInt(req.body.category_id, 10);
    const { reference, transaction_date } = req.body;

    if (!Number.isInteger(requisitionId) || requisitionId < 1) {
      return res.status(400).json({
        message: "Invalid requisition ID.",
      });
    }

    if (!Number.isInteger(categoryId) || categoryId < 1) {
      return res.status(400).json({
        message: "Select a valid expense category.",
      });
    }

    if (
      reference !== undefined &&
      (typeof reference !== "string" || reference.trim().length > 100)
    ) {
      return res.status(400).json({
        message: "The payment reference must not exceed 100 characters.",
      });
    }

    if (
      transaction_date !== undefined &&
      !isValidDate(transaction_date)
    ) {
      return res.status(400).json({
        message: "Enter a valid transaction date in YYYY-MM-DD format.",
      });
    }

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const requisitionResult = await client.query(
        `SELECT *
         FROM requisitions
         WHERE id = $1
         FOR UPDATE`,
        [requisitionId]
      );

      if (requisitionResult.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          message: "Requisition not found.",
        });
      }

      const requisition = requisitionResult.rows[0];

      if (requisition.status !== "approved") {
        await client.query("ROLLBACK");

        return res.status(409).json({
          message: "Only approved requisitions can be paid.",
        });
      }

      const existingTransaction = await client.query(
        `SELECT id
         FROM finance_transactions
         WHERE requisition_id = $1
         LIMIT 1`,
        [requisitionId]
      );

      if (existingTransaction.rows.length > 0) {
        await client.query("ROLLBACK");

        return res.status(409).json({
          message: "A payment transaction already exists for this requisition.",
        });
      }

      const categoryResult = await client.query(
        `SELECT id, name
         FROM finance_categories
         WHERE id = $1
           AND category_type = 'expense'
           AND is_active = TRUE`,
        [categoryId]
      );

      if (categoryResult.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(400).json({
          message: "The selected expense category is invalid or inactive.",
        });
      }

      const category = categoryResult.rows[0];

      const transactionResult = await client.query(
        `INSERT INTO finance_transactions
          (
            kind,
            category_id,
            amount,
            description,
            reference,
            transaction_date,
            requisition_id,
            recorded_by,
            created_at
          )
         VALUES (
            'expense',
            $1,
            $2,
            $3,
            $4,
            COALESCE($5::date, CURRENT_DATE),
            $6,
            $7,
            NOW()
         )
         RETURNING *`,
        [
          category.id,
          requisition.amount,
          `Requisition payment: ${requisition.title}`,
          reference?.trim() || null,
          transaction_date || null,
          requisitionId,
          req.session.member.id,
        ]
      );

      const updateResult = await client.query(
        `UPDATE requisitions
         SET
           status = 'paid',
           updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [requisitionId]
      );

      await writeAuditLog(
        client,
        req.session.member.id,
        "requisition.paid",
        "requisition",
        requisitionId,
        {
          amount: requisition.amount,
          category_id: category.id,
          category_name: category.name,
          transaction_id: transactionResult.rows[0].id,
          reference: reference?.trim() || null,
        }
      );

      await writeAuditLog(
        client,
        req.session.member.id,
        "finance_transaction.created",
        "finance_transaction",
        transactionResult.rows[0].id,
        {
          kind: "expense",
          requisition_id: requisitionId,
          amount: requisition.amount,
          category_id: category.id,
        }
      );

      await client.query("COMMIT");

      return res.json({
        message: "Requisition payment recorded successfully.",
        requisition: updateResult.rows[0],
        transaction: transactionResult.rows[0],
      });
    } catch (error) {
      await client.query("ROLLBACK");

      console.error("Requisition payment error:", error.message);

      return res.status(500).json({
        message: "Unable to record the requisition payment.",
      });
    } finally {
      client.release();
    }
  }
);

router.get("/:id/history", async (req, res) => {
  const requisitionId = Number.parseInt(req.params.id, 10);

  if (!Number.isInteger(requisitionId) || requisitionId < 1) {
    return res.status(400).json({
      message: "Invalid requisition ID.",
    });
  }

  try {
    const access = await getRequisitionAccess(req.session.member.id);

    if (!access) {
      return res.status(401).json({
        message: "Account not found.",
      });
    }

    if (!access.canManageFinance && !access.canViewOwn) {
      return res.status(403).json({
        message: "You do not have permission to view requisition history.",
      });
    }

    const requisitionResult = await pool.query(
      `SELECT id, requested_by
       FROM requisitions
       WHERE id = $1`,
      [requisitionId]
    );

    if (
      requisitionResult.rows.length === 0 ||
      (!access.canManageFinance &&
        requisitionResult.rows[0].requested_by !== req.session.member.id)
    ) {
      return res.status(404).json({
        message: "Requisition not found.",
      });
    }

    const result = await pool.query(
      `SELECT
         a.*,
         m.full_name AS user_name
       FROM finance_audit_logs a
       LEFT JOIN members m
         ON m.id = a.user_id
       WHERE a.entity_type = 'requisition'
         AND a.entity_id = $1
       ORDER BY a.created_at DESC`,
      [requisitionId]
    );

    return res.json({
      history: result.rows,
    });
  } catch (error) {
    console.error("Requisition history error:", error.message);

    return res.status(500).json({
      message: "Unable to fetch requisition history.",
    });
  }
});

export default router;
