import { Router } from "express";
import pool from "../db.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";

const router = Router();

router.use(requireAuth);

function isValidAmount(value) {
  const amount = Number(value);

  return (
    Number.isFinite(amount) &&
    amount > 0 &&
    /^\d+(\.\d{1,2})?$/.test(String(value).trim())
  );
}

async function writeAuditLog(client, userId, action, entityId, details) {
  await client.query(
    `INSERT INTO finance_audit_logs
      (user_id, action, entity_type, entity_id, details, created_at)
     VALUES ($1, $2, 'requisition', $3, $4, NOW())`,
    [userId, action, entityId, details]
  );
}

async function loadOwnPending(client, requisitionId, memberId) {
  const result = await client.query(
    `SELECT *
     FROM requisitions
     WHERE id = $1
       AND requested_by = $2
     FOR UPDATE`,
    [requisitionId, memberId]
  );

  if (result.rows.length === 0) {
    return { error: { status: 404, message: "Requisition not found." } };
  }

  if (result.rows[0].status !== "pending") {
    return {
      error: {
        status: 409,
        message: "Only pending requisitions can be changed.",
      },
    };
  }

  return { requisition: result.rows[0] };
}

router.patch(
  "/:id",
  requirePermission("requisitions.create"),
  async (req, res) => {
    const requisitionId = Number.parseInt(req.params.id, 10);
    const { title, description, amount } = req.body || {};

    if (!Number.isInteger(requisitionId) || requisitionId < 1) {
      return res.status(400).json({
        message: "Invalid requisition ID.",
      });
    }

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
        message:
          "Enter a valid amount greater than zero with up to two decimal places.",
      });
    }

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const { error, requisition } = await loadOwnPending(
        client,
        requisitionId,
        req.session.member.id
      );

      if (error) {
        await client.query("ROLLBACK");

        return res.status(error.status).json({ message: error.message });
      }

      const result = await client.query(
        `UPDATE requisitions
         SET title = $1, description = $2, amount = $3, updated_at = NOW()
         WHERE id = $4
         RETURNING *`,
        [title.trim(), description.trim(), Number(amount), requisitionId]
      );

      await writeAuditLog(
        client,
        req.session.member.id,
        "requisition.updated",
        requisitionId,
        {
          before: {
            title: requisition.title,
            description: requisition.description,
            amount: requisition.amount,
          },
          after: {
            title: result.rows[0].title,
            description: result.rows[0].description,
            amount: result.rows[0].amount,
          },
        }
      );

      await client.query("COMMIT");

      return res.json({
        message: "Requisition updated successfully.",
        requisition: result.rows[0],
      });
    } catch (error) {
      await client.query("ROLLBACK");

      console.error("Requisition update error:", error.message);

      return res.status(500).json({
        message: "Unable to update the requisition.",
      });
    } finally {
      client.release();
    }
  }
);

router.patch(
  "/:id/cancel",
  requirePermission("requisitions.create"),
  async (req, res) => {
    const requisitionId = Number.parseInt(req.params.id, 10);

    if (!Number.isInteger(requisitionId) || requisitionId < 1) {
      return res.status(400).json({
        message: "Invalid requisition ID.",
      });
    }

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const { error } = await loadOwnPending(
        client,
        requisitionId,
        req.session.member.id
      );

      if (error) {
        await client.query("ROLLBACK");

        return res.status(error.status).json({ message: error.message });
      }

      const result = await client.query(
        `UPDATE requisitions
         SET status = 'cancelled', updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [requisitionId]
      );

      await writeAuditLog(
        client,
        req.session.member.id,
        "requisition.cancelled",
        requisitionId,
        { previous_status: "pending", new_status: "cancelled" }
      );

      await client.query("COMMIT");

      return res.json({
        message: "Requisition cancelled successfully.",
        requisition: result.rows[0],
      });
    } catch (error) {
      await client.query("ROLLBACK");

      console.error("Requisition cancel error:", error.message);

      return res.status(500).json({
        message: "Unable to cancel the requisition.",
      });
    } finally {
      client.release();
    }
  }
);

export default router;