import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, DataSource, EntityManager, In, Repository } from 'typeorm';
import { NormalizedEvent } from './types.js';
import { BookmakerEventRepository } from '../database/repositories/bookmaker-event.repository.js';
import { Competition } from '../database/entities/competition.entity.js';
import { SportEvent } from '../database/entities/sport-event.entity.js';
import { Sport } from '../database/entities/sport.entity.js';
import { TeamAlias } from '../database/entities/team-alias.entity.js';
import { Team } from '../database/entities/team.entity.js';

const TIME_TOLERANCE_MS = 30 * 60_000; // bookmakers can disagree on a start time by this much
const CONFIDENCE_THRESHOLD = 0.85;     // a lone candidate at or above this is linked automatically
const DISCARD_THRESHOLD = 0.5;         // below this a candidate isn't worth considering
const EVENT_CREATE_LOCK = 727_001;     // arbitrary number identifying the Postgres advisory lock

interface Candidate { event: SportEvent; score: number }

@Injectable()
export class MatchingService {
  private readonly log = new Logger(MatchingService.name);

  constructor(
    private readonly listings: BookmakerEventRepository,
    @InjectRepository(TeamAlias) private readonly aliases: Repository<TeamAlias>,
    @InjectRepository(SportEvent) private readonly events: Repository<SportEvent>,
    private readonly dataSource: DataSource,
  ) {}

  async resolveEvent(bookmakerId: string, e: NormalizedEvent): Promise<string | null> {
    this.log.debug(`Trying to match an event in ${e.sport} - external ID is ${e.externalId} at ${e.url}`)
    const home = await this.teamIdFromAlias(bookmakerId, e.rawHomeName);
    const away = await this.teamIdFromAlias(bookmakerId, e.rawAwayName);

    // Both teams are known for this bookmaker
    if (home && away) {
      const existingEvent = await this.findEvent(home, away, e.startTime);
      const eventId = existingEvent?.id ?? (await this.createEvent(bookmakerId, e, home, away)).id;
      await this.link(bookmakerId, e.externalId, eventId);
      return eventId;
    }

    // At least one name is new to this bookmaker: look for similar events in the time window
    const candidates = await this.findPotentialCandidates(e, home, away);

    if (candidates.length === 1 && candidates[0].score >= CONFIDENCE_THRESHOLD) {
      this.log.debug(`Matching event found: event ID is ${candidates[0].event.id}`)
      await this.saveAliases(bookmakerId, e, candidates[0].event);
      await this.link(bookmakerId, e.externalId, candidates[0].event.id);
      return candidates[0].event.id;
    }

    if (candidates.length > 0) {
      // unsure: leave unlinked to deal with later
      this.log.debug(`Too many candidate events, cannot find a certain match`);
      return null;
    }

    // No match: new event should be created
    this.log.debug(`Completely new event, creating a new canonical event record`);
    const newEvent = await this.createEvent(bookmakerId, e, home, away);
    await this.saveAliases(bookmakerId, e, newEvent);
    await this.link(bookmakerId, e.externalId, newEvent.id);
    return newEvent.id;
  }

  // Searches known aliases for a particular bookmaker
  private async teamIdFromAlias(bookmakerId: string, name: string): Promise<string | null> {
    const row = await this.aliases.findOneBy({ bookmakerId, alias: name.trim() });
    return row?.teamId ?? null;
  }

  private findEvent(
    homeTeamId: string,
    awayTeamId: string,
    start: Date,
    repo: Repository<SportEvent> = this.events,
  ) {
    const t = start.getTime();
    return repo.findOneBy({
      homeTeamId,
      awayTeamId,
      startTime: Between(new Date(t - TIME_TOLERANCE_MS), new Date(t + TIME_TOLERANCE_MS)),
    });
  }

  private async link(bookmakerId: string, externalId: string | number, eventId: string) {
    await this.listings.update({ bookmakerId, externalId: String(externalId) }, { eventId });
  }

  /** Plausible canonical events for a listing with unrecognised team names, best first. */
  private async findPotentialCandidates(
    e: NormalizedEvent,
    knownHome: string | null,
    knownAway: string | null,
  ): Promise<Candidate[]> {
    const startTime = e.startTime.getTime();
    const nearbyEvents = await this.events.find({
      where: {
        startTime: Between(new Date(startTime - TIME_TOLERANCE_MS), new Date(startTime + TIME_TOLERANCE_MS)),
        competition: { sport: { name: e.sport } },
      },
      relations: { homeTeam: true, awayTeam: true },
    });
    if (nearbyEvents.length === 0) return [];

    // every name we know for each candidate team: its canonical name plus all bookmakers' aliases
    const names = new Map<string, string[]>();
    for (const e of nearbyEvents) {
      names.set(e.homeTeamId, [e.homeTeam.name]);
      names.set(e.awayTeamId, [e.awayTeam.name]);
    }
    for (const a of await this.aliases.findBy({ teamId: In([...names.keys()]) })) {
      names.get(a.teamId)?.push(a.alias);
    }

    return nearbyEvents
      .map((event) => {
        const home = this.sideScore(e.rawHomeName, knownHome, event.homeTeamId, names.get(event.homeTeamId)!);
        const away = this.sideScore(e.rawAwayName, knownAway, event.awayTeamId, names.get(event.awayTeamId)!);
        return { event, score: Math.min(home, away) }; // an event is only as good as its worse team
      })
      .filter((c) => c.score >= DISCARD_THRESHOLD)
      .sort((a, b) => b.score - a.score);
  }

  private sideScore(rawName: string, knownTeamId: string | null, candidateTeamId: string, candidateNames: string[]) {
    if (knownTeamId) return knownTeamId === candidateTeamId ? 1 : 0;
    return Math.max(...candidateNames.map((n) => nameSimilarity(rawName, n)));
  }

  // After matching events, save the alias for future reference
  private async saveAliases(bookmakerId: string, e: NormalizedEvent, event: SportEvent) {
    await this.aliases
      .createQueryBuilder()
      .insert()
      .values([
        { bookmakerId, alias: e.rawHomeName.trim(), teamId: event.homeTeamId },
        { bookmakerId, alias: e.rawAwayName.trim(), teamId: event.awayTeamId },
      ])
      .orIgnore()
      .execute();
    this.log.debug(`fuzzy match: "${e.rawHomeName} v ${e.rawAwayName}" -> "${event.homeTeam.name} v ${event.awayTeam.name}"`,);
  }

  private async createEvent(
    bookmakerId: string,
    e: NormalizedEvent,
    home: string | null,
    away: string | null,
  ): Promise<SportEvent> {
    return this.dataSource.transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock($1)', [EVENT_CREATE_LOCK]);

      const homeId = home ?? (await this.ensureTeam(manager, bookmakerId, e.rawHomeName));
      const awayId = away ?? (await this.ensureTeam(manager, bookmakerId, e.rawAwayName));

      const existing = await this.findEvent(homeId, awayId, e.startTime, manager.getRepository(SportEvent));
      if (existing) return existing;

      const sports = manager.getRepository(Sport);
      const sport = (await sports.findOneBy({ name: e.sport })) ?? (await sports.save({ name: e.sport }));

      const competitions = manager.getRepository(Competition);
      const competitionName = e.rawCompetition?.trim() || 'Unknown';
      const competition =
        (await competitions.findOneBy({ sportId: sport.id, name: competitionName })) ??
        (await competitions.save({ sportId: sport.id, name: competitionName }));

      return await manager.getRepository(SportEvent).save({
        competitionId: competition.id,
        homeTeamId: homeId,
        awayTeamId: awayId,
        startTime: e.startTime,
      });
    });
  }

  private async ensureTeam(manager: EntityManager, bookmakerId: string, rawName: string): Promise<string> {
    const name = rawName.trim();
    const teams = manager.getRepository(Team);
    const team = (await teams.findOneBy({ name })) ?? (await teams.save({ name }));

    const aliases = manager.getRepository(TeamAlias);
    await aliases
      .createQueryBuilder()
      .insert()
      .values({ bookmakerId, alias: name, teamId: team.id })
      .orIgnore()
      .execute();
    return (await aliases.findOneByOrFail({ bookmakerId, alias: name })).teamId;
  }
}

const STOP_WORDS = new Set(['fc', 'afc', 'sc', 'cf', 'ac', 'as', 'fk', 'sk', 'cd', 'the', 'de']);
const QUALIFIERS = new Set([
  'w', 'women', 'womens', 'ladies', 'u17', 'u18', 'u19', 'u20', 'u21', 'u23', 'res', 'reserves', 'ii', 'iii',
]);

function tokens(name: string): string[] {
  return name
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter((t) => t && !STOP_WORDS.has(t));
}

export function nameSimilarity(a: string, b: string): number {
  const ta = tokens(a);
  const tb = tokens(b);

  const qa = ta.filter((t) => QUALIFIERS.has(t)).sort().join(' ');
  const qb = tb.filter((t) => QUALIFIERS.has(t)).sort().join(' ');
  if (qa !== qb) return 0;

  const ca = ta.filter((t) => !QUALIFIERS.has(t));
  const cb = tb.filter((t) => !QUALIFIERS.has(t));
  if (ca.length === 0 || cb.length === 0) return 0;

  const sa = ca.join(' ');
  const sb = cb.join(' ');
  if (sa === sb) return 1;

  const [small, large] = ca.length <= cb.length ? [ca, cb] : [cb, ca];
  if (small.every((t) => large.includes(t))) return 0.9;

  return dice(sa, sb);
}

function bigrams(s: string): Map<string, number> {
  const out = new Map<string, number>();
  for (let i = 0; i < s.length - 1; i++) {
    const g = s.slice(i, i + 2);
    out.set(g, (out.get(g) ?? 0) + 1);
  }
  return out;
}

function dice(a: string, b: string): number {
  if (a.length < 2 || b.length < 2) return 0;
  const A = bigrams(a);
  const B = bigrams(b);
  let overlap = 0;
  for (const [g, n] of A) overlap += Math.min(n, B.get(g) ?? 0);
  return (2 * overlap) / (a.length - 1 + (b.length - 1));
}
