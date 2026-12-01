
import { Router } from "express";
import multer from "multer";
import pool from "../db.js";
import { requirePermission } from "../middleware/auth.js";

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (req, file, callback) => {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      return callback(
        new Error("Only JPEG, PNG and WebP images are allowed.")
      );
    }

    callback(null, true);
  },
});

const handlePhotoUpload = (req, res, next) => {
  upload.single("photo")(req, res, (error) => {
    if (error) {
      return res.status(400).json({
        message: error.message || "Unable to upload leadership photograph.",
      });
    }

    next();
  });
};

const isValidId = (value) => /^[1-9]\d*$/.test(value);

const writeAudit = async (
  client,
  actorId,
  entityType,
  entityId,
  action,
  previousValues,
  newValues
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
     VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb)`,
    [
      actorId,
      entityType,
      entityId,
      action,
      JSON.stringify(previousValues),
      JSON.stringify(newValues),
    ]
  );
};

router.get(
  "/years/:yearId/appointments",
  requirePermission("leadership.manage"),
  async (req, res) => {
    const { yearId } = req.params;

    if (!isValidId(yearId)) {
      return res.status(400).json({
        message: "Invalid spiritual year ID.",
      });
    }

    try {
      const result = await pool.query(
        `SELECT
           la.id,
           la.spiritual_year_id,
           la.position_id,
           la.member_id,
           la.approval_status,
           la.approved_at,
           la.ended_at,
           la.end_reason,
           la.appointed_at,
           la.leadership_photo_mime_type,
           lp.position_name,
           lp.position_key,
           m.full_name,
           m.email,
           la.responsibilities_snapshot
         FROM leadership_appointments la
         JOIN leadership_positions lp
           ON lp.id = la.position_id
         JOIN members m
           ON m.id = la.member_id
         WHERE la.spiritual_year_id = $1
         ORDER BY lp.display_order, la.appointed_at DESC`,
        [yearId]
      );

      return res.json({
        appointments: result.rows,
      });
    } catch (error) {
      console.error("Leadership appointments error:", error.message);

      return res.status(500).json({
        message: "Unable to retrieve appointments.",
      });
    }
  }
);

router.post(
  "/years/:yearId/appointments",
  requirePermission("leadership.manage"),
  async (req, res) => {
    const { yearId } = req.params;
    const { position_id, member_id } = req.body;

    if (
      !isValidId(yearId) ||
      !isValidId(String(position_id ?? "")) ||
      !isValidId(String(member_id ?? ""))
    ) {
      return res.status(400).json({
        message: "Provide valid spiritual year, position and member IDs.",
      });
    }

    let client;

    try {
      client = await pool.connect();

      await client.query("BEGIN");

      const yearResult = await client.query(
        `SELECT id, year_name, status
         FROM spiritual_years
         WHERE id = $1
         FOR UPDATE`,
        [yearId]
      );

      if (yearResult.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          message: "Spiritual year not found.",
        });
      }

      const spiritualYear = yearResult.rows[0];

      if (spiritualYear.status !== "active") {
        await client.query("ROLLBACK");

        return res.status(400).json({
          message: "Appointments can only be recorded for an active spiritual year.",
        });
      }

      const positionResult = await client.query(
        `SELECT id, position_name, responsibilities
         FROM leadership_positions
         WHERE id = $1`,
        [position_id]
      );

      if (positionResult.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          message: "Leadership position not found.",
        });
      }

      const memberResult = await client.query(
        `SELECT id, full_name
         FROM members
         WHERE id = $1`,
        [member_id]
      );

      if (memberResult.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          message: "Member account not found.",
        });
      }

      const position = positionResult.rows[0];

      const appointmentResult = await client.query(
        `INSERT INTO leadership_appointments (
           spiritual_year_id,
           position_id,
           member_id,
           responsibilities_snapshot,
           created_by
         )
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [
          yearId,
          position_id,
          member_id,
          position.responsibilities,
          req.session.member.id,
        ]
      );

      const appointment = appointmentResult.rows[0];

      await writeAudit(
        client,
        req.session.member.id,
        "leadership_appointment",
        appointment.id,
        "appointment_created",
        null,
        {
          spiritual_year: spiritualYear.year_name,
          position: position.position_name,
          member_id: memberResult.rows[0].id,
          member_name: memberResult.rows[0].full_name,
          approval_status: "pending",
        }
      );

      await client.query("COMMIT");

      return res.status(201).json({
        success: true,
        message: "Leadership appointment recorded and awaiting approval.",
        appointment,
      });
    } catch (error) {
      if (client) {
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          console.error("Appointment rollback error:", rollbackError.message);
        }
      }

      if (error.code === "23505") {
        return res.status(409).json({
          message: "This member or position already has an active appointment in this spiritual year.",
        });
      }

      console.error("Create appointment error:", error.message);

      return res.status(500).json({
        message: "Unable to create leadership appointment.",
      });
    } finally {
      client?.release();
    }
  }
);

router.patch(
  "/appointments/:appointmentId/approval",
  requirePermission("leadership.manage"),
  async (req, res) => {
    const { appointmentId } = req.params;
    const { status } = req.body;

    if (!isValidId(appointmentId)) {
      return res.status(400).json({
        message: "Invalid appointment ID.",
      });
    }

    if (!["approved", "rejected"].includes(status)) {
      return res.status(400).json({
        message: "Approval status must be approved or rejected.",
      });
    }

    let client;

    try {
      client = await pool.connect();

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
        [appointmentId]
      );

      if (appointmentResult.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          message: "Appointment not found.",
        });
      }

      const appointment = appointmentResult.rows[0];

      if (!appointment.ended_at && appointment.year_status !== "active") {
        await client.query("ROLLBACK");

        return res.status(400).json({
          message: "An unended appointment must belong to an active spiritual year.",
        });
      }

      const previousStatus = appointment.approval_status;

      const updatedResult = await client.query(
        `UPDATE leadership_appointments
         SET approval_status = $1,
             approved_by = CASE WHEN $1 = 'approved' THEN $2 ELSE NULL END,
             approved_at = CASE WHEN $1 = 'approved' THEN NOW() ELSE NULL END,
             updated_at = NOW()
         WHERE id = $3
         RETURNING *`,
        [status, req.session.member.id, appointmentId]
      );

      const updatedAppointment = updatedResult.rows[0];

      await writeAudit(
        client,
        req.session.member.id,
        "leadership_appointment",
        appointmentId,
        status === "approved" ? "appointment_approved" : "appointment_rejected",
        { approval_status: previousStatus },
        { approval_status: status }
      );

      await client.query("COMMIT");

      return res.json({
        success: true,
        message: status === "approved"
          ? "Leadership profile approved for publication."
          : "Leadership profile rejected.",
        appointment: updatedAppointment,
      });
    } catch (error) {
      if (client) {
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          console.error("Approval rollback error:", rollbackError.message);
        }
      }

      console.error("Appointment approval error:", error.message);

      return res.status(500).json({
        message: "Unable to update appointment approval.",
      });
    } finally {
      client?.release();
    }
  }
);

router.post(
  "/appointments/:appointmentId/photo",
  requirePermission("leadership.manage"),
  handlePhotoUpload,
  async (req, res) => {
    const { appointmentId } = req.params;

    if (!isValidId(appointmentId)) {
      return res.status(400).json({
        message: "Invalid appointment ID.",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        message: "Please select a leadership photograph.",
      });
    }

    let client;

    try {
      client = await pool.connect();

      await client.query("BEGIN");

      const appointmentResult = await client.query(
        `SELECT id, leadership_photo_mime_type
         FROM leadership_appointments
         WHERE id = $1
           AND ended_at IS NULL
         FOR UPDATE`,
        [appointmentId]
      );

      if (appointmentResult.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          message: "Active appointment not found.",
        });
      }

      const previousMimeType = appointmentResult.rows[0]
        .leadership_photo_mime_type;

      await client.query(
        `UPDATE leadership_appointments
         SET leadership_photo_data = $1,
             leadership_photo_mime_type = $2,
             leadership_photo_updated_at = NOW(),
             updated_at = NOW()
         WHERE id = $3`,
        [
          req.file.buffer,
          req.file.mimetype,
          appointmentId,
        ]
      );

      await writeAudit(
        client,
        req.session.member.id,
        "leadership_appointment",
        appointmentId,
        "leadership_photo_updated",
        {
          has_photo: Boolean(previousMimeType),
          mime_type: previousMimeType,
        },
        {
          has_photo: true,
          mime_type: req.file.mimetype,
        }
      );

      await client.query("COMMIT");

      return res.json({
        success: true,
        message: "Leadership photograph uploaded successfully.",
        photo_url: `/api/leadership/appointments/${appointmentId}/photo`,
      });
    } catch (error) {
      if (client) {
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          console.error("Photo rollback error:", rollbackError.message);
        }
      }

      console.error("Leadership photo upload error:", error.message);

      return res.status(500).json({
        message: "Unable to upload leadership photograph.",
      });
    } finally {
      client?.release();
    }
  }
);

router.delete(
  "/appointments/:appointmentId/photo",
  requirePermission("leadership.manage"),
  async (req, res) => {
    const { appointmentId } = req.params;

    if (!isValidId(appointmentId)) {
      return res.status(400).json({
        message: "Invalid appointment ID.",
      });
    }

    let client;

    try {
      client = await pool.connect();

      await client.query("BEGIN");

      const result = await client.query(
        `SELECT leadership_photo_mime_type
         FROM leadership_appointments
         WHERE id = $1
           AND ended_at IS NULL
         FOR UPDATE`,
        [appointmentId]
      );

      if (result.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          message: "Active appointment not found.",
        });
      }

      const previousMimeType = result.rows[0].leadership_photo_mime_type;

      if (!previousMimeType) {
        await client.query("COMMIT");

        return res.json({
          success: true,
          message: "This appointment has no photograph.",
        });
      }

      await client.query(
        `UPDATE leadership_appointments
         SET leadership_photo_data = NULL,
             leadership_photo_mime_type = NULL,
             leadership_photo_updated_at = NULL,
             updated_at = NOW()
         WHERE id = $1`,
        [appointmentId]
      );

      await writeAudit(
        client,
        req.session.member.id,
        "leadership_appointment",
        appointmentId,
        "leadership_photo_removed",
        {
          has_photo: true,
          mime_type: previousMimeType,
        },
        {
          has_photo: false,
          mime_type: null,
        }
      );

      await client.query("COMMIT");

      return res.json({
        success: true,
        message: "Leadership photograph removed successfully.",
      });
    } catch (error) {
      if (client) {
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          console.error("Photo removal rollback error:", rollbackError.message);
        }
      }

      console.error("Leadership photo removal error:", error.message);

      return res.status(500).json({
        message: "Unable to remove leadership photograph.",
      });
    } finally {
      client?.release();
    }
  }
);

router.get(
  "/appointments/:appointmentId/photo",
  async (req, res) => {
    const { appointmentId } = req.params;

    if (!isValidId(appointmentId)) {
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
         WHERE la.id = $1
           AND la.approval_status = 'approved'
           AND la.leadership_photo_data IS NOT NULL`,
        [appointmentId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          message: "Published leadership photograph not found.",
        });
      }

      res.set("Content-Type", result.rows[0].leadership_photo_mime_type);
      res.set("Cache-Control", "public, max-age=3600");
      res.set("X-Content-Type-Options", "nosniff");

      return res.send(result.rows[0].leadership_photo_data);
    } catch (error) {
      console.error("Public leadership photo error:", error.message);

      return res.status(500).json({
        message: "Unable to retrieve leadership photograph.",
      });
    }
  }
);

router.post(
  "/appointments/:appointmentId/end",
  requirePermission("leadership.manage"),
  async (req, res) => {
    const { appointmentId } = req.params;
    const reason = typeof req.body.reason === "string"
      ? req.body.reason.trim()
      : "";

    if (!isValidId(appointmentId)) {
      return res.status(400).json({
        message: "Invalid appointment ID.",
      });
    }

    if (reason.length > 500) {
      return res.status(400).json({
        message: "The ending reason cannot exceed 500 characters.",
      });
    }

    let client;

    try {
      client = await pool.connect();

      await client.query("BEGIN");

      const result = await client.query(
        `SELECT id, approval_status, ended_at, end_reason
         FROM leadership_appointments
         WHERE id = $1
         FOR UPDATE`,
        [appointmentId]
      );

      if (result.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          message: "Appointment not found.",
        });
      }

      const appointment = result.rows[0];

      if (appointment.ended_at) {
        await client.query("ROLLBACK");

        return res.status(409).json({
          message: "This appointment has already ended.",
        });
      }

      const updatedResult = await client.query(
        `UPDATE leadership_appointments
         SET ended_at = NOW(),
             end_reason = $1,
             updated_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [reason || null, appointmentId]
      );

      await writeAudit(
        client,
        req.session.member.id,
        "leadership_appointment",
        appointmentId,
        "appointment_ended",
        {
          ended_at: null,
          end_reason: null,
          approval_status: appointment.approval_status,
        },
        {
          ended_at: updatedResult.rows[0].ended_at,
          end_reason: reason || null,
        }
      );

      await client.query("COMMIT");

      return res.json({
        success: true,
        message: "Leadership appointment ended and retained in history.",
        appointment: updatedResult.rows[0],
      });
    } catch (error) {
      if (client) {
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          console.error("End appointment rollback error:", rollbackError.message);
        }
      }

      console.error("End appointment error:", error.message);

      return res.status(500).json({
        message: "Unable to end leadership appointment.",
      });
    } finally {
      client?.release();
    }
  }
);

router.put(
  "/positions/:positionId/responsibilities",
  requirePermission("leadership.manage"),
  async (req, res) => {
    const { positionId } = req.params;
    const responsibilities = typeof req.body.responsibilities === "string"
      ? req.body.responsibilities.trim()
      : "";

    if (!isValidId(positionId)) {
      return res.status(400).json({
        message: "Invalid leadership position ID.",
      });
    }

    if (!responsibilities || responsibilities.length > 10000) {
      return res.status(400).json({
        message: "Provide official responsibilities of up to 10,000 characters.",
      });
    }

    let client;

    try {
      client = await pool.connect();
      await client.query("BEGIN");

      const positionResult = await client.query(
        `SELECT id, position_name, responsibilities
         FROM leadership_positions
         WHERE id = $1
         FOR UPDATE`,
        [positionId]
      );

      if (positionResult.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          message: "Leadership position not found.",
        });
      }

      const previous = positionResult.rows[0];

      if (previous.responsibilities === responsibilities) {
        await client.query("COMMIT");

        return res.json({
          success: true,
          message: "No changes were necessary.",
          position: previous,
        });
      }

      const updatedResult = await client.query(
        `UPDATE leadership_positions
         SET responsibilities = $1,
             updated_at = NOW()
         WHERE id = $2
         RETURNING id, position_name, responsibilities, updated_at`,
        [responsibilities, positionId]
      );

      const updated = updatedResult.rows[0];

      await writeAudit(
        client,
        req.session.member.id,
        "leadership_position",
        positionId,
        "official_responsibilities_updated",
        {
          position_name: previous.position_name,
          responsibilities: previous.responsibilities,
        },
        {
          position_name: updated.position_name,
          responsibilities: updated.responsibilities,
        }
      );

      await client.query("COMMIT");

      return res.json({
        success: true,
        message: "Official responsibilities updated successfully.",
        position: updated,
      });
    } catch (error) {
      if (client) {
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          console.error("Responsibilities rollback error:", rollbackError.message);
        }
      }

      console.error("Update responsibilities error:", error.message);

      return res.status(500).json({
        message: "Unable to update official responsibilities.",
      });
    } finally {
      client?.release();
    }
  }
);

router.patch(
  "/appointments/:appointmentId",
  requirePermission("leadership.manage"),
  async (req, res) => {
    const { appointmentId } = req.params;
    const { member_id, position_id, responsibilities_snapshot } = req.body;

    if (!isValidId(appointmentId)) {
      return res.status(400).json({
        message: "Invalid appointment ID.",
      });
    }

    const hasMember = member_id !== undefined;
    const hasPosition = position_id !== undefined;
    const hasResponsibilities = responsibilities_snapshot !== undefined;

    if (!hasMember && !hasPosition && !hasResponsibilities) {
      return res.status(400).json({
        message: "Provide at least one appointment field to update.",
      });
    }

    if (
      (hasMember && !isValidId(String(member_id))) ||
      (hasPosition && !isValidId(String(position_id)))
    ) {
      return res.status(400).json({
        message: "Invalid member or position ID.",
      });
    }

    if (
      hasResponsibilities &&
      (
        typeof responsibilities_snapshot !== "string" ||
        !responsibilities_snapshot.trim() ||
        responsibilities_snapshot.trim().length > 10000
      )
    ) {
      return res.status(400).json({
        message: "Provide valid official responsibilities of up to 10,000 characters.",
      });
    }

    let client;

    try {
      client = await pool.connect();
      await client.query("BEGIN");

      const appointmentResult = await client.query(
        `SELECT *
         FROM leadership_appointments
         WHERE id = $1
         FOR UPDATE`,
        [appointmentId]
      );

      if (appointmentResult.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          message: "Appointment not found.",
        });
      }

      const previous = appointmentResult.rows[0];

      const nextMemberId = hasMember ? member_id : previous.member_id;
      const nextPositionId = hasPosition ? position_id : previous.position_id;

      const memberResult = await client.query(
        `SELECT id, full_name
         FROM members
         WHERE id = $1`,
        [nextMemberId]
      );

      if (memberResult.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          message: "Member account not found.",
        });
      }

      const positionResult = await client.query(
        `SELECT id, position_name, responsibilities
         FROM leadership_positions
         WHERE id = $1`,
        [nextPositionId]
      );

      if (positionResult.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          message: "Leadership position not found.",
        });
      }

      const nextResponsibilities = hasResponsibilities
        ? responsibilities_snapshot.trim()
        : hasPosition
          ? positionResult.rows[0].responsibilities
          : previous.responsibilities_snapshot;

      const updatedResult = await client.query(
        `UPDATE leadership_appointments
         SET member_id = $1,
             position_id = $2,
             responsibilities_snapshot = $3,
             approval_status = 'pending',
             approved_by = NULL,
             approved_at = NULL,
             updated_at = NOW()
         WHERE id = $4
         RETURNING *`,
        [
          nextMemberId,
          nextPositionId,
          nextResponsibilities,
          appointmentId,
        ]
      );

      const updated = updatedResult.rows[0];

      await writeAudit(
        client,
        req.session.member.id,
        "leadership_appointment",
        appointmentId,
        "appointment_corrected",
        {
          member_id: previous.member_id,
          position_id: previous.position_id,
          responsibilities_snapshot: previous.responsibilities_snapshot,
          approval_status: previous.approval_status,
        },
        {
          member_id: updated.member_id,
          position_id: updated.position_id,
          responsibilities_snapshot: updated.responsibilities_snapshot,
          approval_status: "pending",
        }
      );

      await client.query("COMMIT");

      return res.json({
        success: true,
        message: "Appointment corrected. The updated profile is awaiting approval.",
        appointment: updated,
      });
    } catch (error) {
      if (client) {
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          console.error("Appointment correction rollback error:", rollbackError.message);
        }
      }

      if (error.code === "23505") {
        return res.status(409).json({
          message: "The member or position already has an active appointment in this spiritual year.",
        });
      }

      console.error("Appointment correction error:", error.message);

      return res.status(500).json({
        message: "Unable to correct appointment.",
      });
    } finally {
      client?.release();
    }
  }
);

export default router;
