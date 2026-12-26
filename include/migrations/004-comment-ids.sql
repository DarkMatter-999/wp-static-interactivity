-- 4: Supabase assigns every comment id. Older plugin versions sent WordPress
-- ids, which left the sequence behind and made new comments fail as duplicates.
-- Moves the sequence past the highest id in use, never backwards.

SELECT setval(seq, GREATEST(nextval(seq), (SELECT coalesce(max(id), 0) FROM public.comments)))
FROM (SELECT pg_get_serial_sequence('public.comments', 'id')::regclass AS seq) AS comments_id;

INSERT INTO public.dm_si_schema (version) VALUES (4) ON CONFLICT DO NOTHING;
