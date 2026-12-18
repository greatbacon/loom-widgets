export const up = async (sql) => {
	await sql`
		create table if not exists numismatics (
			id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
			creator_sub text NOT NULL REFERENCES users (sub),
			title text NOT NULL,
			type text NOT NULL,
			region text NOT NULL,
			code text NOT NULL,
			value text NOT NULL DEFAULT '',
			issued text NOT NULL DEFAULT '',
			description text NOT NULL DEFAULT '',
			link text NOT NULL DEFAULT '',
			obverse_image text,
			reverse_image text,
			created_at timestamptz NOT NULL DEFAULT now(),
			updated_at timestamptz
		)
	`;
};
