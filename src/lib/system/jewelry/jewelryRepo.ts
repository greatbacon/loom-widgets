import { Repo } from '$lib/db/repo';
import type { JewelryFields, JewelryPiece, NewJewelryPiece } from '$lib/system/jewelry/jewelry';

const log = console;

const COLUMNS = [
	'id',
	'creator_sub',
	'title',
	'type',
	'description',
	'orig_owner',
	'current_owner',
	'made',
	'thumbnail',
	'created_at',
	'updated_at'
];

export class JewelryRepo extends Repo {
	async findAll(): Promise<JewelryPiece[]> {
		log.debug('[findAll] jewelry');
		return this.sql<JewelryPiece[]>`
			SELECT ${this.sql(COLUMNS)}
			FROM jewelry
			ORDER BY created_at, id
		`;
	}

	async findById(id: string): Promise<JewelryPiece | undefined> {
		log.debug(`[findById] jewelry ${id}`);
		const data = await this.sql<JewelryPiece[]>`
			SELECT ${this.sql(COLUMNS)}
			FROM jewelry
			WHERE id = ${id}
		`;
		return data[0];
	}

	async findByThumbnail(file: string): Promise<JewelryPiece | undefined> {
		log.debug(`[findByThumbnail] jewelry ${file}`);
		const data = await this.sql<JewelryPiece[]>`
			SELECT ${this.sql(COLUMNS)}
			FROM jewelry
			WHERE thumbnail = ${file}
		`;
		return data[0];
	}

	async create(creatorSub: string, fields: NewJewelryPiece): Promise<JewelryPiece> {
		log.debug(`[create] jewelry for ${creatorSub}`);
		const data = await this.sql<JewelryPiece[]>`
			INSERT INTO jewelry (
				creator_sub, title, type, description, orig_owner, current_owner, made
			)
			VALUES (
				${creatorSub},
				${fields.title},
				${fields.type},
				coalesce(${fields.description ?? null}, ''),
				coalesce(${fields.orig_owner ?? null}, ''),
				coalesce(${fields.current_owner ?? null}, ''),
				coalesce(${fields.made ?? null}, '')
			)
			RETURNING ${this.sql(COLUMNS)}
		`;
		return data[0];
	}

	async update(id: string, changes: Partial<JewelryFields>): Promise<JewelryPiece | undefined> {
		log.debug(`[update] jewelry ${id}`, changes);
		return this.sql.begin(async (sql) => {
			const current = (
				await sql<JewelryPiece[]>`
					SELECT ${sql(COLUMNS)}
					FROM jewelry
					WHERE id = ${id}
					FOR UPDATE
				`
			)[0];
			if (!current) return undefined;

			const next = { ...current, ...changes };
			const data = await sql<JewelryPiece[]>`
				UPDATE jewelry
				SET title = ${next.title}, type = ${next.type}, description = ${next.description},
					orig_owner = ${next.orig_owner}, current_owner = ${next.current_owner},
					made = ${next.made}, updated_at = now()
				WHERE id = ${id}
				RETURNING ${sql(COLUMNS)}
			`;
			return data[0];
		});
	}

	/** `previous` is read under the row lock, so concurrent uploads cannot replace the same file */
	async setThumbnail(
		id: string,
		file: string
	): Promise<{ piece: JewelryPiece; previous: string | null } | undefined> {
		log.debug(`[setThumbnail] jewelry ${id} ${file}`);
		return this.sql.begin(async (sql) => {
			const current = (
				await sql<{ thumbnail: string | null }[]>`
					SELECT thumbnail FROM jewelry WHERE id = ${id} FOR UPDATE
				`
			)[0];
			if (!current) return undefined;

			const data = await sql<JewelryPiece[]>`
				UPDATE jewelry
				SET thumbnail = ${file}, updated_at = now()
				WHERE id = ${id}
				RETURNING ${sql(COLUMNS)}
			`;
			return { piece: data[0], previous: current.thumbnail };
		});
	}

	async delete(id: string): Promise<JewelryPiece | undefined> {
		log.debug(`[delete] jewelry ${id}`);
		const data = await this.sql<JewelryPiece[]>`
			DELETE FROM jewelry WHERE id = ${id} RETURNING ${this.sql(COLUMNS)}
		`;
		return data[0];
	}
}
