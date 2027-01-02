-- 3: post type, date and categories in the search index.
-- Run "Replace All Search Data" afterwards to fill them for existing posts.

ALTER TABLE public.search_index
	ADD COLUMN IF NOT EXISTS post_type TEXT,
	ADD COLUMN IF NOT EXISTS published_at TIMESTAMP WITH TIME ZONE,
	ADD COLUMN IF NOT EXISTS categories JSONB NOT NULL DEFAULT '[]'::jsonb;

INSERT INTO public.dm_si_schema (version) VALUES (3) ON CONFLICT DO NOTHING;

NOTIFY pgrst, 'reload schema';
