-- 2: visitors can only submit pending comments, and cannot read email addresses.
-- Update the plugin first (and re-export static sites): older scripts ask for
-- every column, which this refuses.

-- Gravatar needs only the hash of the trimmed, lowercased address.
CREATE OR REPLACE FUNCTION public.dm_si_email_hash(email text) RETURNS text
	LANGUAGE sql IMMUTABLE STRICT
	AS $$ SELECT encode(sha256(convert_to(nullif(lower(btrim(email)), ''), 'UTF8')), 'hex') $$;

ALTER TABLE public.comments
	ADD COLUMN IF NOT EXISTS author_email_hash text
	GENERATED ALWAYS AS (public.dm_si_email_hash(author_email)) STORED;

-- Column grants: visitors cannot read author_email, or choose id or created_at.
REVOKE ALL ON public.comments FROM anon, authenticated;
GRANT SELECT (id, post_id, author_name, author_email_hash, content, created_at, status)
	ON public.comments TO anon;
GRANT INSERT (post_id, author_name, author_email, content, status)
	ON public.comments TO anon;

DROP POLICY IF EXISTS "Anyone can insert comments" ON public.comments;
CREATE POLICY "Anyone can insert comments" ON public.comments
	FOR INSERT TO anon WITH CHECK (status = 'pending');

INSERT INTO public.dm_si_schema (version) VALUES (2) ON CONFLICT DO NOTHING;

NOTIFY pgrst, 'reload schema';
