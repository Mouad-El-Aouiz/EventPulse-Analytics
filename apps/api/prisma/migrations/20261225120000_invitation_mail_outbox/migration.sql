CREATE TYPE "invitation_mail_outbox_status" AS ENUM (
  'PENDING',
  'SENT',
  'FAILED'
);

CREATE TABLE "invitation_mail_outbox" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "invitation_id" UUID NOT NULL,
  "token_ciphertext" TEXT NOT NULL,
  "token_iv" VARCHAR(24) NOT NULL,
  "token_auth_tag" VARCHAR(32) NOT NULL,
  "status" "invitation_mail_outbox_status" NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "available_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "sent_at" TIMESTAMPTZ(3),
  "last_error_code" VARCHAR(100),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "invitation_mail_outbox_pkey"
    PRIMARY KEY ("id"),

  CONSTRAINT "invitation_mail_outbox_invitation_fk"
    FOREIGN KEY ("invitation_id")
    REFERENCES "invitations"("id")
    ON DELETE CASCADE
    ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "invitation_mail_outbox_invitation_uq"
  ON "invitation_mail_outbox"("invitation_id");

CREATE INDEX "invitation_mail_outbox_dispatch_idx"
  ON "invitation_mail_outbox"("status", "available_at", "created_at");

GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE "invitation_mail_outbox"
  TO "eventpulse_app";