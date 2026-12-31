import express, { type Router } from 'express';
import { getPasswordResetEmailStatus } from '../shared/mail/mail-status.js';

export function createHealthRouter(): Router {
  const router = express.Router();

  router.get('/', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  router.get('/ready', (_req, res) => {
    const passwordResetEmail = getPasswordResetEmailStatus();

    res.status(200).json({
      status: passwordResetEmail.deliveryEnabled ? 'ok' : 'degraded',
      checks: {
        passwordResetEmail,
      },
    });
  });

  return router;
}
