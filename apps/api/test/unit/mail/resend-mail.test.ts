
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OrganizationInvitationMail } from '../../../src/shared/ports/mail.port.js';

const { sendMock } = vi.hoisted(() => ({
    sendMock: vi.fn(),
}));

vi.mock('resend', () => ({
    Resend: class {
        emails = {
            send: sendMock,
        };
    },
}));

import { ResendMailAdapter } from '../../../src/shared/mail/resend-mail.js';

const adapter = new ResendMailAdapter({
    apiKey: 're_test_key',
    from: 'EventPulse <invitations@example.com>',
    webAppUrl: 'https://eventpulse.example.com',
});

const invitation: OrganizationInvitationMail = {
    to: 'recruiter@example.com',
    organizationName: 'EventPulse Demo',
    inviterName: 'Administrator',
    role: 'ADMIN',
    invitationToken: 'test-invitation-token',
    expiresAt: new Date('2027-01-01T12:00:00.000Z'),
    idempotencyKey: 'invitation-mail/test-outbox/123456',
};

describe('ResendMailAdapter', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        sendMock.mockResolvedValue({
            data: { id: 'email-test-id' },
            error: null,
        });
    });

    it('sends an invitation with the correct recipient and acceptance URL', async () => {
        await adapter.sendOrganizationInvitation(invitation);

        expect(sendMock).toHaveBeenCalledTimes(1);

        const payload = sendMock.mock.calls.at(-1)?.[0];

        if (!payload) {
            throw new Error('Expected Resend to be called with an email payload');
        }

        expect(payload.to).toBe(invitation.to);
        expect(payload.from).toBe('EventPulse <invitations@example.com>');
        expect(payload.subject).toContain('EventPulse Demo');

        expect(payload.html).toContain(
            'https://eventpulse.example.com/accept-invitation?token=test-invitation-token',
        );

        expect(payload.text).toContain(
            'https://eventpulse.example.com/accept-invitation?token=test-invitation-token',
        );
    });

    it('escapes HTML content in invitation details', async () => {
        await adapter.sendOrganizationInvitation({
            ...invitation,
            organizationName: '<script>alert("xss")</script>',
            inviterName: '<b>Administrator</b>',
        });

        const payload = sendMock.mock.calls.at(-1)?.[0];

        if (!payload) {
            throw new Error('Expected Resend to be called with an email payload');
        }

        expect(payload.html).not.toContain('<script>');
        expect(payload.html).not.toContain('<b>Administrator</b>');
        expect(payload.html).toContain('&lt;script&gt;');
        expect(payload.html).toContain('&lt;b&gt;Administrator&lt;/b&gt;');
    });

    it('propagates a Resend delivery error', async () => {
        sendMock.mockResolvedValue({
            data: null,
            error: { message: 'Invalid API key' },
        });

        await expect(
            adapter.sendOrganizationInvitation(invitation),
        ).rejects.toThrow();

        expect(sendMock).toHaveBeenCalledTimes(1);
    });

    it('does not send an email when availability validation fails', async () => {
        const unavailableAdapter = new ResendMailAdapter({
            apiKey: '',
            from: '',
            webAppUrl: '',
        });

        await expect(
            unavailableAdapter.sendOrganizationInvitation(invitation),
        ).rejects.toThrow();

        expect(sendMock).not.toHaveBeenCalled();
    });
});
