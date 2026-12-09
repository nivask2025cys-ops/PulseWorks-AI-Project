const Notification = require('../model/notification');
const User = require('../model/user');

function getIO() {
  return global.io;
}

async function sendNotification({ recipientIds, roles = [], type = 'system', title, message, entityType = 'task', entityId = '' }) {
  const uniqueIds = [...new Set((recipientIds || []).filter(Boolean).map(String))];
  const users = await User.find({
    isActive: { $ne: false },
    $or: [
      ...(uniqueIds.length ? [{ _id: { $in: uniqueIds } }] : []),
      ...(roles.length ? [{ role: { $in: roles } }] : []),
    ],
  }).select('_id');

  const records = await Promise.all(users.map(user => Notification.create({
    recipient: user._id, type, title, message, entityType, entityId: String(entityId || ''),
  })));

  const io = getIO();
  if (io) {
    records.forEach(record => {
      io.to(`user:${record.recipient}`).emit('notification:new', record.toObject());
    });
    io.emit('data:changed', { entityType, entityId: String(entityId || ''), action: type });
  }
  return records;
}

module.exports = { sendNotification };
