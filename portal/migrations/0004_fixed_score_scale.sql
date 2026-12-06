-- Every rubric criterion is now scored 0 to 10. Scores given on another scale are converted in
-- proportion (score x 10 / that criterion's old maximum), to the nearest half mark, using the
-- position's current rubric. Scores already out of 10 stay as they are.
WITH rubric AS (
  SELECT DISTINCT ON (position_id) position_id, content
  FROM position_docs
  WHERE kind = 'rubric'
  ORDER BY position_id, version DESC
),
items AS (
  SELECT r.position_id, rd.key AS round, i ->> 'key' AS item_key, NULLIF((i ->> 'maxScore')::numeric, 0) AS max_score
  FROM rubric r
  CROSS JOIN LATERAL jsonb_each(r.content) rd
  CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(rd.value) = 'array' THEN rd.value ELSE '[]'::jsonb END) i
  WHERE i ? 'maxScore'
)
UPDATE review_assignments ra
SET scores = (
  SELECT COALESCE(jsonb_object_agg(
    s.key,
    CASE
      WHEN it.max_score IS NULL OR it.max_score = 10 OR jsonb_typeof(s.value) <> 'number' THEN s.value
      ELSE to_jsonb((LEAST(10, round((s.value::text)::numeric * 10 / it.max_score * 2) / 2))::float8)
    END
  ), '{}'::jsonb)
  FROM jsonb_each(ra.scores) s
  LEFT JOIN items it ON it.position_id = a.position_id AND it.round = 'shortlisting' AND it.item_key = s.key
)
FROM applications a
WHERE a.id = ra.application_id AND ra.scores <> '{}'::jsonb;
--> statement-breakpoint
WITH rubric AS (
  SELECT DISTINCT ON (position_id) position_id, content
  FROM position_docs
  WHERE kind = 'rubric'
  ORDER BY position_id, version DESC
),
items AS (
  SELECT r.position_id, rd.key AS round, i ->> 'key' AS item_key, NULLIF((i ->> 'maxScore')::numeric, 0) AS max_score
  FROM rubric r
  CROSS JOIN LATERAL jsonb_each(r.content) rd
  CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(rd.value) = 'array' THEN rd.value ELSE '[]'::jsonb END) i
  WHERE i ? 'maxScore'
)
UPDATE evaluations ev
SET scores = (
  SELECT COALESCE(jsonb_object_agg(
    s.key,
    CASE
      WHEN it.max_score IS NULL OR it.max_score = 10 OR jsonb_typeof(s.value) <> 'number' THEN s.value
      ELSE to_jsonb((LEAST(10, round((s.value::text)::numeric * 10 / it.max_score * 2) / 2))::float8)
    END
  ), '{}'::jsonb)
  FROM jsonb_each(ev.scores) s
  LEFT JOIN items it ON it.position_id = a.position_id AND it.round = ev.round AND it.item_key = s.key
)
FROM applications a
WHERE a.id = ev.application_id AND ev.scores <> '{}'::jsonb;
