import { Router } from "express";
import multer from "multer";
import pool from "../db.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (req, file, callback) => {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.mimetype)) {
      return callback(
        new Error("Only JPEG, PNG and WebP images are allowed.")
      );
    }

    callback(null, true);
  },
});

const isValidDate = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
};

const isId = (value) => /^[1-9]\d*$/.test(String(value));

const requireActiveLeader = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT 1
       FROM leadership_appointments la
       INNER JOIN spiritual_years sy
         ON sy.id = la.spiritual_year_id
       WHERE la.member_id = $1
         AND la.approval_status = 'approved'
         AND la.ended_at IS NULL
         AND sy.status = 'active'
       LIMIT 1`,
      [req.session.member.id]
    );

    if (result.rows.length === 0) {
      return res.status(403).json({
        message: "Only approved active leaders can access member records.",
      });
    }

    return next();
  } catch (error) {
    console.error("Active leader verification error:", error.message);

    return res.status(500).json({
      message: "Unable to verify leadership access.",
    });
  }
};

const writeAudit = async (
  client,
  actorId,
  entityType,
  entityId,
  action,
  previousValues = null,
  newValues = null
) => {
  await client.query(
    `INSERT INTO leadership_audit_logs (
       actor_id,
       entity_type,
       entity_id,
       action,
       previous_values,
       new_values
     )
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      actorId,
      entityType,
      entityId,
      action,
      previousValues ? JSON.stringify(previousValues) : null,
      newValues ? JSON.stringify(newValues) : null,
    ]
  );
};

router.get("/positions", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         id,
         position_key,
         position_name,
         responsibilities,
         display_order
       FROM leadership_positions
       ORDER BY display_order`
    );

    return res.json({
      positions: result.rows,
    });
  } catch (error) {
    console.error("Leadership positions error:", error.message);

    return res.status(500).json({
      message: "Unable to retrieve leadership positions.",
    });
  }
});

router.get(
  "/members",
  requireAuth,
  requireActiveLeader,
  async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT
           full_name,
           phone
         FROM members
         ORDER BY full_name ASC`
      );

      return res.json({
        members: result.rows,
        total: result.rows.length,
      });
    } catch (error) {
      console.error("Leader members list error:", error.message);

      return res.status(500).json({
        message: "Unable to retrieve members.",
      });
    }
  }
);

router.get("/my-dashboard", requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         la.id AS appointment_id,
         la.member_id,
         la.approval_status,
         la.appointed_at,
         la.responsibilities_snapshot AS responsibilities,
         lp.id AS position_id,
         lp.position_key,
         lp.position_name,
         sy.id AS spiritual_year_id,
         sy.year_name,
         sy.start_date,
         sy.end_date
       FROM leadership_appointments la
       JOIN leadership_positions lp
         ON lp.id = la.position_id
       JOIN spiritual_years sy
         ON sy.id = la.spiritual_year_id
       WHERE la.member_id = $1
         AND la.approval_status = 'approved'
         AND la.ended_at IS NULL
         AND sy.status = 'active'
       ORDER BY la.appointed_at DESC
       LIMIT 1`,
      [req.session.member.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message:
          "You do not have an approved appointment in the active spiritual year.",
      });
    }

    const appointment = result.rows[0];

    return res.json({
      leadership: {
        appointment_id: appointment.appointment_id,
        member_id: appointment.member_id,
        approval_status: appointment.approval_status,
        appointed_at: appointment.appointed_at,
        position: {
          id: appointment.position_id,
          key: appointment.position_key,
          name: appointment.position_name,
          responsibilities: appointment.responsibilities,
        },
        spiritual_year: {
          id: appointment.spiritual_year_id,
          name: appointment.year_name,
          start_date: appointment.start_date,
          end_date: appointment.end_date,
        },
      },
    });
  } catch (error) {
    console.error("Leader dashboard error:", error.message);

    return res.status(500).json({
      message: "Unable to retrieve your leadership dashboard.",
    });
  }
});

router.get("/current", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         sy.id AS spiritual_year_id,
         sy.year_name,
         sy.start_date,
         sy.end_date,
         lp.id AS position_id,
         lp.position_key,
         lp.position_name,
         lp.responsibilities,
         lp.display_order,
         CASE
           WHEN la.id IS NULL THEN NULL
           WHEN la.approval_status = 'approved' THEN la.id
           ELSE NULL
         END AS appointment_id,
         CASE
           WHEN la.approval_status = 'approved' THEN m.full_name
           ELSE NULL
         END AS leader_name,
         CASE
           WHEN la.id IS NULL THEN 'vacant'
           WHEN la.approval_status = 'approved' THEN 'published'
           ELSE 'unpublished'
         END AS publication_status,
         CASE
           WHEN la.approval_status = 'approved'
           THEN la.leadership_photo_data IS NOT NULL
           ELSE FALSE
         END AS has_photo
       FROM leadership_positions lp
       LEFT JOIN spiritual_years sy
         ON sy.status = 'active'
       LEFT JOIN leadership_appointments la
         ON la.position_id = lp.id
         AND la.spiritual_year_id = sy.id
         AND la.ended_at IS NULL
       LEFT JOIN members m
         ON m.id = la.member_id
       ORDER BY lp.display_order`
    );

    const firstRow = result.rows[0];

    return res.json({
      spiritual_year: firstRow?.spiritual_year_id
        ? {
            id: firstRow.spiritual_year_id,
            year_name: firstRow.year_name,
            start_date: firstRow.start_date,
            end_date: firstRow.end_date,
          }
        : null,
      positions: result.rows.map((row) => ({
        position_id: row.position_id,
        position_key: row.position_key,
        position_name: row.position_name,
        responsibilities: row.responsibilities,
        display_order: row.display_order,
        appointment_id: row.appointment_id,
        leader_name: row.leader_name,
        publication_status: row.publication_status,
        has_photo: row.has_photo,
        photo_url:
          row.appointment_id && row.has_photo
            ? `/api/leadership/appointments/${row.appointment_id}/photo`
            : null,
      })),
    });
  } catch (error) {
    console.error("Current leadership error:", error.message);

    return res.status(500).json({
      message: "Unable to retrieve current leadership.",
    });
  }
});

router.get(
  "/years",
  requirePermission("leadership.manage"),
  async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT
           sy.id,
           sy.year_name,
           sy.start_date,
           sy.end_date,
           sy.status,
           sy.closed_at,
           sy.created_at,
           COUNT(la.id)::INTEGER AS appointment_count
         FROM spiritual_years sy
         LEFT JOIN leadership_appointments la
           ON la.spiritual_year_id = sy.id
         GROUP BY sy.id
         ORDER BY sy.start_date DESC`
      );

      return res.json({
        years: result.rows,
      });
    } catch (error) {
      console.error("Leadership years error:", error.message);

      return res.status(500).json({
        message: "Unable to retrieve spiritual years.",
      });
    }
  }
);

router.post(
  "/years",
  requirePermission("leadership.manage"),
  async (req, res) => {
    const { year_name, start_date, end_date } = req.body;

    if (
      typeof year_name !== "string" ||
      !year_name.trim() ||
      year_name.trim().length > 20
    ) {
      return res.status(400).json({
        message: "Enter a valid spiritual year name.",
      });
    }

    if (!isValidDate(start_date) || !isValidDate(end_date)) {
      return res.status(400).json({
        message: "Enter valid start and end dates.",
      });
    }

    if (end_date <= start_date) {
      return res.status(400).json({
        message: "The end date must be after the start date.",
      });
    }

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const result = await client.query(
        `INSERT INTO spiritual_years (
           year_name,
           start_date,
           end_date,
           created_by
         )
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [
          year_name.trim(),
          start_date,
          end_date,
          req.session.member.id,
        ]
      );

      const year = result.rows[0];

      await writeAudit(
        client,
        req.session.member.id,
        "spiritual_year",
        year.id,
        "created",
        null,
        year
      );

      await client.query("COMMIT");

      return res.status(201).json({
        message: "Spiritual year created successfully.",
        year,
      });
    } catch (error) {
      await client.query("ROLLBACK");

      if (error.code === "23505") {
        return res.status(409).json({
          message: "A spiritual year with that name already exists.",
        });
      }

      console.error("Create spiritual year error:", error.message);

      return res.status(500).json({
        message: "Unable to create spiritual year.",
      });
    } finally {
      client.release();
    }
  }
);

router.post(
  "/years/:id/activate",
  requirePermission("leadership.manage"),
  async (req, res) => {
    const { id } = req.params;

    if (!isId(id)) {
      return res.status(400).json({
        message: "Invalid spiritual year ID.",
      });
    }

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const targetResult = await client.query(
        `SELECT *
         FROM spiritual_years
         WHERE id = $1
         FOR UPDATE`,
        [id]
      );

      if (targetResult.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          message: "Spiritual year not found.",
        });
      }

      const targetYear = targetResult.rows[0];

      if (targetYear.status === "closed") {
        await client.query("ROLLBACK");

        return res.status(400).json({
          message: "A closed spiritual year cannot be activated again.",
        });
      }

      if (targetYear.status === "active") {
        await client.query("COMMIT");

        return res.json({
          message: "This spiritual year is already active.",
          year: targetYear,
        });
      }

      const activeResult = await client.query(
        `SELECT *
         FROM spiritual_years
         WHERE status = 'active'
         FOR UPDATE`
      );

      if (activeResult.rows.length > 0) {
        const previousYear = activeResult.rows[0];

        const endedAppointments = await client.query(
          `UPDATE leadership_appointments
           SET
             ended_at = NOW(),
             end_reason = 'Spiritual year closed',
             updated_at = NOW()
           WHERE spiritual_year_id = $1
             AND ended_at IS NULL
           RETURNING *`,
          [previousYear.id]
        );

        for (const appointment of endedAppointments.rows) {
          await writeAudit(
            client,
            req.session.member.id,
            "leadership_appointment",
            appointment.id,
            "ended",
            {
              ended_at: null,
              end_reason: null,
            },
            {
              ended_at: appointment.ended_at,
              end_reason: appointment.end_reason,
            }
          );
        }

        await client.query(
          `UPDATE spiritual_years
           SET
             status = 'closed',
             closed_at = NOW(),
             updated_at = NOW()
           WHERE id = $1`,
          [previousYear.id]
        );

        await writeAudit(
          client,
          req.session.member.id,
          "spiritual_year",
          previousYear.id,
          "closed",
          previousYear,
          {
            ...previousYear,
            status: "closed",
          }
        );
      }

      const activatedResult = await client.query(
        `UPDATE spiritual_years
         SET
           status = 'active',
           closed_at = NULL,
           updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [id]
      );

      const activatedYear = activatedResult.rows[0];

      await writeAudit(
        client,
        req.session.member.id,
        "spiritual_year",
        activatedYear.id,
        "activated",
        targetYear,
        activatedYear
      );

      await client.query("COMMIT");

      return res.json({
        message: "Spiritual year activated successfully.",
        year: activatedYear,
      });
    } catch (error) {
      await client.query("ROLLBACK");

      console.error("Activate spiritual year error:", error.message);

      return res.status(500).json({
        message: "Unable to activate spiritual year.",
      });
    } finally {
      client.release();
    }
  }
);

router.get("/profiles/:appointmentId", async (req, res) => {
  const { appointmentId } = req.params;

  if (!isId(appointmentId)) {
    return res.status(400).json({
      message: "Invalid appointment ID.",
    });
  }

  try {
    const result = await pool.query(
      `SELECT
         la.id AS appointment_id,
         m.full_name AS leader_name,
         lp.position_key,
         lp.position_name,
         la.responsibilities_snapshot AS responsibilities,
         sy.id AS spiritual_year_id,
         sy.year_name,
         sy.start_date AS spiritual_year_start,
         sy.end_date AS spiritual_year_end,
         la.appointed_at,
         la.ended_at,
         la.leadership_photo_data IS NOT NULL AS has_photo
       FROM leadership_appointments la
       JOIN members m
         ON m.id = la.member_id
       JOIN leadership_positions lp
         ON lp.id = la.position_id
       JOIN spiritual_years sy
         ON sy.id = la.spiritual_year_id
       WHERE la.id = $1
         AND la.approval_status = 'approved'`,
      [appointmentId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Published leadership profile not found.",
      });
    }

    const profile = result.rows[0];

    return res.json({
      profile: {
        ...profile,
        photo_url: profile.has_photo
          ? `/api/leadership/appointments/${profile.appointment_id}/photo`
          : null,
      },
    });
  } catch (error) {
    console.error("Leadership profile error:", error.message);

    return res.status(500).json({
      message: "Unable to retrieve leadership profile.",
    });
  }
});

router.get("/former", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         sy.id AS spiritual_year_id,
         sy.year_name,
         sy.start_date,
         sy.end_date,
         lp.id AS position_id,
         lp.position_key,
         lp.position_name,
         lp.display_order,
         la.id AS appointment_id,
         la.appointed_at,
         la.ended_at,
         la.responsibilities_snapshot AS responsibilities,
         la.leadership_photo_data IS NOT NULL AS has_photo,
         m.full_name AS leader_name
       FROM spiritual_years sy
       CROSS JOIN leadership_positions lp
       LEFT JOIN leadership_appointments la
         ON la.spiritual_year_id = sy.id
         AND la.position_id = lp.id
         AND la.approval_status = 'approved'
         AND la.ended_at IS NOT NULL
       LEFT JOIN members m
         ON m.id = la.member_id
       WHERE sy.status = 'closed'
       ORDER BY
         sy.start_date DESC,
         lp.display_order,
         la.appointed_at`
    );

    const yearsMap = new Map();

    for (const row of result.rows) {
      if (!yearsMap.has(row.spiritual_year_id)) {
        yearsMap.set(row.spiritual_year_id, {
          id: row.spiritual_year_id,
          year_name: row.year_name,
          start_date: row.start_date,
          end_date: row.end_date,
          positions: [],
        });
      }

      const year = yearsMap.get(row.spiritual_year_id);

      if (!row.appointment_id) {
        year.positions.push({
          position_id: row.position_id,
          position_key: row.position_key,
          position_name: row.position_name,
          publication_status: "vacant",
          appointments: [],
        });

        continue;
      }

      let position = year.positions.find(
        (item) => item.position_id === row.position_id
      );

      if (!position) {
        position = {
          position_id: row.position_id,
          position_key: row.position_key,
          position_name: row.position_name,
          publication_status: "published",
          appointments: [],
        };

        year.positions.push(position);
      }

      position.appointments.push({
        appointment_id: row.appointment_id,
        leader_name: row.leader_name,
        responsibilities: row.responsibilities,
        appointed_at: row.appointed_at,
        ended_at: row.ended_at,
        has_photo: row.has_photo,
        photo_url: row.has_photo
          ? `/api/leadership/appointments/${row.appointment_id}/photo`
          : null,
      });
    }

    return res.json({
      former_leadership: Array.from(yearsMap.values()),
    });
  } catch (error) {
    console.error("Former leadership error:", error.message);

    return res.status(500).json({
      message: "Unable to retrieve former leadership.",
    });
  }
});

router.get(
  "/appointments",
  requirePermission("leadership.manage"),
  async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT
           la.id,
           la.member_id,
           la.position_id,
           la.approval_status,
           la.appointed_at,
           la.leadership_photo_data IS NOT NULL AS has_photo,
           m.full_name,
           m.email,
           lp.position_name,
           lp.display_order
         FROM leadership_appointments la
         JOIN spiritual_years sy
           ON sy.id = la.spiritual_year_id
         JOIN members m
           ON m.id = la.member_id
         JOIN leadership_positions lp
           ON lp.id = la.position_id
         WHERE sy.status = 'active'
           AND la.ended_at IS NULL
         ORDER BY
           (la.approval_status = 'pending') DESC,
           lp.display_order`
      );

      return res.json({
        appointments: result.rows,
      });
    } catch (error) {
      console.error("List appointments error:", error.message);

      return res.status(500).json({
        message: "Unable to retrieve appointments.",
      });
    }
  }
);

router.post(
  "/appointments",
  requirePermission("leadership.manage"),
  async (req, res) => {
    const { member_id, position_id } = req.body;

    if (!isId(member_id) || !isId(position_id)) {
      return res.status(400).json({
        message: "Select a member and a position.",
      });
    }

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const yearResult = await client.query(
        `SELECT id
         FROM spiritual_years
         WHERE status = 'active'
         FOR UPDATE`
      );

      if (yearResult.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(400).json({
          message: "Activate a spiritual year before adding leaders.",
        });
      }

      const activeYearId = yearResult.rows[0].id;

      const memberResult = await client.query(
        `SELECT id
         FROM members
         WHERE id = $1`,
        [member_id]
      );

      if (memberResult.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          message: "Member not found.",
        });
      }

      const positionResult = await client.query(
        `SELECT id, responsibilities
         FROM leadership_positions
         WHERE id = $1`,
        [position_id]
      );

      if (positionResult.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          message: "Position not found.",
        });
      }

      const existingMember = await client.query(
        `SELECT id
         FROM leadership_appointments
         WHERE spiritual_year_id = $1
           AND member_id = $2
           AND ended_at IS NULL`,
        [activeYearId, member_id]
      );

      if (existingMember.rows.length > 0) {
        await client.query("ROLLBACK");

        return res.status(409).json({
          message: "This member already holds an executive position this year.",
        });
      }

      const taken = await client.query(
        `SELECT id
         FROM leadership_appointments
         WHERE spiritual_year_id = $1
           AND position_id = $2
           AND ended_at IS NULL`,
        [activeYearId, position_id]
      );

      if (taken.rows.length > 0) {
        await client.query("ROLLBACK");

        return res.status(409).json({
          message: "This position already has a leader this year.",
        });
      }

      const inserted = await client.query(
        `INSERT INTO leadership_appointments (
           member_id,
           position_id,
           spiritual_year_id,
           approval_status,
           responsibilities_snapshot,
           appointed_at,
           created_by
         )
         VALUES ($1, $2, $3, 'pending', $4, NOW(), $5)
         RETURNING *`,
        [
          member_id,
          position_id,
          activeYearId,
          positionResult.rows[0].responsibilities,
          req.session.member.id,
        ]
      );

      const appointment = inserted.rows[0];

      await writeAudit(
        client,
        req.session.member.id,
        "leadership_appointment",
        appointment.id,
        "created",
        null,
        appointment
      );

      await client.query("COMMIT");

      return res.status(201).json({
        message: "Leader added. Verify the appointment to publish it.",
        appointment,
      });
    } catch (error) {
      await client.query("ROLLBACK");

      if (error.code === "23505") {
        return res.status(409).json({
          message:
            "This member or position already has an active appointment this year.",
        });
      }

      console.error("Create appointment error:", error.message);

      return res.status(500).json({
        message: "Unable to add leader.",
      });
    } finally {
      client.release();
    }
  }
);

const reviewAppointment = (action) => async (req, res) => {
  const { id } = req.params;

  if (!isId(id)) {
    return res.status(400).json({
      message: "Invalid appointment ID.",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const current = await client.query(
      `SELECT
         la.*,
         sy.status AS year_status
       FROM leadership_appointments la
       JOIN spiritual_years sy
         ON sy.id = la.spiritual_year_id
       WHERE la.id = $1
       FOR UPDATE OF la`,
      [id]
    );

    if (current.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Appointment not found.",
      });
    }

    const appointment = current.rows[0];

    if (
      appointment.ended_at ||
      appointment.approval_status !== "pending" ||
      appointment.year_status !== "active"
    ) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Only pending appointments in the active spiritual year can be reviewed.",
      });
    }

    if (
      action === "approve" &&
      String(appointment.member_id) === String(req.session.member.id)
    ) {
      await client.query("ROLLBACK");

      return res.status(403).json({
        message: "You cannot verify your own appointment.",
      });
    }

    const updated =
      action === "approve"
        ? await client.query(
            `UPDATE leadership_appointments
             SET
               approval_status = 'approved',
               approved_by = $2,
               approved_at = NOW(),
               updated_at = NOW()
             WHERE id = $1
             RETURNING *`,
            [id, req.session.member.id]
          )
        : await client.query(
            `UPDATE leadership_appointments
             SET
               approval_status = 'rejected',
               ended_at = NOW(),
               end_reason = 'Appointment rejected',
               updated_at = NOW()
             WHERE id = $1
             RETURNING *`,
            [id]
          );

    await writeAudit(
      client,
      req.session.member.id,
      "leadership_appointment",
      appointment.id,
      action === "approve" ? "approved" : "rejected",
      appointment,
      updated.rows[0]
    );

    await client.query("COMMIT");

    return res.json({
      message:
        action === "approve"
          ? "Leadership position verified and published."
          : "Appointment rejected.",
      appointment: updated.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Review appointment error:", error.message);

    return res.status(500).json({
      message: "Unable to update appointment.",
    });
  } finally {
    client.release();
  }
};

router.post(
  "/appointments/:id/approve",
  requirePermission("leadership.manage"),
  reviewAppointment("approve")
);

router.post(
  "/appointments/:id/reject",
  requirePermission("leadership.manage"),
  reviewAppointment("reject")
);

router.post(
  "/appointments/:id/remove",
  requirePermission("leadership.manage"),
  async (req, res) => {
    const { id } = req.params;
    const { full_name, email, position_name } = req.body;

    if (!isId(id)) {
      return res.status(400).json({
        message: "Invalid appointment ID.",
      });
    }

    if (
      typeof full_name !== "string" ||
      typeof email !== "string" ||
      typeof position_name !== "string" ||
      !full_name.trim() ||
      !email.trim() ||
      !position_name.trim()
    ) {
      return res.status(400).json({
        message: "Re-enter the leader's full name, email and position.",
      });
    }

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const current = await client.query(
        `SELECT
           la.*,
           m.full_name,
           m.email,
           lp.position_name,
           sy.year_name,
           sy.status AS year_status
         FROM leadership_appointments la
         JOIN members m
           ON m.id = la.member_id
         JOIN leadership_positions lp
           ON lp.id = la.position_id
         JOIN spiritual_years sy
           ON sy.id = la.spiritual_year_id
         WHERE la.id = $1
         FOR UPDATE OF la`,
        [id]
      );

      if (current.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          message: "Leadership appointment not found.",
        });
      }

      const appointment = current.rows[0];

      if (
        appointment.ended_at ||
        appointment.year_status !== "active"
      ) {
        await client.query("ROLLBACK");

        return res.status(400).json({
          message: "This leader is no longer in the active leadership team.",
        });
      }

      const detailsMatch =
        appointment.full_name.trim().toLowerCase() ===
          full_name.trim().toLowerCase() &&
        appointment.email.trim().toLowerCase() ===
          email.trim().toLowerCase() &&
        appointment.position_name.trim().toLowerCase() ===
          position_name.trim().toLowerCase();

      if (!detailsMatch) {
        await client.query("ROLLBACK");

        return res.status(400).json({
          message:
            "The details entered do not match the selected leadership appointment.",
        });
      }

      const updated = await client.query(
        `UPDATE leadership_appointments
         SET
           ended_at = NOW(),
           end_reason = 'Removed by administrator',
           updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [id]
      );

      await writeAudit(
        client,
        req.session.member.id,
        "leadership_appointment",
        appointment.id,
        "removed",
        {
          member_id: appointment.member_id,
          full_name: appointment.full_name,
          email: appointment.email,
          position_id: appointment.position_id,
          position_name: appointment.position_name,
          approval_status: appointment.approval_status,
          ended_at: appointment.ended_at,
          end_reason: appointment.end_reason,
        },
        {
          ended_at: updated.rows[0].ended_at,
          end_reason: updated.rows[0].end_reason,
        }
      );

      await client.query("COMMIT");

      return res.json({
        message: `${appointment.full_name} has been removed from the active leadership team. The leadership record has been archived.`,
        appointment: updated.rows[0],
      });
    } catch (error) {
      await client.query("ROLLBACK");

      console.error("Remove leadership appointment error:", error.message);

      return res.status(500).json({
        message: "Unable to remove the leader from the leadership team.",
      });
    } finally {
      client.release();
    }
  }
);

router.post(
  "/appointments/:id/photo",
  requirePermission("leadership.manage"),
  (req, res, next) => {
    upload.single("photo")(req, res, (error) => {
      if (!error) {
        return next();
      }

      if (
        error instanceof multer.MulterError &&
        error.code === "LIMIT_FILE_SIZE"
      ) {
        return res.status(413).json({
          message: "The leadership photo must not exceed 5 MB.",
        });
      }

      return res.status(400).json({
        message: error.message || "Unable to upload leadership photo.",
      });
    });
  },
  async (req, res) => {
    const { id } = req.params;

    if (!isId(id)) {
      return res.status(400).json({
        message: "Invalid appointment ID.",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        message: "Choose a leadership photo to upload.",
      });
    }

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const appointmentResult = await client.query(
        `SELECT
           la.*,
           sy.status AS year_status
         FROM leadership_appointments la
         JOIN spiritual_years sy
           ON sy.id = la.spiritual_year_id
         WHERE la.id = $1
         FOR UPDATE OF la`,
        [id]
      );

      if (appointmentResult.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          message: "Leadership appointment not found.",
        });
      }

      const appointment = appointmentResult.rows[0];

      if (
        appointment.ended_at ||
        appointment.approval_status !== "approved" ||
        appointment.year_status !== "active"
      ) {
        await client.query("ROLLBACK");

        return res.status(400).json({
          message: "Photos can only be uploaded for approved active leaders.",
        });
      }

      await client.query(
        `UPDATE leadership_appointments
         SET
           leadership_photo_data = $1,
           leadership_photo_mime_type = $2,
           leadership_photo_updated_at = NOW(),
           updated_at = NOW()
         WHERE id = $3`,
        [req.file.buffer, req.file.mimetype, id]
      );

      await writeAudit(
        client,
        req.session.member.id,
        "leadership_appointment",
        appointment.id,
        "photo_updated",
        {
          has_photo: Boolean(appointment.leadership_photo_data),
        },
        {
          has_photo: true,
          mime_type: req.file.mimetype,
        }
      );

      await client.query("COMMIT");

      return res.json({
        message: "Leadership photo uploaded successfully.",
        photo_url: `/api/leadership/appointments/${id}/photo`,
      });
    } catch (error) {
      await client.query("ROLLBACK");

      console.error("Leadership photo upload error:", error.message);

      return res.status(500).json({
        message: "Unable to upload leadership photo.",
      });
    } finally {
      client.release();
    }
  }
);

router.get("/appointments/:id/photo", async (req, res) => {
  const { id } = req.params;

  if (!isId(id)) {
    return res.status(400).json({
      message: "Invalid appointment ID.",
    });
  }

  try {
    const result = await pool.query(
      `SELECT
         la.leadership_photo_data,
         la.leadership_photo_mime_type
       FROM leadership_appointments la
       JOIN spiritual_years sy
         ON sy.id = la.spiritual_year_id
       WHERE la.id = $1
         AND la.approval_status = 'approved'
         AND sy.status IN ('active', 'closed')`,
      [id]
    );

    if (
      result.rows.length === 0 ||
      !result.rows[0].leadership_photo_data
    ) {
      return res.status(404).json({
        message: "Leadership photo not found.",
      });
    }

    res.setHeader(
      "Content-Type",
      result.rows[0].leadership_photo_mime_type
    );
    res.setHeader("Cache-Control", "public, max-age=3600");

    return res.send(result.rows[0].leadership_photo_data);
  } catch (error) {
    console.error("Leadership photo retrieval error:", error.message);

    return res.status(500).json({
      message: "Unable to retrieve leadership photo.",
    });
  }
});

export default router;