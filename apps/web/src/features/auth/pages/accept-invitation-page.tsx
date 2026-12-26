
import { Activity, AlertCircle, Loader2, UserPlus } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { sessionManager } from '../session/session-manager';
import { getInvitationAcceptErrorMessage } from '../utils/auth-errors';

export function AcceptInvitationPage() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const submissionLock = useRef(false);

    const token = searchParams.get('token') ?? '';

    const [displayName, setDisplayName] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const tokenIsValid = token.length >= 20 && token.length <= 512;

    async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
        event.preventDefault();

        if (submissionLock.current) {
            return;
        }

        setError(null);

        if (!tokenIsValid) {
            setError('Le lien d’invitation est absent ou invalide.');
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
            await sessionManager.acceptInvitation({
                token,
                password,
                ...(displayName.trim().length > 0
                    ? { displayName: displayName.trim() }
                    : {}),
            });

            navigate('/overview', { replace: true });
        } catch (submitError) {
            if (
                submitError instanceof Error &&
                submitError.message === 'INVITATION_ACCEPTED_SESSION_UNAVAILABLE'
            ) {
                setError(
                    'Votre invitation a bien été acceptée. Votre session n’a pas pu être initialisée. Réessayez de vous connecter.',
                );
            } else {
                setError(getInvitationAcceptErrorMessage(submitError));
            }
        } finally {
            submissionLock.current = false;
            setSubmitting(false);
        }
    }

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
                            Accepter l’invitation
                        </h1>
                    </div>
                </div>

                <section className="rounded-xl border border-border bg-card p-6 shadow-sm sm:p-8">
                    <p className="mb-6 text-sm leading-6 text-muted-foreground">
                        Définissez votre mot de passe pour rejoindre votre organisation.
                    </p>

                    {!tokenIsValid ? (
                        <div
                            className="flex gap-3 rounded-lg border border-danger-border bg-danger-soft px-4 py-3 text-sm text-danger"
                            role="alert"
                        >
                            <AlertCircle className="mt-0.5 size-4 shrink-0" />
                            <p>
                                Le lien d’invitation est absent ou invalide. Demandez à
                                l’administrateur de votre organisation de vous envoyer une
                                nouvelle invitation.
                            </p>
                        </div>
                    ) : (
                        <form className="flex flex-col gap-5" noValidate onSubmit={handleSubmit}>
                            {error !== null && (
                                <div
                                    className="flex gap-3 rounded-lg border border-danger-border bg-danger-soft px-4 py-3 text-sm text-danger"
                                    role="alert"
                                >
                                    <AlertCircle className="mt-0.5 size-4 shrink-0" />
                                    <p>{error}</p>
                                </div>
                            )}

                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="invitation-display-name" className="text-sm font-medium text-foreground">
                                    Nom d’affichage <span className="text-muted-foreground">(facultatif)</span>
                                </label>
                                <input
                                    id="invitation-display-name"
                                    name="displayName"
                                    type="text"
                                    autoComplete="name"
                                    maxLength={120}
                                    value={displayName}
                                    onChange={(event) => setDisplayName(event.target.value)}
                                    className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground shadow-sm"
                                    placeholder="Votre nom"
                                    disabled={submitting}
                                />
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="invitation-password" className="text-sm font-medium text-foreground">
                                    Nouveau mot de passe
                                </label>
                                <input
                                    id="invitation-password"
                                    name="password"
                                    type="password"
                                    autoComplete="new-password"
                                    minLength={12}
                                    maxLength={128}
                                    required
                                    value={password}
                                    onChange={(event) => setPassword(event.target.value)}
                                    className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground shadow-sm"
                                    disabled={submitting}
                                />
                                <p className="text-xs text-muted-foreground">
                                    Entre 12 et 128 caractères.
                                </p>
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label htmlFor="invitation-confirm-password" className="text-sm font-medium text-foreground">
                                    Confirmer le mot de passe
                                </label>
                                <input
                                    id="invitation-confirm-password"
                                    name="confirmPassword"
                                    type="password"
                                    autoComplete="new-password"
                                    maxLength={128}
                                    required
                                    value={confirmPassword}
                                    onChange={(event) => setConfirmPassword(event.target.value)}
                                    className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground shadow-sm"
                                    disabled={submitting}
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={submitting}
                                aria-busy={submitting}
                                className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {submitting ? (
                                    <Loader2 className="size-4 animate-spin" />
                                ) : (
                                    <UserPlus className="size-4" />
                                )}
                                {submitting ? 'Acceptation en cours…' : 'Accepter et rejoindre'}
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
