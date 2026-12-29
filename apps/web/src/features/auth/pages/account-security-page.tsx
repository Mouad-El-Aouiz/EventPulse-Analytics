
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Monitor, RefreshCw, Shield, ShieldCheck, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/layout/page-header';
import { sessionManager } from '@/features/auth/session/session-manager';
import type { AuthSession } from '../api/auth.api';
import { notifyError, notifySuccess } from '@/stores/notification.store';

function formatSessionDate(value: string): string {
    return new Intl.DateTimeFormat('fr-FR', {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(new Date(value));
}

function getDeviceLabel(userAgent: string | null): string {
    if (!userAgent) return 'Appareil non identifié';

    if (/android/i.test(userAgent)) return 'Android';
    if (/iphone|ipad|ipod/i.test(userAgent)) return 'iPhone / iPad';
    if (/windows/i.test(userAgent)) return 'Windows';
    if (/macintosh|mac os/i.test(userAgent)) return 'Mac';
    if (/linux/i.test(userAgent)) return 'Linux';

    return 'Appareil inconnu';
}

function SessionDeviceIcon({ userAgent }: { userAgent: string | null }) {
    const isMobile = /android|iphone|ipad|ipod/i.test(userAgent ?? '');

    return isMobile ? (
        <Smartphone aria-hidden="true" className="size-5" />
    ) : (
        <Monitor aria-hidden="true" className="size-5" />
    );
}

export function AccountSecurityPage() {
    const navigate = useNavigate();
    const [sessions, setSessions] = useState<AuthSession[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [revokingId, setRevokingId] = useState<string | null>(null);
    const [loggingOutAll, setLoggingOutAll] = useState(false);

    async function loadSessions(showRefresh = false): Promise<void> {
        if (showRefresh) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }

        setError(null);

        try {
            const result = await sessionManager.fetchSessions();
            setSessions(result);
        } catch {
            setError('Impossible de charger vos sessions. Réessayez.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }

    useEffect(() => {
        void loadSessions();

        // Le chargement initial est volontairement effectué une seule fois.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    async function handleRevoke(session: AuthSession): Promise<void> {
        const message = session.current
            ? 'Vous allez être déconnecté de cet appareil. Continuer ?'
            : 'Voulez-vous révoquer cette session ?';

        if (!window.confirm(message)) return;

        setRevokingId(session.id);

        try {
            await sessionManager.revokeSession(session.id);

            if (session.current) {
                notifySuccess('Votre session a été révoquée.');
                navigate('/login', { replace: true });
                return;
            }

            setSessions((current) => current.filter((item) => item.id !== session.id));
            notifySuccess('La session a été révoquée.');
        } catch {
            notifyError('Impossible de révoquer cette session.');
        } finally {
            setRevokingId(null);
        }
    }
    async function handleLogoutAll(): Promise<void> {
        if (
            !window.confirm(
                'Toutes vos sessions seront révoquées, y compris celle de cet appareil. Continuer ?',
            )
        ) {
            return;
        }

        setLoggingOutAll(true);

        try {
            await sessionManager.logoutAll();
            navigate('/login', { replace: true });
        } catch {
            notifyError('Impossible de révoquer toutes vos sessions. Réessayez.');
            setLoggingOutAll(false);
        }
    }

    return (
        <div className="space-y-6">
            <PageHeader
                eyebrow="Compte"
                title="Sécurité du compte"
                description="Consultez les appareils connectés à votre compte et gérez vos sessions actives."
                actions={
                    <Button
                        type="button"
                        variant="outline"
                        disabled={loading || refreshing}
                        onClick={() => void loadSessions(true)}
                    >
                        <RefreshCw
                            aria-hidden="true"
                            className={`mr-2 size-4 ${refreshing ? 'animate-spin' : ''}`}
                        />
                        Actualiser
                    </Button>
                }
            />

            <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
                <div className="flex items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                        <ShieldCheck aria-hidden="true" className="size-5" />
                    </span>
                    <div>
                        <h2 className="text-sm font-semibold text-foreground">Sessions actives</h2>
                        <p className="mt-1 text-sm leading-5 text-muted-foreground">
                            Chaque session représente un appareil ou un navigateur connecté à votre compte.
                            Vous pouvez révoquer individuellement les sessions que vous ne reconnaissez pas.
                        </p>
                    </div>
                </div>
            </section>

            {error !== null ? (
                <div
                    role="alert"
                    className="flex items-start gap-3 rounded-lg border border-danger-border bg-danger-soft px-4 py-3 text-sm text-danger"
                >
                    <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    <p>{error}</p>
                </div>
            ) : null}

            {loading ? (
                <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
                    Chargement des sessions…
                </div>
            ) : error !== null ? (
                <div className="rounded-xl border border-border bg-card p-5">
                    <Button type="button" variant="outline" onClick={() => void loadSessions()}>
                        Réessayer
                    </Button>
                </div>
            ) : sessions.length === 0 ? (
                <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
                    Aucune session active trouvée.
                </div>
            ) : (
                <section className="space-y-3" aria-label="Liste des sessions actives">
                    {sessions.map((session) => (
                        <article
                            key={session.id}
                            className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5"
                        >
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                                <div className="flex min-w-0 items-start gap-3">
                                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                                        <SessionDeviceIcon userAgent={session.userAgent} />
                                    </span>

                                    <div className="min-w-0 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h3 className="text-sm font-semibold text-foreground">
                                                {getDeviceLabel(session.userAgent)}
                                            </h3>
                                            {session.current ? (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-xs font-medium text-success">
                                                    <Shield aria-hidden="true" className="size-3" />
                                                    Session actuelle
                                                </span>
                                            ) : null}
                                        </div>

                                        <p className="text-xs text-muted-foreground">
                                            Adresse IP : {session.ipAddress ?? 'Non disponible'}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            Dernière activité :{' '}
                                            {session.lastUsedAt
                                                ? formatSessionDate(session.lastUsedAt)
                                                : 'Non disponible'}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            Créée le : {formatSessionDate(session.createdAt)}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            Expire le : {formatSessionDate(session.expiresAt)}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            Expiration absolue : {formatSessionDate(session.absoluteExpiresAt)}
                                        </p>
                                    </div>
                                </div>

                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={revokingId !== null || loggingOutAll}
                                    onClick={() => void handleRevoke(session)}
                                    className="shrink-0"
                                >
                                    {revokingId === session.id
                                        ? 'Révocation…'
                                        : session.current
                                            ? 'Déconnecter cet appareil'
                                            : 'Révoquer'}
                                </Button>
                            </div>
                        </article>
                    ))}
                </section>
            )}

            <section className="rounded-xl border border-danger-border bg-card p-5">
                <h2 className="text-sm font-semibold text-foreground">Déconnexion globale</h2>
                <p className="mt-1 text-sm leading-5 text-muted-foreground">
                    Révoque toutes les sessions actives, y compris celle de cet appareil. Vous devrez vous
                    reconnecter pour accéder à votre compte.
                </p>
                <Button
                    type="button"
                    variant="danger"
                    className="mt-4"
                    disabled={loggingOutAll || loading || sessions.length === 0}
                    onClick={() => void handleLogoutAll()}
                >
                    {loggingOutAll ? 'Déconnexion…' : 'Déconnecter tous les appareils'}
                </Button>
            </section>
        </div>
    );
}
