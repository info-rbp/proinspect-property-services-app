/**
 * Translates D1/SQLite positional `?` placeholders into PostgreSQL `$1, $2, ...`
 * placeholders while ignoring `?` inside single-quoted literals, double-quoted
 * identifiers, line comments (`--`), block comments (`/* ... *\/`), and
 * dollar-quoted strings (`$$...$$`).
 */
export function translatePlaceholders(sql: string): string {
  let out = '';
  let index = 0;
  let param = 0;

  while (index < sql.length) {
    const ch = sql[index];
    const next = sql[index + 1];

    // Single-line comment
    if (ch === '-' && next === '-') {
      const end = sql.indexOf('\n', index);
      if (end === -1) {
        out += sql.slice(index);
        break;
      }
      out += sql.slice(index, end + 1);
      index = end + 1;
      continue;
    }

    // Block comment
    if (ch === '/' && next === '*') {
      const end = sql.indexOf('*/', index + 2);
      if (end === -1) {
        out += sql.slice(index);
        break;
      }
      out += sql.slice(index, end + 2);
      index = end + 2;
      continue;
    }

    // Single-quoted string literal (handles '' escapes)
    if (ch === "'") {
      out += ch;
      index += 1;
      while (index < sql.length) {
        out += sql[index];
        if (sql[index] === "'" && sql[index + 1] === "'") {
          out += sql[index + 1];
          index += 2;
          continue;
        }
        if (sql[index] === "'") {
          index += 1;
          break;
        }
        index += 1;
      }
      continue;
    }

    // Double-quoted identifier (handles "" escapes)
    if (ch === '"') {
      out += ch;
      index += 1;
      while (index < sql.length) {
        out += sql[index];
        if (sql[index] === '"' && sql[index + 1] === '"') {
          out += sql[index + 1];
          index += 2;
          continue;
        }
        if (sql[index] === '"') {
          index += 1;
          break;
        }
        index += 1;
      }
      continue;
    }

    // Dollar-quoted literal ($$...$$)
    if (ch === '$' && next === '$') {
      const end = sql.indexOf('$$', index + 2);
      if (end === -1) {
        out += sql.slice(index);
        break;
      }
      out += sql.slice(index, end + 2);
      index = end + 2;
      continue;
    }

    if (ch === '?') {
      param += 1;
      out += `$${param}`;
      index += 1;
      continue;
    }

    out += ch;
    index += 1;
  }

  return out;
}

export interface QueryExecutor {
  query<R = Record<string, unknown>>(
    text: string,
    values?: readonly unknown[],
  ): Promise<{ rows: R[]; rowCount: number | null }>;
}

export interface PostgresPoolLike extends QueryExecutor {
  connect(): Promise<QueryExecutor & { release(): void }>;
  end(): Promise<void>;
}

export interface PreparedPgStatement {
  sql: string;
  values: (string | number | null)[];
  bind(...values: (string | number | null)[]): PreparedPgStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[]; success: true; meta: { changes: number } }>;
  run(): Promise<{ results: never[]; success: true; meta: { changes: number } }>;
}

/**
 * Provides a D1-compatible database facade backed by a Cloud SQL PostgreSQL 17 pool.
 * Supports transactional `batch()` execution and safe parameterized placeholder mapping.
 */
export class PostgresD1Adapter {
  private readonly pool: PostgresPoolLike;

  constructor(pool: PostgresPoolLike) {
    this.pool = pool;
  }

  prepare(sql: string): PreparedPgStatement {
    const adapter = this;
    const makeStatement = (values: (string | number | null)[]): PreparedPgStatement => ({
      sql,
      values,
      bind(...nextValues: (string | number | null)[]) {
        return makeStatement(nextValues);
      },
      async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
        const res = await adapter.execute<Record<string, unknown>>(sql, values);
        const row = res.rows[0];
        if (!row) return null;
        return (colName ? row[colName] : row) as T;
      },
      async all<T = Record<string, unknown>>() {
        const res = await adapter.execute<T>(sql, values);
        return { results: res.rows, success: true as const, meta: { changes: res.rowCount ?? 0 } };
      },
      async run() {
        const res = await adapter.execute(sql, values);
        return { results: [] as never[], success: true as const, meta: { changes: res.rowCount ?? 0 } };
      },
    });
    return makeStatement([]);
  }

  async batch<T = Record<string, unknown>>(
    statements: PreparedPgStatement[],
  ): Promise<Array<{ results: T[]; success: true; meta: { changes: number } }>> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const output: Array<{ results: T[]; success: true; meta: { changes: number } }> = [];
      let lastChanges = 0;
      for (const stmt of statements) {
        // Translate SQLite's `INSERT INTO mutation_guards(changed_rows) VALUES(changes())`
        if (/INSERT\s+INTO\s+mutation_guards\s*\(\s*changed_rows\s*\)\s*VALUES\s*\(\s*changes\(\)\s*\)/i.test(stmt.sql)) {
          if (lastChanges !== 1) {
            throw new Error(`MUTATION_GUARD_FAILED: expected 1 changed row, got ${lastChanges}`);
          }
          output.push({ results: [], success: true, meta: { changes: 1 } });
          continue;
        }
        if (/DELETE\s+FROM\s+mutation_guards/i.test(stmt.sql)) {
          output.push({ results: [], success: true, meta: { changes: 0 } });
          continue;
        }
        const pgSql = translatePlaceholders(stmt.sql);
        const res = await client.query<T>(pgSql, stmt.values);
        lastChanges = res.rowCount ?? 0;
        output.push({ results: res.rows, success: true, meta: { changes: lastChanges } });
      }
      await client.query('COMMIT');
      return output;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async exec(sql: string): Promise<{ count: number }> {
    await this.pool.query(sql);
    return { count: 1 };
  }

  async ping(): Promise<boolean> {
    const res = await this.pool.query<{ ok: number }>('SELECT 1 AS ok');
    return res.rows[0]?.ok === 1;
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  private execute<R = Record<string, unknown>>(sql: string, values: (string | number | null)[]) {
    return this.pool.query<R>(translatePlaceholders(sql), values);
  }
}

export function buildPostgresConnectionConfig(env: Record<string, string | undefined>) {
  const connectionString = env.DATABASE_URL;
  const instanceConnectionName = env.CLOUD_SQL_CONNECTION_NAME;
  const max = Math.min(Math.max(Number(env.PG_POOL_MAX ?? 5) || 5, 1), 20);

  if (instanceConnectionName && env.PGDATABASE && env.PGUSER) {
    return {
      host: `/cloudsql/${instanceConnectionName}`,
      database: env.PGDATABASE,
      user: env.PGUSER,
      password: env.PGPASSWORD,
      max,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    };
  }

  if (connectionString) {
    return {
      connectionString,
      max,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    };
  }

  return null;
}
