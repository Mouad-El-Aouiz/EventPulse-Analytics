import { Resend } from 'resend';
import { AppError } from '../../errors/app-error.js';
import type {
    MailPort,
    OrganizationInvitationMail,
} from '../ports/mail.port.js';
import { EMAIL_DELIVERY_UNAVAILABLE } from './null-mail.js';

interface ResendMailOptions {
    apiKey: string;
    from: string;
    webAppUrl: string;
}

function escapeHtml(value: string): string {
    return value
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}

export class ResendMailAdapter implements MailPort {
    private readonly client: Resend;

    constructor(private readonly options: ResendMailOptions) {
        this.client = new Resend(options.apiKey);
    }

    async assertAvailable(): Promise<void> {
        if (
            !this.options.apiKey ||
            !this.options.from ||
            !this.options.webAppUrl
        ) {
            throw new AppError('Email provider is not configured', {
                statusCode: 503,
                code: EMAIL_DELIVERY_UNAVAILABLE,
                publicDetail: 'Email delivery is temporarily unavailable.',
            });
        }
    }

    async sendPasswordReset(): Promise<void> {
        // Password reset by email remains outside V1.
        throw new AppError('Password reset email is not enabled', {
            statusCode: 503,
            code: EMAIL_DELIVERY_UNAVAILABLE,
            publicDetail: 'Password-reset email delivery is temporarily unavailable.',
        });
    }

    async sendOrganizationInvitation(
        input: OrganizationInvitationMail,
    ): Promise<void> {
        await this.assertAvailable();

        const invitationUrl = new URL(
            '/accept-invitation',
            this.options.webAppUrl,
        );
        invitationUrl.searchParams.set('token', input.invitationToken);

        const organizationName = escapeHtml(input.organizationName);
        const inviterName = escapeHtml(input.inviterName);
        const role = escapeHtml(input.role);
        const url = escapeHtml(invitationUrl.toString());
        const expiresAt = escapeHtml(
            input.expiresAt.toLocaleString('fr-FR', {
                dateStyle: 'long',
                timeStyle: 'short',
                timeZone: 'UTC',
            }),
        );

        const { error } = await this.client.emails.send(
            {
                from: this.options.from,
                to: input.to,
                subject: `Invitation à rejoindre ${input.organizationName} sur EventPulse`,
                html: `
        <div>
          <h1>Vous êtes invité(e) à rejoindre EventPulse</h1>
          <p>${inviterName} vous invite à rejoindre l'organisation
          <strong>${organizationName}</strong>.</p>
          <p>Rôle proposé : <strong>${role}</strong></p>
          <p><a href="${url}">Accepter l'invitation</a></p>
          <p>Cette invitation expire le ${expiresAt} (UTC).</p>
          <p>Si vous n'attendiez pas cette invitation, ignorez cet e-mail.</p>
        </div>
      `,
                text: [
                    `Vous êtes invité(e) à rejoindre ${input.organizationName} sur EventPulse.`,
                    `${input.inviterName} vous invite avec le rôle : ${input.role}.`,
                    `Accepter l'invitation : ${invitationUrl.toString()}`,
                    `Expiration : ${expiresAt} (UTC).`,
                ].join('\n\n'),
            },
            {
                idempotencyKey: input.idempotencyKey,
            },
        );

        if (error) {
            throw new AppError('Resend failed to deliver the invitation email', {
                statusCode: 503,
                code: 'AUTH_EMAIL_DELIVERY_FAILED',
                publicDetail: 'Invitation email delivery failed. Please try again later.',
            });
        }
    }
}
