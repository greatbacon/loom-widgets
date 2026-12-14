export const up = async (sql) => {
	await sql`
		create table if not exists jewelry (
			id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
			creator_sub text NOT NULL REFERENCES users (sub),
			title text NOT NULL,
			type text NOT NULL,
			description text NOT NULL DEFAULT '',
			orig_owner text NOT NULL DEFAULT '',
			current_owner text NOT NULL DEFAULT '',
			made text NOT NULL DEFAULT '',
			thumbnail text,
			created_at timestamptz NOT NULL DEFAULT now(),
			updated_at timestamptz
		)
	`;
};
