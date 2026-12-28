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

    // Automatic UPI: visitors and users can neither read the phone key nor invent a payment.
    await db.exec(`set role authenticated; set test.uid = '${ME}';`);
    await fails(`select * from public.upi_phone`);
    await fails(`select public.upi_paid('111111111111', 39801)`);
    await fails(`select public.upi_order('${ME}')`);

    await db.exec(`reset role; delete from public.subscriptions;`);
    const order = async (id: string) => (await rows(`select public.upi_order('${id}') as p`))[0].p as number;
    const paid = async (ref: string, paise: number) => (await rows(`select public.upi_paid('${ref}', ${paise}) as ok`))[0].ok;
    const mine = await order(ME), theirs = await order(OTHER);
    assert.ok(mine >= 39801 && mine <= 39899 && mine !== theirs && (await order(ME)) === mine);
    assert.equal(await paid('100000000001', 39900), false); // nobody was asked for that amount
    assert.equal(await paid('100000000002', mine), true);
    assert.deepEqual((await rows(`select id from public.subscriptions where status = 'active'`)).map((r) => r.id), [ME]);
    await db.exec(`delete from public.subscriptions`);
    await order(ME);
    await db.exec(`update public.upi_orders set paise = ${mine} where user_id = '${ME}'`);
    assert.equal(await paid('100000000002', mine), false); // the same SMS twice counts once
});
