
import { Router } from "express";
import pool from "../db.js";
import { requireAdmin } from "../middleware/auth.js";

const router = Router();

router.put("/:memberId/leadership", requireAdmin, async (req, res) => {
  const { memberId } = req.params;
  const { enabled } = req.body;

  if (!/^[1-9]\d*$/.test(memberId)) {
    return res.status(400).json({
      message: "Invalid administrator ID.",
    });
  }

  if (typeof enabled !== "boolean") {
    return res.status(400).json({
      message: "Enabled must be true or false.",
    });
  }

  if (
    enabled === false &&
    Number(memberId) === Number(req.session.member.id)
  ) {
    return res.status(400).json({
      message: "You cannot revoke your own leadership management access.",
    });
  }

  let client;

  try {
    client = await pool.connect();

    await client.query("BEGIN");

    const memberResult = await client.query(
      `SELECT id, full_name, email, role
       FROM members
       WHERE id = $1
       FOR UPDATE`,
      [memberId]
    );

    if (memberResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Administrator account not found.",
      });
    }

    const member = memberResult.rows[0];

    if (member.role !== "admin") {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Leadership management access can only be assigned to administrators.",
      });
    }

    const permissionResult = await client.query(
      `SELECT id
       FROM permissions
       WHERE permission_key = 'leadership.manage'`,
    );

    if (permissionResult.rows.length === 0) {

      await client.query("ROLLBACK");

      return res.status(500).json({
        message: "Leadership management permission is not configured.",
      });
    }

    const permissionId = permissionResult.rows[0].id;

    const existingResult = await client.query(
      `SELECT id
       FROM member_permissions
       WHERE member_id = $1
         AND permission_id = $2`,
      [memberId, permissionId]
    );

    const previouslyEnabled = existingResult.rows.length > 0;

    if (enabled && !previouslyEnabled) {
      await client.query(
        `INSERT INTO member_permissions (
           member_id,
           permission_id,
           assigned_by
         )
         VALUES ($1, $2, $3)`,
        [memberId, permissionId, req.session.member.id]
      );
    }

    if (!enabled && previouslyEnabled) {
      await client.query(
        `DELETE FROM member_permissions
         WHERE member_id = $1
           AND permission_id = $2`,
        [memberId, permissionId]
      );
    }

    if (enabled !== previouslyEnabled) {
      await client.query(
        `INSERT INTO leadership_audit_logs (
           actor_id,
           entity_type,
           entity_id,
           action,
           previous_values,
           new_values
         )
         VALUES ($1, 'admin_permission', $2, $3, $4::jsonb, $5::jsonb)`,
        [
          req.session.member.id,
          memberId,
          enabled ? "permission_granted" : "permission_revoked",
          JSON.stringify({ leadership_manage: previouslyEnabled }),
          JSON.stringify({ leadership_manage: enabled }),
        ]
      );
    }

    await client.query("COMMIT");

    return res.json({
      success: true,
      message: enabled
        ? "Leadership management access granted successfully."
        : "Leadership management access revoked successfully.",
      administrator: {
        id: member.id,
        full_name: member.full_name,
        email: member.email,
        leadership_manage: enabled,
      },
    });
  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Permission rollback error:", rollbackError.message);
      }
    }

    console.error("Leadership permission update error:", error.message);

    return res.status(500).json({
      message: "Unable to update leadership management access.",
    });
  } finally {
    client?.release();
  }
});

export default router;
