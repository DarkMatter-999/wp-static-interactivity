-- 5: search results ordered by relevance, newest first among equals.
-- Update the plugin and run this before re-exporting: the new scripts call it.
-- prefix: "query" is a tsquery such as 'dark:* & mat:*'; otherwise it is the
-- text as typed.

CREATE OR REPLACE FUNCTION public.dm_si_search(query text, prefix boolean DEFAULT true)
	RETURNS SETOF public.search_index
	LANGUAGE sql STABLE
	AS $$
		SELECT s.*
		FROM public.search_index AS s,
			LATERAL (SELECT CASE
				WHEN prefix THEN to_tsquery('simple', query)
				ELSE websearch_to_tsquery('simple', query)
			END AS terms) AS t
		WHERE s.search_vector @@ t.terms
		ORDER BY ts_rank(s.search_vector, t.terms) DESC, s.published_at DESC NULLS LAST, s.post_id DESC
	$$;

GRANT EXECUTE ON FUNCTION public.dm_si_search(text, boolean) TO anon, service_role;

INSERT INTO public.dm_si_schema (version) VALUES (5) ON CONFLICT DO NOTHING;

NOTIFY pgrst, 'reload schema';
