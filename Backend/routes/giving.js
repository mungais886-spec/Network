
import { Router } from "express";
import pool from "../db.js";
import { requireAuth, requirePermission } from "../middleware/auth.js";

const router = Router();

const allowedTypes = [
  "mpesa_till",
  "mpesa_paybill",
  "mpesa_send_money",
  "bank_transfer",
  "other",
];

const validatePaymentMethod = (body) => {
  const {
    method_type,
    display_name,
    details,
    display_order,
  } = body;

  if (!allowedTypes.includes(method_type)) {
    return "Select a valid payment method type.";
  }

  if (typeof display_name !== "string" || !display_name.trim()) {
    return "Payment method name is required.";
  }

  if (
    details === null ||
    typeof details !== "object" ||
    Array.isArray(details)
  ) {
    return "Payment details must be a valid object.";
  }

  if (
    display_order !== undefined &&
    (!Number.isInteger(Number(display_order)) ||
      Number(display_order) < 0)
  ) {
    return "Display order must be a non-negative integer.";
  }

  return null;
};

router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         id,
         method_type,
         display_name,
         details,
         instructions,
         giving_purpose,
         display_order
       FROM finance_payment_methods
       WHERE is_active = TRUE
       ORDER BY display_order ASC, created_at DESC`
    );

    return res.json({
      success: true,
      payment_methods: result.rows,
    });
  } catch (error) {
    console.error("Fetch giving methods error:", error.message);

    return res.status(500).json({
      message: "Unable to load giving payment methods.",
    });
  }
});

router.use(requireAuth, requirePermission("finance.manage"));

router.get("/manage", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         id,
         method_type,
         display_name,
         details,
         instructions,
         giving_purpose,
         is_active,
         display_order,
         created_at,
         updated_at
       FROM finance_payment_methods
       ORDER BY display_order ASC, created_at DESC`
    );

    return res.json({
      success: true,
      payment_methods: result.rows,
    });
  } catch (error) {
    console.error("Fetch managed giving methods error:", error.message);

    return res.status(500).json({
      message: "Unable to load payment methods.",
    });
  }
});

router.post("/", async (req, res) => {
  try {
    const validationError = validatePaymentMethod(req.body);

    if (validationError) {
      return res.status(400).json({
        message: validationError,
      });
    }

    const {
      method_type,
      display_name,
      details,
      instructions = "",
      giving_purpose = "",
      display_order = 0,
    } = req.body;

    const result = await pool.query(
      `INSERT INTO finance_payment_methods (
         method_type,
         display_name,
         details,
         instructions,
         giving_purpose,
         display_order,
         created_by,
         updated_by
       )
       VALUES ($1, $2, $3::jsonb, $4, $5, $6, $7, $7)
       RETURNING *`,
      [
        method_type,
        display_name.trim(),
        JSON.stringify(details),
        instructions,
        giving_purpose,
        Number(display_order),
        req.session.member.id,
      ]
    );

    return res.status(201).json({
      success: true,
      message: "Giving payment method added successfully.",
      payment_method: result.rows[0],
    });
  } catch (error) {
    console.error("Create giving method error:", error);

    return res.status(500).json({
      message: "Unable to add payment method.",
    });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "Invalid payment method ID.",
      });
    }

    const validationError = validatePaymentMethod(req.body);

    if (validationError) {
      return res.status(400).json({
        message: validationError,
      });
    }

    const {
      method_type,
      display_name,
      details,
      instructions = "",
      giving_purpose = "",
      display_order = 0,
    } = req.body;

    const result = await pool.query(
      `UPDATE finance_payment_methods
       SET
         method_type = $1,
         display_name = $2,
         details = $3::jsonb,
         instructions = $4,
         giving_purpose = $5,
         display_order = $6,
         updated_by = $7,
         updated_at = NOW()
       WHERE id = $8
       RETURNING *`,
      [
        method_type,
        display_name.trim(),
        JSON.stringify(details),
        instructions,
        giving_purpose,
        Number(display_order),
        req.session.member.id,
        id,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Payment method not found.",
      });
    }

    return res.json({
      success: true,
      message: "Payment method updated successfully.",
      payment_method: result.rows[0],
    });
  } catch (error) {
    console.error("Update giving method error:", error);

    return res.status(500).json({
      message: "Unable to update payment method.",
    });
  }
});

router.patch("/:id/status", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { is_active } = req.body;

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "Invalid payment method ID.",
      });
    }

    if (typeof is_active !== "boolean") {
      return res.status(400).json({
        message: "Provide a valid active status.",
      });
    }

    const result = await pool.query(
      `UPDATE finance_payment_methods
       SET
         is_active = $1,
         updated_by = $2,
         updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [is_active, req.session.member.id, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Payment method not found.",
      });
    }

    return res.json({
      success: true,
      message: is_active
        ? "Payment method activated successfully."
        : "Payment method deactivated successfully.",
      payment_method: result.rows[0],
    });
  } catch (error) {
    console.error("Change giving method status error:", error);

    return res.status(500).json({
      message: "Unable to update payment method status.",
    });
  }
});

export default router;
