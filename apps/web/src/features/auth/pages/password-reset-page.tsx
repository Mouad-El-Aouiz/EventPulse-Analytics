import {
    Activity,
    AlertCircle,
    CheckCircle2,
    Loader2,
} from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authApi } from '../api/auth.api';

export function PasswordResetPage() {
    const [searchParams] = useSearchParams();
    const submissionLock = useRef(false);

    const token = searchParams.get('token') ?? '';
    const hasToken = token.length > 0;
    const tokenIsValid = token.length >= 20 && token.length <= 512;

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');

    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [requestSent, setRequestSent] = useState(false);
    const [resetCompleted, setResetCompleted] = useState(false);

    async function handleRequest(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (submissionLock.current) return;

        setError(null);
        submissionLock.current = true;
        setSubmitting(true);

        try {
            await authApi.requestPasswordReset(email.trim().toLowerCase());
            setRequestSent(true);
        } catch {
            setError('Impossible de traiter la demande. Réessayez ultérieurement.');
        } finally {
            submissionLock.current = false;
            setSubmitting(false);
        }
    }

    async function handleReset(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (submissionLock.current) return;

        setError(null);

        if (!tokenIsValid) {
            setError('Ce lien de réinitialisation est invalide.');
            return;
        }

        if (password.length < 12 || password.length > 128) {
            setError('Le mot de passe doit contenir entre 12 et 128 caractères.');
            return;
        }

        if (password !== confirmPassword) {
            setError('Les deux mots de passe ne correspondent pas.');
            return;
        }

        submissionLock.current = true;
        setSubmitting(true);

        try {
            await authApi.resetPassword({
                token,
                newPassword: password,
            });

            setResetCompleted(true);
            setPassword('');
            setConfirmPassword('');
        } catch {
            setError(
                'Le lien est invalide, expiré ou déjà utilisé. Demandez un nouveau lien.',
            );
        } finally {
            submissionLock.current = false;
            setSubmitting(false);
        }
    }

    const title = hasToken
        ? 'Nouveau mot de passe'
        : 'Mot de passe oublié ?';

    return (
        <main className="flex min-h-dvh items-center justify-center px-4 py-12 sm:px-6">
            <div className="w-full max-w-md">
                <div className="mb-8 flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
                        <Activity aria-hidden="true" className="size-5" strokeWidth={1.5} />
                    </span>
                    <div>
                        <p className="text-caption uppercase tracking-wider text-muted-foreground">
                            EventPulse Analytics
                        </p>
                        <h1 className="text-xl font-semibold tracking-tight text-foreground">
                            {title}
                        </h1>
                    </div>
                </div>

                <section className="rounded-xl border border-border bg-card p-6 shadow-sm sm:p-8">
                    <p className="mb-6 text-sm leading-6 text-muted-foreground">
                        {hasToken
                            ? 'Choisissez un nouveau mot de passe pour votre compte.'
                            : 'Saisissez votre adresse e-mail pour recevoir un lien de réinitialisation.'}
                    </p>

                    {error !== null && (
                        <div
                            className="mb-5 flex gap-3 rounded-lg border border-danger-border bg-danger-soft px-4 py-3 text-sm text-danger"
                            role="alert"
                        >
                            <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                            <p>{error}</p>
                        </div>
                    )}

                    {!hasToken && requestSent ? (
                        <div
                            className="flex gap-3 rounded-lg border border-border bg-muted/30 px-4 py-3 text-sm text-foreground"
                            role="status"
                        >
                            <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                            <p>
                                Si cette adresse correspond à un compte actif, un e-mail
                                contenant les instructions de réinitialisation vous sera envoyé.
                                Vérifiez également vos courriers indésirables.
                            </p>
                        </div>
                    ) : resetCompleted ? (
                        <div className="flex flex-col gap-4">
                            <div
                                className="flex gap-3 rounded-lg border border-border bg-muted/30 px-4 py-3 text-sm text-foreground"
                                role="status"
                            >
                                <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                                <p>
                                    Votre mot de passe a été modifié. Vos anciennes sessions ont
                                    été révoquées.
                                </p>
                            </div>
                            <Link
                                to="/login"
                                className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-brand-700"
                            >
                                Retour à la connexion
                            </Link>
                        </div>
                    ) : !hasToken ? (
                        <form className="flex flex-col gap-5" onSubmit={handleRequest}>
                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="reset-email" className="text-sm font-medium text-foreground">
                                    Adresse e-mail
                                </label>
                                <input
                                    id="reset-email"
                                    type="email"
                                    autoComplete="email"
                                    maxLength={320}
                                    required
                                    value={email}
                                    onChange={(event) => setEmail(event.target.value)}
                                    disabled={submitting}
                                    className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground shadow-sm"
                                    placeholder="vous@organisation.fr"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={submitting}
                                className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {submitting && <Loader2 className="size-4 animate-spin" />}
                                {submitting ? 'Envoi en cours…' : 'Envoyer le lien'}
                            </button>
                        </form>
                    ) : !tokenIsValid ? (
                        <div className="text-sm text-danger" role="alert">
                            Le lien de réinitialisation est absent ou invalide. Demandez un
                            nouveau lien.
                        </div>
                    ) : (
                        <form className="flex flex-col gap-5" onSubmit={handleReset}>
                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="reset-password" className="text-sm font-medium text-foreground">
                                    Nouveau mot de passe
                                </label>
                                <input
                                    id="reset-password"
                                    type="password"
                                    autoComplete="new-password"
                                    minLength={12}
                                    maxLength={128}
                                    required
                                    value={password}
                                    onChange={(event) => setPassword(event.target.value)}
                                    disabled={submitting}
                                    className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground shadow-sm"
                                />
                                <p className="text-xs text-muted-foreground">
                                    Entre 12 et 128 caractères.
                                </p>
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="reset-confirm-password" className="text-sm font-medium text-foreground">
                                    Confirmer le mot de passe
                                </label>
                                <input
                                    id="reset-confirm-password"
                                    type="password"
                                    autoComplete="new-password"
                                    maxLength={128}
                                    required
                                    value={confirmPassword}
                                    onChange={(event) => setConfirmPassword(event.target.value)}
                                    disabled={submitting}
                                    className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground shadow-sm"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={submitting}
                                className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {submitting && <Loader2 className="size-4 animate-spin" />}
                                {submitting ? 'Modification…' : 'Modifier le mot de passe'}
                            </button>
                        </form>
                    )}

                    <div className="mt-6 border-t border-border pt-4 text-center text-sm text-muted-foreground">
                        <Link to="/login" className="font-medium text-primary hover:underline">
                            Retour à la connexion
                        </Link>
                    </div>
                </section>
            </div>
        </main>
    );
}