
import { Router } from "express";
import { body, validationResult } from "express-validator";
import bcrypt from "bcryptjs";
import pool from "../db.js";

const router = Router();

router.post(
  "/register",
  [
    body("full_name")
      .isString()
      .withMessage("Full name must be text.")
      .bail()
      .trim()
      .isLength({ min: 2, max: 150 })
      .withMessage("Full name must be between 2 and 150 characters."),

    body("email")
      .isEmail()
      .withMessage("Enter a valid email address.")
      .normalizeEmail(),

    body("phone")
      .isString()
      .withMessage("Phone number must be text.")
      .bail()
      .trim()
      .matches(/^\+[1-9]\d{7,14}$/)
      .withMessage("Enter your phone number in international format."),

    body("password")
      .isString()
      .withMessage("Password must be text.")
      .bail()
      .isLength({ min: 8 })
      .withMessage("Password must contain at least 8 characters.")
      .bail()
      .custom((value) => Buffer.byteLength(value, "utf8") <= 72)
      .withMessage("Password must not exceed 72 bytes."),

    body("department")
      .isString()
      .withMessage("Department must be text.")
      .bail()
      .trim()
      .isLength({ min: 2, max: 150 })
      .withMessage("Department must be between 2 and 150 characters."),

    body("year_of_study")
      .isString()
      .withMessage("Year of study must be text.")
      .bail()
      .trim()
      .isIn([
        "Year 1",
        "Year 2",
        "Year 3",
        "Year 4",
      ])
      .withMessage("Please select a valid year of study."),
  ],
  async (req, res) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: "Please correct the submitted information.",
        errors: errors.array().map((error) => ({
          field: error.path,
          message: error.msg,
        })),
      });
    }

    const {
      full_name,
      email,
      phone,
      password,
      department,
      year_of_study,
    } = req.body;

    try {
      const passwordHash = await bcrypt.hash(password, 12);

      const result = await pool.query(
        `INSERT INTO members
          (
            full_name,
            email,
            phone,
            password_hash,
            department,
            year_of_study
          )
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING
            id,
            full_name,
            email,
            phone,
            department,
            year_of_study,
            role`,
        [
          full_name,
          email,
          phone,
          passwordHash,
          department,
          year_of_study,
        ],
      );

      const member = result.rows[0];

      return res.status(201).json({
        message: "Account created successfully. You can now sign in.",
        member: {
          id: member.id,
          full_name: member.full_name,
          email: member.email,
          phone: member.phone,
          department: member.department,
          year_of_study: member.year_of_study,
          role: member.role,
        },
      });
    } catch (error) {
      if (error.code === "23505") {
        return res.status(409).json({
          message: "That email address or phone number is already registered.",
        });
      }

      console.error("Registration error:", error);

      return res.status(500).json({
        message: "Unable to create your account right now.",
      });
    }
  },
);

router.post(
  "/login",
  [
    body("email")
      .isEmail()
      .withMessage("Enter a valid email address.")
      .normalizeEmail(),

    body("password")
      .isString()
      .withMessage("Password is required.")
      .bail()
      .notEmpty()
      .withMessage("Password is required."),
  ],
  async (req, res) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: "Please check your login details.",
        errors: errors.array().map((error) => ({
          field: error.path,
          message: error.msg,
        })),
      });
    }

    const { email, password } = req.body;

    try {
      const result = await pool.query(
        `SELECT id, full_name, email, phone, password_hash, role
         FROM members
         WHERE email = $1`,
        [email.toLowerCase()],
      );

      const member = result.rows[0];

      if (!member || !(await bcrypt.compare(password, member.password_hash))) {
        return res.status(401).json({
          message: "Invalid email or password.",
        });
      }

      await new Promise((resolve, reject) => {
        req.session.regenerate((error) => {
          if (error) reject(error);
          else resolve();
        });
      });

      req.session.member = {
        id: member.id,
        full_name: member.full_name,
        email: member.email,
        role: member.role,
      };

      await new Promise((resolve, reject) => {
        req.session.save((error) => {
          if (error) reject(error);
          else resolve();
        });
      });

      return res.status(200).json({
        message: "Login successful.",
        member: req.session.member,
      });
    } catch (error) {
      console.error("Login error:", error.message);

      return res.status(500).json({
        message: "Unable to log in right now.",
      });
    }
  },
);

router.get("/me", async (req, res) => {
  if (!req.session?.member?.id) {
    return res.status(401).json({
      message: "You are not logged in.",
    });
  }

  try {
    const result = await pool.query(
      `SELECT
        m.id,
        m.full_name,
        m.email,
        m.role,
        COALESCE(
          array_agg(p.permission_key)
            FILTER (WHERE p.permission_key IS NOT NULL),
          ARRAY[]::text[]
        ) AS permissions
       FROM members m
       LEFT JOIN member_permissions mp
         ON mp.member_id = m.id
       LEFT JOIN permissions p
         ON p.id = mp.permission_id
       WHERE m.id = $1
       GROUP BY m.id, m.full_name, m.email, m.role`,
      [req.session.member.id],
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        message: "Account not found.",
      });
    }

    const member = result.rows[0];

    return res.status(200).json({
      member: {
        id: member.id,
        full_name: member.full_name,
        email: member.email,
        role: member.role,
        permissions: member.permissions,
      },
    });
  } catch (error) {
    console.error("Session verification error:", error.message);

    return res.status(500).json({
      message: "Unable to verify your session.",
    });
  }
});

router.post("/logout", (req, res) => {
  if (!req.session) {
    res.clearCookie("church.sid", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    });

    return res.status(200).json({
      message: "Logged out successfully.",
    });
  }

  req.session.destroy((error) => {
    if (error) {
      console.error("Logout error:", error.message);

      return res.status(500).json({
        message: "Unable to log out right now.",
      });
    }

    res.clearCookie("church.sid", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    });

    return res.status(200).json({
      message: "Logged out successfully.",
    });
  });
});

export default router;
 