-- docs/specs/168-consent-and-waiver.md: the date-stamped record that a person accepted a version of a consent document
-- (terms and waiver, and consent to name visibility). Append-only: the application never updates or deletes a row; a new
-- version of the wording adds a new row. Not part of the access model and carries no permission.
CREATE TABLE consent_acceptance (
    id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    person_id                 UUID        NOT NULL REFERENCES person(id),
    document_key              VARCHAR(64) NOT NULL,
    document_version          VARCHAR(32) NOT NULL,
    terms_accepted            BOOLEAN     NOT NULL,
    name_visibility_accepted  BOOLEAN     NOT NULL,
    accepted_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ux_consent_person_document_version UNIQUE (person_id, document_key, document_version),
    -- legal-record insurance: a row exists only for a full acceptance (the unique index already leads with person_id)
    CONSTRAINT ck_consent_both_ticks CHECK (terms_accepted AND name_visibility_accepted)
);
