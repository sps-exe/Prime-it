// Runs every migration on an in-memory Postgres with a stand-in for Supabase's auth schema,
// then attacks it the way a signed-in user could.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { uuid_ossp } from '@electric-sql/pglite/contrib/uuid_ossp';

const ME = '11111111-1111-1111-1111-111111111111';
const OTHER = '22222222-2222-2222-2222-222222222222';

test('a signed-in user cannot give themselves Pro or read keys', async () => {
    const db = new PGlite({ extensions: { uuid_ossp } });
    await db.exec(`
        create role anon; create role authenticated; create role service_role;
        create schema auth;
        create table auth.users (id uuid primary key);
        create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
        grant usage on schema public, auth to anon, authenticated;
        alter default privileges in schema public grant all on tables to anon, authenticated;
        alter default privileges in schema public grant execute on functions to anon, authenticated;
        insert into auth.users values ('${ME}'), ('${OTHER}');
    `);
    const dir = new URL('../supabase/migrations/', import.meta.url);
    for (const file of readdirSync(dir).sort()) await db.exec(readFileSync(new URL(file, dir), 'utf8'));
    await db.exec(`insert into public.license_keys (key) values ('GOOD-KEY'); insert into public.subscriptions (id, status) values ('${OTHER}', 'active');`);
    await db.exec(`set role authenticated; set test.uid = '${ME}';`);

    const fails = (sql: string) => assert.rejects(db.query(sql), undefined, sql);
    const rows = async (sql: string) => (await db.query<Record<string, unknown>>(sql)).rows;

    await fails(`insert into public.subscriptions (id, status) values ('${ME}', 'active')`);
    await fails(`select * from public.license_keys`);
    await fails(`update public.license_keys set user_id = '${ME}'`);
    await fails(`insert into public.user_data (user_id, data) values ('${ME}', '{}')`); // not Pro yet
    assert.deepEqual((await rows(`select public.check_subscription('${OTHER}') as s`))[0].s, { status: 'none' });
    assert.equal((await rows(`select public.claim_license_key('WRONG') as ok`))[0].ok, false);
    assert.equal((await rows(`select public.claim_license_key('GOOD-KEY') as ok`))[0].ok, true);
    assert.equal((await rows(`select public.claim_license_key('GOOD-KEY') as ok`))[0].ok, false);
    await db.query(`insert into public.user_data (user_id, data) values ('${ME}', '{"tasks":[]}')`);
    await fails(`insert into public.user_data (user_id, data) values ('${OTHER}', '{}')`);
    await db.exec(`set test.uid = '${OTHER}';`);
    assert.equal((await rows(`select * from public.user_data`)).length, 0);
    await db.exec(`reset role; set role anon; set test.uid = '';`);
    await fails(`select public.claim_license_key('GOOD-KEY')`);
    await fails(`truncate public.subscriptions`);

    // Only the owner makes keys, and a new one works once.
    await fails(`select public.new_key()`);
    await db.exec(`set role authenticated; set test.uid = '${ME}';`);
    await fails(`select public.new_key()`);
    await db.exec('reset role');
    const key = (await rows('select public.new_key() as k'))[0].k as string;
    assert.match(key, /^PRO-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/);
    await db.exec(`set role authenticated; set test.uid = '${ME}';`);
    assert.equal((await rows(`select public.claim_license_key('${key}') as ok`))[0].ok, true);
});
