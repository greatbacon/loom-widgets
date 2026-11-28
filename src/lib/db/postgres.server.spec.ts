import { describe, it, expect, vi, beforeEach } from 'vitest';

const env = vi.hoisted(() => ({}) as Record<string, string | undefined>);
vi.mock('$env/dynamic/private', () => ({ env }));

// options are read at import time, so re-import after changing env
const load = () => import('./postgres.server');

describe('getSql', () => {
	beforeEach(() => {
		vi.resetModules();
		delete (globalThis as { loomSql?: unknown }).loomSql;
		for (const key of Object.keys(env)) delete env[key];
	});

	it('returns the same pool on every call', async () => {
		const { getSql } = await load();
		expect(getSql()).toBe(getSql());
	});

	it('reuses the pool after the module is reloaded', async () => {
		const first = (await load()).getSql();
		vi.resetModules();
		expect((await load()).getSql()).toBe(first);
	});

	it.each([
		[undefined, 10],
		['', 10],
		['5', 5]
	])('with PGMAX=%j has a maximum of %i', async (value, expected) => {
		env.PGMAX = value;
		const { getSql } = await load();
		expect(getSql().options.max).toBe(expected);
	});

	it.each([
		[undefined, 'loom-widgets'],
		['custom-name', 'custom-name']
	])('with PGAPPNAME=%j is labelled %s', async (value, expected) => {
		env.PGAPPNAME = value;
		const { getSql } = await load();
		expect(getSql().options.connection.application_name).toBe(expected);
	});

	it('is shared between service instances', async () => {
		await load();
		const { UsersService } = await import('$lib/system/users/usersService.server');
		expect(new UsersService().usersRepo.sql).toBe(new UsersService().usersRepo.sql);
		const { TicketsService } = await import('$lib/system/tickets/ticketsService.server');
		expect(new TicketsService().ticketsRepo.sql).toBe(new UsersService().usersRepo.sql);
	});
});
