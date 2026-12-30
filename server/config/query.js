export const one = async (db, sql, params = []) =>
  (await db.query(sql, params)).rows[0];
