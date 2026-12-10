import { getDb } from '../client';
import {
  baseRow,
  insertWithOutbox,
  softDeleteWithOutbox,
  updateWithOutbox,
  type BaseRow,
} from '../write';

export interface TeamRow extends BaseRow {
  name: string;
}
export interface TeamMemberRow extends BaseRow {
  team_id: string;
  user_id: string;
  role: string;
}

export const teamsRepo = {
  async create(input: { orgId: string; name: string }, now: number = Date.now()): Promise<TeamRow> {
    const row: TeamRow = { ...baseRow(input.orgId, now), name: input.name };
    const db = await getDb();
    await db.transaction((tx) => insertWithOutbox(tx, 'teams', { ...row }));
    return row;
  },

  async getById(id: string): Promise<TeamRow | null> {
    const db = await getDb();
    return db.get<TeamRow>('SELECT * FROM teams WHERE id = ? AND deleted_at IS NULL', [id]);
  },

  async update(
    id: string,
    patch: { name: string },
    now: number = Date.now(),
  ): Promise<TeamRow | null> {
    const db = await getDb();
    await db.transaction((tx) => updateWithOutbox(tx, 'teams', id, { name: patch.name }, now));
    return teamsRepo.getById(id);
  },

  async list(orgId: string): Promise<TeamRow[]> {
    const db = await getDb();
    return db.all<TeamRow>(
      'SELECT * FROM teams WHERE org_id = ? AND deleted_at IS NULL ORDER BY name COLLATE NOCASE, id',
      [orgId],
    );
  },

  /** Soft-deletes the team and its memberships in one transaction. */
  async softDelete(id: string, now: number = Date.now()): Promise<void> {
    const db = await getDb();
    await db.transaction(async (tx) => {
      const members = await tx.all<{ id: string }>(
        'SELECT id FROM team_members WHERE team_id = ? AND deleted_at IS NULL',
        [id],
      );
      for (const m of members) await softDeleteWithOutbox(tx, 'team_members', m.id, now);
      await softDeleteWithOutbox(tx, 'teams', id, now);
    });
  },

  async addMember(
    input: { orgId: string; teamId: string; userId: string; role?: string },
    now: number = Date.now(),
  ): Promise<TeamMemberRow> {
    const db = await getDb();
    return db.transaction(async (tx) => {
      const dup = await tx.get<TeamMemberRow>(
        'SELECT * FROM team_members WHERE team_id = ? AND user_id = ? AND deleted_at IS NULL',
        [input.teamId, input.userId],
      );
      if (dup) return dup;
      const row: TeamMemberRow = {
        ...baseRow(input.orgId, now),
        team_id: input.teamId,
        user_id: input.userId,
        role: input.role ?? 'member',
      };
      await insertWithOutbox(tx, 'team_members', { ...row });
      return row;
    });
  },

  async removeMember(teamId: string, userId: string, now: number = Date.now()): Promise<void> {
    const db = await getDb();
    await db.transaction(async (tx) => {
      const m = await tx.get<{ id: string }>(
        'SELECT id FROM team_members WHERE team_id = ? AND user_id = ? AND deleted_at IS NULL',
        [teamId, userId],
      );
      if (m) await softDeleteWithOutbox(tx, 'team_members', m.id, now);
    });
  },

  async listMembers(teamId: string): Promise<TeamMemberRow[]> {
    const db = await getDb();
    return db.all<TeamMemberRow>(
      'SELECT * FROM team_members WHERE team_id = ? AND deleted_at IS NULL ORDER BY created_at, id',
      [teamId],
    );
  },
};
