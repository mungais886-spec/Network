
import { Router } from "express";
import pool from "../db.js";
import { requireAdmin } from "../middleware/auth.js";

const router = Router();

router.use(requireAdmin);

router.get("/", async (req, res) => {
  try {
    const [treasurerResult, leadersResult] = await Promise.all([
      pool.query(
        `SELECT
           t.id AS assignment_id,
           t.member_id,
           m.full_name,
           m.email,
           t.assigned_at
         FROM finance_treasurer_assignments t
         INNER JOIN members m ON m.id = t.member_id
         WHERE t.is_active = TRUE
         LIMIT 1`
      ),
      pool.query(
        `SELECT
           m.id,
           m.full_name,
           m.email
         FROM members m
         WHERE m.role = 'leader'
         ORDER BY m.full_name ASC`
      ),
    ]);

    return res.status(200).json({
      treasurer: treasurerResult.rows[0] || null,
      eligible_leaders: leadersResult.rows,
    });
  } catch (error) {
    console.error("Treasurer retrieval error:", error.message);

    return res.status(500).json({
      message: "Unable to retrieve treasurer information.",
    });
  }
});

router.put("/", async (req, res) => {
  const memberId = Number(req.body.member_id);

  if (!Number.isInteger(memberId) || memberId < 1) {
    return res.status(400).json({
      message: "Select a valid leader.",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    await client.query(
      "SELECT pg_advisory_xact_lock($1)",
      [721940]
    );

    const leaderResult = await client.query(
      `SELECT id, full_name, email
       FROM members
       WHERE id = $1
         AND role = 'leader'
       FOR UPDATE`,
      [memberId]
    );

    if (leaderResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Only an existing leader can be appointed treasurer.",
      });
    }

    const permissionResult = await client.query(
      `SELECT id
       FROM permissions
       WHERE permission_key = 'finance.manage'
       LIMIT 1`
    );

    if (permissionResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(500).json({
        message: "The finance.manage permission has not been configured.",
      });
    }

    const permissionId = permissionResult.rows[0].id;

    const currentResult = await client.query(
      `SELECT id, member_id
       FROM finance_treasurer_assignments
       WHERE is_active = TRUE
       FOR UPDATE`
    );

    const current = currentResult.rows[0];

    if (current && Number(current.member_id) === memberId) {
      await client.query("COMMIT");

      return res.status(200).json({
        message: "This leader is already the active treasurer.",
        treasurer: {
          ...leaderResult.rows[0],
          assignment_id: current.id,
        },
      });
    }

    if (current) {
      await client.query(
        `UPDATE finance_treasurer_assignments
         SET is_active = FALSE,
             ended_by = $1,
             ended_at = NOW()
         WHERE id = $2`,
        [req.session.member.id, current.id]
      );

      await client.query(
        `DELETE FROM member_permissions
         WHERE member_id = $1
           AND permission_id = $2`,
        [current.member_id, permissionId]
      );

      await client.query(
        `INSERT INTO finance_audit_logs
           (user_id, action, entity_type, entity_id, details)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          req.session.member.id,
          "treasurer.removed",
          "treasurer",
          current.id,
          JSON.stringify({
            removed_treasurer_id: current.member_id,
            reason: "Replaced by another treasurer",
          }),
        ]
      );
    }

    const assignmentResult = await client.query(
      `INSERT INTO finance_treasurer_assignments
         (member_id, assigned_by)
       VALUES ($1, $2)
       RETURNING id, member_id, assigned_at`,
      [memberId, req.session.member.id]
    );

    await client.query(
      `INSERT INTO member_permissions (member_id, permission_id)
       SELECT $1, $2
       WHERE NOT EXISTS (
         SELECT 1
         FROM member_permissions
         WHERE member_id = $1
           AND permission_id = $2
       )`,
      [memberId, permissionId]
    );

    await client.query(
      `INSERT INTO finance_audit_logs
         (user_id, action, entity_type, entity_id, details)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        req.session.member.id,
        "treasurer.assigned",
        "treasurer",
        assignmentResult.rows[0].id,
        JSON.stringify({
          previous_treasurer_id: current?.member_id || null,
          new_treasurer_id: memberId,
        }),
      ]
    );

    await client.query("COMMIT");

    return res.status(200).json({
      message: current
        ? "Treasurer replaced successfully."
        : "Treasurer appointed successfully.",
      treasurer: {
        ...leaderResult.rows[0],
        assignment_id: assignmentResult.rows[0].id,
        assigned_at: assignmentResult.rows[0].assigned_at,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Treasurer assignment error:", error.message);

    return res.status(500).json({
      message: "Unable to appoint or replace the treasurer.",
    });
  } finally {
    client.release();
  }
});

router.delete("/", async (req, res) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    await client.query(
      "SELECT pg_advisory_xact_lock($1)",
      [721940]
    );

    const currentResult = await client.query(
      `SELECT id, member_id
       FROM finance_treasurer_assignments
       WHERE is_active = TRUE
       FOR UPDATE`
    );

    if (currentResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "There is no active treasurer to remove.",
      });
    }

    const current = currentResult.rows[0];

    const permissionResult = await client.query(
      `SELECT id
       FROM permissions
       WHERE permission_key = 'finance.manage'
       LIMIT 1`
    );

    await client.query(
      `UPDATE finance_treasurer_assignments
       SET is_active = FALSE,
           ended_by = $1,
           ended_at = NOW()
       WHERE id = $2`,
      [req.session.member.id, current.id]
    );

    if (permissionResult.rows.length > 0) {
      await client.query(
        `DELETE FROM member_permissions
         WHERE member_id = $1
           AND permission_id = $2`,
        [current.member_id, permissionResult.rows[0].id]
      );
    }

    await client.query(
      `INSERT INTO finance_audit_logs
         (user_id, action, entity_type, entity_id, details)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        req.session.member.id,
        "treasurer.removed",
        "treasurer",
        current.id,
        JSON.stringify({
          removed_treasurer_id: current.member_id,
        }),
      ]
    );

    await client.query("COMMIT");

    return res.status(200).json({
      message: "Treasurer removed successfully.",
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Treasurer removal error:", error.message);

    return res.status(500).json({
      message: "Unable to remove the treasurer.",
    });
  } finally {
    client.release();
  }
});

export default router;
