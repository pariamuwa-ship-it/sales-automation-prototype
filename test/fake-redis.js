// Test helper: a tiny in-memory stand-in for the Redis REST "pipeline" call (SET NX EX, LPUSH, LTRIM, EXPIRE, LRANGE).
module.exports = function fakeRedis(commands) {
  const db = (module.exports.db = module.exports.db || { kv: {}, list: {} });
  return commands.map((c) => {
    const [op, key, ...a] = c;
    if (op === "SET") { if (a.includes("NX") && key in db.kv) return { result: null }; db.kv[key] = a[0]; return { result: "OK" }; }
    if (op === "LPUSH") { (db.list[key] = db.list[key] || []).unshift(a[0]); return { result: db.list[key].length }; }
    if (op === "LTRIM") { db.list[key] = (db.list[key] || []).slice(+a[0], +a[1] + 1); return { result: "OK" }; }
    if (op === "GET") return { result: key in db.kv ? db.kv[key] : null };
    if (op === "EXISTS") return { result: key in db.kv ? 1 : 0 };
    if (op === "EXPIRE") return { result: 1 };
    if (op === "LRANGE") return { result: (db.list[key] || []).slice(+a[0], +a[1] + 1) };
    return { error: "unknown command" };
  });
};
