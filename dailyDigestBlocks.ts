export type DigestBlocks = {
  tasks: boolean;
  vhs: boolean;
  situations: boolean;
  scoreboard: boolean;
};

export const DIGEST_BLOCKS_ON: DigestBlocks = {
  tasks: true,
  vhs: true,
  situations: true,
  scoreboard: true,
};

/** Missing or unset flags stay on, including before the block-preference migration. */
export function digestBlocksFromRow(row: {
  daily_digest_tasks?: unknown;
  daily_digest_vhs?: unknown;
  daily_digest_situations?: unknown;
  daily_digest_scoreboard?: unknown;
} | null | undefined): DigestBlocks {
  return {
    tasks: row?.daily_digest_tasks !== false,
    vhs: row?.daily_digest_vhs !== false,
    situations: row?.daily_digest_situations !== false,
    scoreboard: row?.daily_digest_scoreboard !== false,
  };
}

export function digestBlocksAllOff(blocks: DigestBlocks | null | undefined): boolean {
  const next = blocks ?? DIGEST_BLOCKS_ON;
  return !next.tasks && !next.vhs && !next.situations && !next.scoreboard;
}

export function digestBlocksFromQuery(params: URLSearchParams): DigestBlocks {
  const flag = (name: string) => {
    const raw = (params.get(name) ?? '').trim().toLowerCase();
    if (raw === '0' || raw === 'false' || raw === 'off') return false;
    return true;
  };
  return {
    tasks: flag('tasks'),
    vhs: flag('vhs'),
    situations: flag('situations'),
    scoreboard: flag('scoreboard'),
  };
}
