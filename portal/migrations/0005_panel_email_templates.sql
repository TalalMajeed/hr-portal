-- Email templates for the panel availability poll, the meeting time, reminders and the panel
-- message thread. Databases bootstrapped earlier don't have them; HR's own edits are kept.
INSERT INTO email_templates (key, name, subject, body, updated_at) VALUES
  ('panel_poll', 'Panel availability poll', 'When can you join the {{round}} panel? {{position}}', 'Dear {{name}},

HR has offered these times for the {{round}} panel for {{position}}, in Pakistan time:

{{slots}}

Please mark every time you can attend:

{{link}}

DU Human Resources', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')),
  ('panel_time_set', 'Panel meeting time', 'Panel meeting time: {{position}}', 'Dear {{name}},

The {{round}} panel for {{position}} will meet at this time:

Date and time: {{when}}
Length: {{duration}}

The calendar invitation is attached. Please confirm that you can attend, or tell HR if you can''t:

{{link}}

DU Human Resources', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')),
  ('panel_reminder', 'Panel reminder', 'Reminder: {{task}} for {{position}}', 'Dear {{name}},

A reminder about the {{round}} panel for {{position}}: please {{task}}.

{{link}}

DU Human Resources', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')),
  ('panel_message', 'Panel message', '{{sender}} wrote to the {{round}} panel: {{position}}', 'Dear {{name}},

{{sender}} wrote to the {{round}} panel for {{position}}:

{{message}}

Reply in the portal, so everyone on the panel sees it:

{{link}}

DU Human Resources', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
ON CONFLICT (key) DO NOTHING;
