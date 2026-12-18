import { Repo } from '$lib/db/repo';
import type {
	ImageSide,
	NewNumismaticItem,
	NumismaticFields,
	NumismaticItem
} from '$lib/system/numismatics/numismatic';

const log = console;

const COLUMNS = [
	'id',
	'creator_sub',
	'title',
	'type',
	'region',
	'code',
	'value',
	'issued',
	'description',
	'link',
	'obverse_image',
	'reverse_image',
	'created_at',
	'updated_at'
];

/** fixed map so user input is never interpolated as a column name */
const IMAGE_COLUMNS = { obverse: 'obverse_image', reverse: 'reverse_image' } as const;

export class NumismaticsRepo extends Repo {
	async findAll(): Promise<NumismaticItem[]> {
		log.debug('[findAll] numismatics');
		return this.sql<NumismaticItem[]>`
			SELECT ${this.sql(COLUMNS)}
			FROM numismatics
			ORDER BY region, code, created_at, id
		`;
	}

	async findById(id: string): Promise<NumismaticItem | undefined> {
		log.debug(`[findById] numismatics ${id}`);
		const data = await this.sql<NumismaticItem[]>`
			SELECT ${this.sql(COLUMNS)}
			FROM numismatics
			WHERE id = ${id}
		`;
		return data[0];
	}

	async findByImage(file: string): Promise<NumismaticItem | undefined> {
		log.debug(`[findByImage] numismatics ${file}`);
		const data = await this.sql<NumismaticItem[]>`
			SELECT ${this.sql(COLUMNS)}
			FROM numismatics
			WHERE obverse_image = ${file} OR reverse_image = ${file}
		`;
		return data[0];
	}

	async create(creatorSub: string, fields: NewNumismaticItem): Promise<NumismaticItem> {
		log.debug(`[create] numismatics for ${creatorSub}`);
		const data = await this.sql<NumismaticItem[]>`
			INSERT INTO numismatics (
				creator_sub, title, type, region, code, value, issued, description, link
			)
			VALUES (
				${creatorSub},
				${fields.title},
				${fields.type},
				${fields.region},
				${fields.code},
				coalesce(${fields.value ?? null}, ''),
				coalesce(${fields.issued ?? null}, ''),
				coalesce(${fields.description ?? null}, ''),
				coalesce(${fields.link ?? null}, '')
			)
			RETURNING ${this.sql(COLUMNS)}
		`;
		return data[0];
	}

	async update(
		id: string,
		changes: Partial<NumismaticFields>
	): Promise<NumismaticItem | undefined> {
		log.debug(`[update] numismatics ${id}`, changes);
		return this.sql.begin(async (sql) => {
			const current = (
				await sql<NumismaticItem[]>`
					SELECT ${sql(COLUMNS)}
					FROM numismatics
					WHERE id = ${id}
					FOR UPDATE
				`
			)[0];
			if (!current) return undefined;

			const next = { ...current, ...changes };
			const data = await sql<NumismaticItem[]>`
				UPDATE numismatics
				SET title = ${next.title}, type = ${next.type}, region = ${next.region},
					code = ${next.code}, value = ${next.value}, issued = ${next.issued},
					description = ${next.description}, link = ${next.link}, updated_at = now()
				WHERE id = ${id}
				RETURNING ${sql(COLUMNS)}
			`;
			return data[0];
		});
	}

	/** `previous` is read under the row lock, so concurrent uploads cannot replace the same file */
	async setImage(
		id: string,
		side: ImageSide,
		file: string
	): Promise<{ item: NumismaticItem; previous: string | null } | undefined> {
		log.debug(`[setImage] numismatics ${id} ${side} ${file}`);
		const column = IMAGE_COLUMNS[side];
		if (!column) throw new Error(`unknown image side: ${side}`);
		return this.sql.begin(async (sql) => {
			const current = (
				await sql<{ obverse_image: string | null; reverse_image: string | null }[]>`
					SELECT obverse_image, reverse_image FROM numismatics WHERE id = ${id} FOR UPDATE
				`
			)[0];
			if (!current) return undefined;

			const data = await sql<NumismaticItem[]>`
				UPDATE numismatics
				SET ${sql({ [column]: file })}, updated_at = now()
				WHERE id = ${id}
				RETURNING ${sql(COLUMNS)}
			`;
			return { item: data[0], previous: current[column] };
		});
	}

	async delete(id: string): Promise<NumismaticItem | undefined> {
		log.debug(`[delete] numismatics ${id}`);
		const data = await this.sql<NumismaticItem[]>`
			DELETE FROM numismatics WHERE id = ${id} RETURNING ${this.sql(COLUMNS)}
		`;
		return data[0];
	}
}
