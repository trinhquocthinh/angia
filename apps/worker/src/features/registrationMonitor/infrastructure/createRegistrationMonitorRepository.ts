import type pg from 'pg';
import type { RegistrationMonitorRepository } from '../application/ports.js';

// Chỉ chứa metadata đăng ký trước khi lập nhà; dùng role app, không có dữ liệu sức khoẻ.
export function createRegistrationMonitorRepository(pool: pg.Pool): RegistrationMonitorRepository {
  return {
    async countRecent() {
      const result = await pool.query<{ count: string }>(`
        SELECT count(*)::text AS count FROM registration_events
        WHERE created_at > statement_timestamp() - interval '60 minutes'
          AND created_at <= statement_timestamp()
      `);
      return Number(result.rows[0]?.count ?? NaN);
    },
    async cleanup() {
      const proofs = await pool.query(`
        DELETE FROM registration_proof_uses WHERE jti_hash IN (
          SELECT jti_hash FROM registration_proof_uses
          WHERE expires_at < statement_timestamp() ORDER BY expires_at LIMIT 1000
        )
      `);
      const events = await pool.query(`
        DELETE FROM registration_events WHERE account_id IN (
          SELECT account_id FROM registration_events
          WHERE created_at < statement_timestamp() - interval '25 hours'
          ORDER BY created_at LIMIT 1000
        )
      `);
      return { proofs: proofs.rowCount ?? 0, events: events.rowCount ?? 0 };
    },
  };
}
