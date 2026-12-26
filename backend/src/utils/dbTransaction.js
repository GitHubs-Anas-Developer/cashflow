const mongoose = require('mongoose');

/**
 * Executes an operation inside a MongoDB multi-document transaction when supported
 * (e.g. MongoDB Atlas replica set), falling back to non-transactional execution
 * on standalone local MongoDB instances.
 */
async function runInTransaction(work) {
  let session = null;
  try {
    session = await mongoose.startSession();
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (err) {
    const msg = String(err?.message || '');
    const isStandalone =
      err?.code === 20 ||
      msg.includes('Transaction numbers are only allowed on a replica set member') ||
      msg.includes('Sessions are not supported');
    if (isStandalone) {
      return work(null);
    }
    throw err;
  } finally {
    if (session) {
      await session.endSession().catch(() => {});
    }
  }
}

module.exports = { runInTransaction };
