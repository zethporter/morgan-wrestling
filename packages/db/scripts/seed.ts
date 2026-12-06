#!/usr/bin/env bun
/**
 * Seeds the local app database with a small, realistic data set. Run via
 * `bun run db:seed:local` from the repo root; it refuses to run unless the
 * target is loopback. Idempotent: every row has a fixed id and conflicts are
 * ignored, so reruns never duplicate or overwrite edits made in the app.
 */
import { assertLoopback } from '../../../scripts/local-db';
import { createAppDb } from '../src/db';
import {
	calendarEvents,
	calendarEventTypes,
	calendars,
	quickLinks,
	settings,
	teamPages,
	teamQuickLinks,
	teams,
} from '../src/db/schema';

const url = assertLoopback(process.env.TURSO_CONNECTION_URL, 'TURSO_CONNECTION_URL');
const db = createAppDb(url, process.env.TURSO_TOKEN ?? '');

const BY = 'seed';
const audit = { createdBy: BY, updatedBy: BY };

const DAY = 24 * 60 * 60 * 1000;
/** `daysFromNow` days out at `hour`:00 local time. */
const at = (daysFromNow: number, hour: number) => {
	const d = new Date(Date.now() + daysFromNow * DAY);
	d.setHours(hour, 0, 0, 0);
	return d;
};

await db
	.insert(calendars)
	.values([
		{ id: 'cal-varsity', name: 'Varsity', color: '#7f1d1d', ...audit },
		{ id: 'cal-youth', name: 'Youth Club', color: '#1d4ed8', ...audit },
	])
	.onConflictDoNothing();

await db
	.insert(calendarEventTypes)
	.values([
		{ id: 1, name: 'Practice', calendarId: 'cal-varsity', color: '#16a34a' },
		{ id: 2, name: 'Meet', calendarId: 'cal-varsity', color: '#dc2626' },
		{ id: 3, name: 'Youth Practice', calendarId: 'cal-youth', color: '#0ea5e9' },
	])
	.onConflictDoNothing();

await db
	.insert(calendarEvents)
	.values([
		{
			id: 1,
			title: 'Varsity practice',
			location: 'Main gym',
			startTime: at(1, 15),
			endTime: at(1, 17),
			calendarId: 'cal-varsity',
			eventTypeId: 1,
			...audit,
		},
		{
			id: 2,
			title: 'Home dual meet',
			description: 'Weigh-ins at 4:00pm.',
			location: 'Main gym',
			startTime: at(5, 18),
			endTime: at(5, 21),
			calendarId: 'cal-varsity',
			eventTypeId: 2,
			...audit,
		},
		{
			id: 3,
			title: 'Regional tournament',
			location: 'County fairgrounds',
			startTime: at(12, 0),
			endTime: at(12, 23),
			allDay: true,
			calendarId: 'cal-varsity',
			eventTypeId: 2,
			...audit,
		},
		{
			id: 4,
			title: 'Youth practice',
			location: 'Auxiliary gym',
			startTime: at(2, 18),
			endTime: at(2, 19),
			calendarId: 'cal-youth',
			eventTypeId: 3,
			...audit,
		},
	])
	.onConflictDoNothing();

await db
	.insert(teams)
	.values([
		{
			id: 'team-varsity',
			name: 'Varsity',
			normalizedName: 'varsity',
			defaultCalendarId: 'cal-varsity',
		},
		{
			id: 'team-youth',
			name: 'Youth Club',
			normalizedName: 'youth-club',
			defaultCalendarId: 'cal-youth',
		},
	])
	.onConflictDoNothing();

await db
	.insert(teamPages)
	.values([
		{
			id: 1,
			teamId: 'team-varsity',
			title: 'Roster',
			sequenceNumber: 1,
			active: true,
			content: 'Sample roster page (seed data).',
			...audit,
		},
		{
			id: 2,
			teamId: 'team-varsity',
			title: 'Schedule',
			sequenceNumber: 2,
			active: true,
			content: 'Sample schedule page (seed data).',
			...audit,
		},
		{
			id: 3,
			teamId: 'team-youth',
			title: 'Welcome',
			sequenceNumber: 1,
			active: false,
			content: 'Draft page, not yet published (seed data).',
			...audit,
		},
	])
	.onConflictDoNothing();

await db
	.insert(quickLinks)
	.values([
		{ id: 1, title: 'Weigh-in rules', url: 'https://example.com/weigh-in', active: true, ...audit },
		{ id: 2, title: 'Sign-up form', url: 'https://example.com/signup', active: false, ...audit },
	])
	.onConflictDoNothing();

await db
	.insert(teamQuickLinks)
	.values([
		{
			id: 1,
			teamId: 'team-varsity',
			title: 'Team store',
			url: 'https://example.com/store',
			active: true,
			...audit,
		},
	])
	.onConflictDoNothing();

await db
	.insert(settings)
	.values({
		id: 'site',
		homeContent: 'Welcome to the local dev site (seed data).',
		defaultCalendar: 'cal-varsity',
	})
	.onConflictDoNothing();

console.log(
	'  ensured: 2 calendars, 3 event types, 4 events, 2 teams, 3 team pages, 2 quick links, 1 team link, site settings',
);
console.log('  (existing rows are left untouched)');
