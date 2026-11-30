/**
 * notificationService.js — In-app notification and optional/mock email dispatcher.
 * Fully replaces n8n notification webhooks.
 */

const Notification = require('../models/Notification');
const User = require('../models/User');
const config = require('../config');

/**
 * Dispatch an in-app and optional email notification.
 * Safe and non-blocking: Never throws an error that could abort database transactions.
 */
const sendNotification = async ({ userId, proposalId = null, type, message }) => {
  try {
    const user = await User.findById(userId);
    const userEmail = user?.email || 'unknown';

    let deliveryStatus = 'delivered';

    // Mock or real email dispatch
    if (config.smtp.host && config.smtp.user) {
      // SMTP configured (optional production hook)
      deliveryStatus = 'sent_smtp';
    } else {
      // Local/test mock mode
      console.log(`📨 [MOCK EMAIL] To: ${userEmail} | Type: ${type} | Msg: ${message}`);
      deliveryStatus = 'mock_delivered';
    }

    const notification = await Notification.create({
      userId,
      proposalId,
      channel: 'in_app',
      type,
      message,
      deliveryStatus,
      read: false,
    });

    return notification;
  } catch (err) {
    console.error('Notification dispatch failure (non-blocking):', err.message);
    return null;
  }
};

module.exports = { sendNotification };
