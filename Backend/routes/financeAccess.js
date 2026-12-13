import pool from "../db.js";

export async function getFinanceAccess(userId) {
  const result = await pool.query(
    `SELECT
       m.role,
       EXISTS (
         SELECT 1
         FROM member_permissions mp
         INNER JOIN permissions p
           ON p.id = mp.permission_id
         WHERE mp.member_id = m.id
           AND p.permission_key = 'finance.manage'
       ) AS has_finance_permission
     FROM members m
     WHERE m.id = $1`,
    [userId]
  );

  if (result.rows.length === 0) {
    return null;
  }

  const { role, has_finance_permission: hasFinancePermission } =
    result.rows[0];

  const isAdmin = role === "admin";
  const isTreasurer = role === "leader" && hasFinancePermission;

  return {
    role,
    isAdmin,
    isTreasurer,
    canManageFinance: isAdmin || isTreasurer,
  };
}

export async function requireFinanceManager(req, res, next) {
  const userId = req.session?.member?.id;

  if (!userId) {
    return res.status(401).json({
      message: "Please sign in to continue.",
    });
  }

  try {
    const access = await getFinanceAccess(userId);

    if (!access) {
      return res.status(401).json({
        message: "Account not found.",
      });
    }

    if (!access.canManageFinance) {
      return res.status(403).json({
        message: "Only the treasurer or an administrator can do this.",
      });
    }

    req.financeAccess = access;

    return next();
  } catch (error) {
    console.error("Finance access error:", error.message);

    return res.status(500).json({
      message: "Unable to verify your access.",
    });
  }
}